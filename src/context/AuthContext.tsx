import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  deleteUser
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  deleteField
} from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { UserProfile } from '../types';
import { supabaseDbService } from '../supabase/dbService';
import { testSupabaseConnection } from '../supabase/config';
import { showSystemNotification } from '../utils/notifications';
import { soundEffects } from '../utils/audio';
import { requestAndSyncFcmToken, removeInvalidFcmToken } from '../utils/fcmPushService';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isGuest: boolean;
  isTwoFactorPending: boolean;
  isAppLocked: boolean;
  setAppLocked: (locked: boolean) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  sendPasswordReset: (identifier: string) => Promise<void>;
  verifyTwoFactorPin: (pin: string) => boolean;
  logout: () => Promise<void>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  notificationPermission: NotificationPermission;
  requestNotificationPermission: () => Promise<NotificationPermission>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Persistent LocalStorage and Firestore Sanitization Helpers
const LOCAL_PROFILE_PREFIX = 'chatflayer_profile_';
const LAST_USER_KEY = 'chatflayer_last_user_id';

const cleanForFirestore = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.filter(item => item !== undefined).map(cleanForFirestore);
  }
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      clean[key] = cleanForFirestore(val);
    }
  }
  return clean;
};

const saveProfileToLocalStorage = (profile: UserProfile) => {
  if (!profile || !profile.uid) return;
  try {
    localStorage.setItem(`${LOCAL_PROFILE_PREFIX}${profile.uid}`, JSON.stringify(profile));
    localStorage.setItem(LAST_USER_KEY, profile.uid);
    localStorage.setItem('chatflayer_current_user_profile', JSON.stringify(profile));
    if (profile.twoFactorEnabled) {
      localStorage.setItem(`chatflayer_2fa_${profile.uid}`, JSON.stringify({
        enabled: true,
        pin: profile.twoFactorPin || '',
        phone: profile.phoneNumber || ''
      }));
    } else {
      localStorage.removeItem(`chatflayer_2fa_${profile.uid}`);
    }
    if (profile.privacySettings) {
      localStorage.setItem(`chatflayer_privacy_${profile.uid}`, JSON.stringify(profile.privacySettings));
    }
  } catch (e) {
    console.warn('LocalStorage save error:', e);
  }
};

const loadProfileFromLocalStorage = (uid: string): UserProfile | null => {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${uid}`) || localStorage.getItem('chatflayer_current_user_profile');
    if (raw) {
      const p = JSON.parse(raw) as UserProfile;
      const raw2FA = localStorage.getItem(`chatflayer_2fa_${uid}`);
      if (raw2FA) {
        try {
          const parsed2FA = JSON.parse(raw2FA);
          if (parsed2FA.enabled) {
            p.twoFactorEnabled = true;
            p.twoFactorPin = parsed2FA.pin || p.twoFactorPin;
            p.phoneNumber = parsed2FA.phone || p.phoneNumber;
          }
        } catch {}
      }
      const rawPrivacy = localStorage.getItem(`chatflayer_privacy_${uid}`);
      if (rawPrivacy) {
        try {
          p.privacySettings = { ...(p.privacySettings || {}), ...JSON.parse(rawPrivacy) };
        } catch {}
      }
      return p;
    }
  } catch (e) {
    console.warn('LocalStorage load error:', e);
  }
  return null;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const lastUid = localStorage.getItem(LAST_USER_KEY);
      if (lastUid) {
        return loadProfileFromLocalStorage(lastUid);
      }
    } catch {}
    return null;
  });
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      const lastUid = localStorage.getItem(LAST_USER_KEY);
      return !lastUid;
    } catch {
      return true;
    }
  });
  const [isTwoFactorPending, setIsTwoFactorPending] = useState<boolean>(() => {
    try {
      const lastUid = localStorage.getItem(LAST_USER_KEY);
      if (lastUid) {
        const cached = loadProfileFromLocalStorage(lastUid);
        if (cached?.twoFactorEnabled && cached?.twoFactorPin) {
          return true;
        }
      }
    } catch {}
    return false;
  });
  const [isAppLocked, setAppLocked] = useState<boolean>(() => {
    try {
      const lastUid = localStorage.getItem(LAST_USER_KEY);
      if (lastUid) {
        const cached = loadProfileFromLocalStorage(lastUid);
        if (cached?.privacySettings?.biometricAppLock) {
          return true;
        }
      }
    } catch {}
    return false;
  });

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'denied';
  });

  // Automatically sync notification permission when window gains focus or visibility returns
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const syncPerm = () => {
      setNotificationPermission(Notification.permission);
    };
    window.addEventListener('focus', syncPerm);
    document.addEventListener('visibilitychange', syncPerm);
    return () => {
      window.removeEventListener('focus', syncPerm);
      document.removeEventListener('visibilitychange', syncPerm);
    };
  }, []);

  // Synchronize Firebase Cloud Messaging token when user is logged in & notifications are granted
  useEffect(() => {
    if (
      currentUser &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      notificationPermission === 'granted'
    ) {
      requestAndSyncFcmToken(currentUser).catch(() => {});
    }
  }, [currentUser?.uid, notificationPermission]);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  // Initialize theme from preference or localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem('globalchat_theme') as 'light' | 'dark' | null;
    const initialTheme = savedTheme || 'dark';
    setTheme(initialTheme);
    if (initialTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Verify connections on boot
    testConnection();
    testSupabaseConnection();
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('globalchat_theme', next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Helper to sync user profile document across Supabase & Firestore
  const syncUserProfile = async (user: FirebaseUser): Promise<UserProfile> => {
    const userRef = doc(db, 'users', user.uid);
    const privateSecRef = doc(db, 'users', user.uid, 'private', 'security');
    const cached = loadProfileFromLocalStorage(user.uid);
    const fallbackUsername = (user?.email?.split('@')[0] || user?.displayName || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');

    try {
      // 1. Fetch existing profile records from Firestore (public + owner-only private security) and Supabase in parallel
      let [snap, privateSecSnap, supabaseUser] = await Promise.all([
        getDoc(userRef).catch(() => null),
        getDoc(privateSecRef).catch(() => null),
        supabaseDbService.getUser(user.uid).catch(() => null)
      ]);
      const privateSecData = privateSecSnap && privateSecSnap.exists() ? privateSecSnap.data() : null;

      // Helper to identify user-provided custom avatars (skip temporary Dicebear seeds)
      const isCustomPhoto = (url?: string | null) => Boolean(url && !url.includes('api.dicebear.com'));

      // Cross-domain profile recovery: if profile wasn't found by UID in Supabase,
      // search by authenticated email or username (syncing chatflayer.web.app & irfan-globalchat.web.app)
      if ((!supabaseUser || !isCustomPhoto(supabaseUser.photoURL)) && user.email) {
        const byEmail = await supabaseDbService.getUserByEmail(user.email).catch(() => null);
        if (byEmail) {
          supabaseUser = { ...byEmail, uid: user.uid };
        }
      }
      if ((!supabaseUser || !isCustomPhoto(supabaseUser.photoURL)) && fallbackUsername) {
        const byUsername = await supabaseDbService.getUserByUsername(fallbackUsername).catch(() => null);
        if (byUsername) {
          supabaseUser = { ...byUsername, uid: user.uid };
        }
      }

      let firestoreData = snap && snap.exists() ? (snap.data() as UserProfile) : null;
      if (!firestoreData && user.email) {
        try {
          const q = query(collection(db, 'users'), where('email', '==', user.email.toLowerCase()));
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            firestoreData = querySnap.docs[0].data() as UserProfile;
          }
        } catch {}
      }

      const resolvedPhotoURL =
        (isCustomPhoto(supabaseUser?.photoURL) ? supabaseUser!.photoURL : null) ||
        (isCustomPhoto(firestoreData?.photoURL) ? firestoreData!.photoURL : null) ||
        (isCustomPhoto(cached?.photoURL) ? cached!.photoURL : null) ||
        (isCustomPhoto(user.photoURL) ? user.photoURL : null) ||
        supabaseUser?.photoURL ||
        firestoreData?.photoURL ||
        cached?.photoURL ||
        user.photoURL ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`;

      const resolvedDisplayName =
        supabaseUser?.displayName ||
        firestoreData?.displayName ||
        cached?.displayName ||
        user.displayName ||
        user.email?.split('@')[0] ||
        'User';

      const resolvedUsername =
        supabaseUser?.username ||
        firestoreData?.username ||
        cached?.username ||
        fallbackUsername;

      const resolvedPhone =
        supabaseUser?.phoneNumber ||
        firestoreData?.phoneNumber ||
        cached?.phoneNumber ||
        user.phoneNumber ||
        '';

      const resolvedStatus =
        supabaseUser?.statusMessage ||
        firestoreData?.statusMessage ||
        cached?.statusMessage ||
        'Hey there! I am using ChatFlayer.';

      const resolved2FAEnabled =
        privateSecData?.twoFactorEnabled ??
        supabaseUser?.twoFactorEnabled ??
        firestoreData?.twoFactorEnabled ??
        cached?.twoFactorEnabled ??
        false;

      const resolved2FAPin =
        privateSecData?.twoFactorPin ||
        firestoreData?.twoFactorPin ||
        supabaseUser?.twoFactorPin ||
        cached?.twoFactorPin ||
        '';

      const resolvedPrivacy = {
        activeStatus:
          supabaseUser?.privacySettings?.activeStatus ||
          firestoreData?.privacySettings?.activeStatus ||
          cached?.privacySettings?.activeStatus ||
          'everyone',
        readReceipts:
          supabaseUser?.privacySettings?.readReceipts ??
          firestoreData?.privacySettings?.readReceipts ??
          cached?.privacySettings?.readReceipts ??
          true,
        lastSeen:
          supabaseUser?.privacySettings?.lastSeen ||
          firestoreData?.privacySettings?.lastSeen ||
          cached?.privacySettings?.lastSeen ||
          'everyone',
        biometricAppLock:
          supabaseUser?.privacySettings?.biometricAppLock ??
          firestoreData?.privacySettings?.biometricAppLock ??
          cached?.privacySettings?.biometricAppLock ??
          false
      };

      const merged: UserProfile = {
        uid: user.uid,
        username: resolvedUsername,
        displayName: resolvedDisplayName,
        email: user.email || firestoreData?.email || supabaseUser?.email || '',
        photoURL: resolvedPhotoURL,
        phoneNumber: resolvedPhone,
        statusMessage: resolvedStatus,
        twoFactorEnabled: resolved2FAEnabled,
        twoFactorPin: resolved2FAPin,
        privacySettings: resolvedPrivacy,
        publicKey: firestoreData?.publicKey || supabaseUser?.publicKey || cached?.publicKey || `KEY_${user.uid.slice(0, 8)}_${Date.now()}`,
        isOnline: true,
        lastSeen: 'Online',
        createdAt: firestoreData?.createdAt || supabaseUser?.createdAt || cached?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      saveProfileToLocalStorage(merged);

      // Strip plaintext 2FA PIN from public /users/{uid} document and isolate it under owner-only /users/{uid}/private/security
      const { twoFactorPin: _omitPin, ...publicProfile } = merged;
      const firestorePublicPayload: Record<string, any> = cleanForFirestore(publicProfile);
      if (firestoreData?.twoFactorPin) {
        firestorePublicPayload.twoFactorPin = deleteField();
      }

      const writes: Promise<any>[] = [
        supabaseDbService.upsertUser(merged),
        setDoc(userRef, firestorePublicPayload, { merge: true })
      ];
      if (resolved2FAEnabled || resolved2FAPin) {
        writes.push(
          setDoc(
            privateSecRef,
            {
              twoFactorEnabled: resolved2FAEnabled,
              twoFactorPin: resolved2FAPin,
              updatedAt: merged.updatedAt
            },
            { merge: true }
          )
        );
      }

      // Save to Supabase, public Firestore profile, and private security doc concurrently
      await Promise.allSettled(writes);

      return merged;
    } catch (err) {
      console.warn('Could not sync user in Firestore/Supabase directly, using client profile:', err);
      const fallback = cached || buildFallbackProfile(user);
      saveProfileToLocalStorage(fallback);
      supabaseDbService.upsertUser(fallback).catch(() => {});
      return fallback;
    }
  };

  const buildFallbackProfile = (user: FirebaseUser, cleanName?: string): UserProfile => {
    const rawName = cleanName || user?.displayName || user?.email?.split('@')[0] || 'User';
    const fallbackUsername = (user.email?.split('@')[0] || rawName)
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');

    const isGuestUser = Boolean(
      user.isAnonymous ||
      rawName.startsWith('Guest ') ||
      fallbackUsername.startsWith('guest_') ||
      (user.email && user.email.startsWith('guest_'))
    );

    return {
      uid: user.uid,
      username: fallbackUsername,
      phoneNumber: user.phoneNumber || '',
      displayName: rawName,
      email: user.email || '',
      photoURL: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
      statusMessage: 'Hey there! I am using ChatFlayer.',
      isOnline: true,
      lastSeen: 'Online',
      publicKey: `KEY_${user.uid.slice(0, 8)}_${Date.now()}`,
      twoFactorEnabled: false,
      isGuest: isGuestUser,
      privacySettings: {
        activeStatus: 'everyone',
        readReceipts: true,
        lastSeen: 'everyone',
        biometricAppLock: false
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  // Listen to Firebase Auth state
  useEffect(() => {
    // 1. Listen for auth changes
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        setShowAuthModal(false);
        // Immediately check localStorage for this user's profile and settings
        const cached = loadProfileFromLocalStorage(user.uid);
        if (cached) {
          setCurrentUser(cached);
          if (cached.privacySettings?.biometricAppLock) {
            setAppLocked(true);
          }
          if (cached.twoFactorEnabled && cached.twoFactorPin) {
            setIsTwoFactorPending(true);
          }
        } else {
          const initialProfile = buildFallbackProfile(user);
          setCurrentUser(initialProfile);
          saveProfileToLocalStorage(initialProfile);
        }
        setLoading(false);

        // Sync Firestore in background without ever blocking the UI
        syncUserProfile(user)
          .then((profile) => {
            setCurrentUser(profile);
            saveProfileToLocalStorage(profile);
            if (profile.privacySettings?.biometricAppLock) {
              setAppLocked(true);
            }
            if (profile.twoFactorEnabled && profile.twoFactorPin) {
              setIsTwoFactorPending(true);
            }
          })
          .catch((e) => {
            console.warn('Background profile sync warning:', e);
          });
      } else {
        const lastUid = localStorage.getItem(LAST_USER_KEY);
        if (lastUid && lastUid.startsWith('guest_')) {
          const cachedGuest = loadProfileFromLocalStorage(lastUid);
          if (cachedGuest) {
            setCurrentUser(cachedGuest);
            setLoading(false);
            return;
          }
        }
        setCurrentUser(null);
        setIsTwoFactorPending(false);
        setAppLocked(false);
        setLoading(false);
      }
    });

    // 2. Handle Google redirect login result (essential for mobile phones & installed PWAs)
    getRedirectResult(auth)
      .then(async (result) => {
        if (result && result.user) {
          setFirebaseUser(result.user);
          const cached = loadProfileFromLocalStorage(result.user.uid);
          const profileToSet = cached || buildFallbackProfile(result.user);
          setCurrentUser(profileToSet);
          saveProfileToLocalStorage(profileToSet);
          setShowAuthModal(false);
          setLoading(false);
          syncUserProfile(result.user)
            .then((profile) => {
              setCurrentUser(profile);
              saveProfileToLocalStorage(profile);
              if (profile.privacySettings?.biometricAppLock) {
                setAppLocked(true);
              }
              if (profile.twoFactorEnabled && profile.twoFactorPin) {
                setIsTwoFactorPending(true);
              }
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        console.warn('Google redirect result error:', err);
      });

    return () => unsubscribe();
  }, []);

  // Real-time active presence heartbeat (Active status)
  useEffect(() => {
    if (!currentUser?.uid || !firebaseUser) return;
    const userRef = doc(db, 'users', currentUser.uid);

    let backgroundTimeout: NodeJS.Timeout | null = null;

    const markActive = () => {
      if (backgroundTimeout) {
        clearTimeout(backgroundTimeout);
        backgroundTimeout = null;
      }
      const nowIso = new Date().toISOString();
      updateDoc(userRef, {
        isOnline: true,
        lastActiveAt: Date.now(),
        lastSeen: 'Online',
        updatedAt: nowIso
      }).catch(() => {});
      supabaseDbService.upsertUser({
        uid: currentUser.uid,
        isOnline: true,
        lastSeen: 'Online',
        updatedAt: nowIso
      }).catch(() => {});
    };

    const markInactive = () => {
      const nowIso = new Date().toISOString();
      updateDoc(userRef, {
        isOnline: false,
        lastActiveAt: Date.now(),
        lastSeen: nowIso,
        updatedAt: nowIso
      }).catch(() => {});
      supabaseDbService.upsertUser({
        uid: currentUser.uid,
        isOnline: false,
        lastSeen: nowIso,
        updatedAt: nowIso
      }).catch(() => {});
    };

    // Mark active initially
    markActive();

    // Heartbeat every 35s to maintain persistent online presence
    const heartbeatInterval = setInterval(() => {
      // Continue sending online presence even when tab is in background
      markActive();
    }, 35000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        markActive();
      } else {
        // When tab is hidden/minimized: do NOT immediately kick offline!
        // Allow a 10-minute grace period so user receives incoming calls & messages while online in background
        if (backgroundTimeout) clearTimeout(backgroundTimeout);
        backgroundTimeout = setTimeout(() => {
          if (document.visibilityState === 'hidden') {
            markInactive();
          }
        }, 10 * 60 * 1000); // 10 minutes grace period
      }
    };

    const handleBeforeUnload = () => {
      markInactive();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      clearInterval(heartbeatInterval);
      if (backgroundTimeout) clearTimeout(backgroundTimeout);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      markInactive();
    };
  }, [currentUser?.uid, firebaseUser]);

  // Helper to normalize either username or email into a Firebase Auth compatible format
  const resolveEmailOrUsername = (identifier: string): string => {
    const clean = identifier.trim().toLowerCase();
    if (clean.includes('@')) return clean;
    const safeSlug = clean.replace(/[^a-z0-9_.-]/g, '');
    return `${safeSlug || 'user'}@chatflayer.app`;
  };

  // Helper to completely purge a guest account from Firestore and Firebase Auth
  const purgeGuestData = async (guestUid: string, userToDelete?: FirebaseUser | null) => {
    try {
      // 1. Delete Firestore user document
      const userRef = doc(db, 'users', guestUid);
      await deleteDoc(userRef).catch(() => {});

      // 2. Delete user account from Firebase Auth
      if (userToDelete && userToDelete.uid === guestUid) {
        await deleteUser(userToDelete).catch(() => {});
      }

      // 3. Clear guest credentials from local storage
      localStorage.removeItem('chat-username');
      localStorage.removeItem('guest_id');
    } catch (err) {
      console.warn('Error purging guest data:', err);
    }
  };

  const loginWithGoogle = async () => {
    // If currently signed in as guest, remember old guest to purge after successful login
    const oldGuestUid = isGuest && currentUser ? currentUser.uid : null;
    const oldGuestUser = isGuest && firebaseUser ? firebaseUser : null;

    try {
      // 1. Primary Strategy: signInWithPopup
      // Supported across desktop and all modern mobile browsers (Chrome Android, iOS Safari)
      // Eliminates page reloads, redirect loops, and cross-site storage partitioning issues
      let res;
      try {
        res = await signInWithPopup(auth, googleProvider);
      } catch (popupErr: unknown) {
        const errCode = (popupErr as { code?: string })?.code || '';
        // Only if popup was explicitly blocked by browser settings or within restricted webviews
        if (
          errCode === 'auth/popup-blocked' ||
          errCode === 'auth/cancelled-popup-request'
        ) {
          console.warn('Popup blocked, falling back to redirect...');
          if (oldGuestUid) {
            await purgeGuestData(oldGuestUid, oldGuestUser);
          }
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        throw popupErr;
      }

      if (res && res.user) {
        if (oldGuestUid) {
          await purgeGuestData(oldGuestUid, oldGuestUser);
        }
        setFirebaseUser(res.user);
        const cached = loadProfileFromLocalStorage(res.user.uid);
        const initialProfile = cached || buildFallbackProfile(res.user);
        setCurrentUser(initialProfile);
        saveProfileToLocalStorage(initialProfile);
        setShowAuthModal(false);

        syncUserProfile(res.user)
          .then((profile) => {
            setCurrentUser(profile);
            saveProfileToLocalStorage(profile);
            if (profile.privacySettings?.biometricAppLock) {
              setAppLocked(true);
            }
            if (profile.twoFactorEnabled && profile.twoFactorPin) {
              setIsTwoFactorPending(true);
            }
          })
          .catch(() => {});
      }
    } catch (err: unknown) {
      console.error('Google Sign-In failed:', err);
      throw err;
    }
  };

  const loginWithEmail = async (identifier: string, pass: string) => {
    const oldGuestUid = isGuest && currentUser ? currentUser.uid : null;
    const oldGuestUser = isGuest && firebaseUser ? firebaseUser : null;

    try {
      const email = resolveEmailOrUsername(identifier);
      let res;
      try {
        res = await signInWithEmailAndPassword(auth, email, pass);
      } catch (authErr: any) {
        // Fallback for legacy usernames created with @chatflare.app
        if (!identifier.includes('@')) {
          const safeSlug = identifier.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
          try {
            res = await signInWithEmailAndPassword(auth, `${safeSlug}@chatflare.app`, pass);
          } catch {
            throw authErr;
          }
        } else {
          throw authErr;
        }
      }

      if (oldGuestUid) {
        await purgeGuestData(oldGuestUid, oldGuestUser);
      }
      setFirebaseUser(res.user);

      // Check cached profile if available to prevent screen flash
      const cached = loadProfileFromLocalStorage(res.user.uid);
      if (cached) {
        setCurrentUser(cached);
      }
      setShowAuthModal(false);

      // Synchronize profile across Supabase & Firestore immediately
      const profile = await syncUserProfile(res.user);
      setCurrentUser(profile);
      saveProfileToLocalStorage(profile);
      if (profile.privacySettings?.biometricAppLock) {
        setAppLocked(true);
      }
      if (profile.twoFactorEnabled && profile.twoFactorPin) {
        setIsTwoFactorPending(true);
      }
    } catch (err: unknown) {
      console.error('Email/username sign in failed:', err);
      throw err;
    }
  };

  const registerWithEmail = async (identifier: string, pass: string, name: string) => {
    const oldGuestUid = isGuest && currentUser ? currentUser.uid : null;
    const oldGuestUser = isGuest && firebaseUser ? firebaseUser : null;

    try {
      const email = resolveEmailOrUsername(identifier);
      const cleanName = name.trim() || identifier.replace('@chatflare.app', '').replace('@chatflayer.app', '') || 'ChatFlayer Member';
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      if (oldGuestUid && !identifier.startsWith('guest_')) {
        await purgeGuestData(oldGuestUid, oldGuestUser);
      }
      setFirebaseUser(res.user);
      updateProfile(res.user, { displayName: cleanName }).catch(() => {});

      setShowAuthModal(false);

      // Immediately sync profile to inherit cross-domain data from Supabase/Firestore without clobbering
      const profile = await syncUserProfile(res.user);
      setCurrentUser(profile);
      saveProfileToLocalStorage(profile);
      if (profile.privacySettings?.biometricAppLock) {
        setAppLocked(true);
      }
      if (profile.twoFactorEnabled && profile.twoFactorPin) {
        setIsTwoFactorPending(true);
      }
    } catch (err: unknown) {
      console.error('Registration failed:', err);
      throw err;
    }
  };

  const loginAsGuest = async () => {
    const rand = Math.random().toString(36).slice(2, 7);
    const guestId = `guest_${rand}`;
    const guestPass = `pass_${Date.now()}`;
    const cleanName = `Guest ${rand.toUpperCase()}`;

    try {
      await registerWithEmail(guestId, guestPass, cleanName);
    } catch (err) {
      console.warn('Guest Firebase register fallback to local session:', err);
      const fallbackGuest: UserProfile = {
        uid: `guest_${Date.now()}`,
        username: guestId,
        phoneNumber: '',
        displayName: cleanName,
        email: `${guestId}@chatflayer.app`,
        photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${guestId}`,
        statusMessage: 'Hey there! I am using ChatFlayer.',
        isOnline: true,
        lastSeen: 'Online',
        publicKey: `KEY_GUEST_${Date.now()}`,
        twoFactorEnabled: false,
        isGuest: true,
        privacySettings: {
          activeStatus: 'everyone',
          readReceipts: true,
          lastSeen: 'everyone',
          biometricAppLock: false
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      saveProfileToLocalStorage(fallbackGuest);
      setCurrentUser(fallbackGuest);
      setShowAuthModal(false);
      setLoading(false);
    }
  };

  const sendPasswordReset = async (identifier: string) => {
    const email = resolveEmailOrUsername(identifier);
    await sendPasswordResetEmail(auth, email);
  };

  const verifyTwoFactorPin = (pin: string): boolean => {
    if (!currentUser?.twoFactorPin) {
      setIsTwoFactorPending(false);
      return true;
    }
    if (currentUser.twoFactorPin === pin) {
      setIsTwoFactorPending(false);
      return true;
    }
    return false;
  };

  const logout = async () => {
    try {
      localStorage.removeItem(LAST_USER_KEY);
      localStorage.removeItem('chatflayer_current_user_profile');

      // Clean up FCM device token upon sign-out
      if (currentUser) {
        const cachedToken = localStorage.getItem('chatflayer_fcm_token');
        if (cachedToken) {
          removeInvalidFcmToken(currentUser.uid, cachedToken).catch(() => {});
          localStorage.removeItem('chatflayer_fcm_token');
        }
      }
      // If logging out from guest, completely purge guest account from database and auth
      if (isGuest && currentUser) {
        await purgeGuestData(currentUser.uid, firebaseUser);
      } else if (currentUser && firebaseUser && firebaseUser.uid === currentUser.uid) {
        try {
          const nowIso = new Date().toISOString();
          const userRef = doc(db, 'users', currentUser.uid);
          await updateDoc(userRef, {
            isOnline: false,
            lastActiveAt: Date.now(),
            lastSeen: nowIso,
            updatedAt: nowIso
          });
          supabaseDbService.upsertUser({
            uid: currentUser.uid,
            isOnline: false,
            lastSeen: nowIso,
            updatedAt: nowIso
          }).catch(() => {});
        } catch {
          // Ignore error during logout
        }
      }
      if (firebaseUser) {
        await signOut(auth);
      }
      setCurrentUser(null);
      setFirebaseUser(null);
      setIsTwoFactorPending(false);
      setAppLocked(false);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!currentUser) return;
    const updated: UserProfile = {
      ...currentUser,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    setCurrentUser(updated);
    saveProfileToLocalStorage(updated);

    if (updates.privacySettings?.biometricAppLock !== undefined) {
      setAppLocked(Boolean(updates.privacySettings.biometricAppLock));
    }

    // Always persist to Supabase immediately
    supabaseDbService.upsertUser(updated).catch(() => {});

    if (firebaseUser && firebaseUser.uid === currentUser.uid) {
      try {
        if (updates.photoURL || updates.displayName) {
          try {
            await updateProfile(firebaseUser, {
              displayName: updates.displayName || currentUser.displayName,
              photoURL: updates.photoURL || currentUser.photoURL
            });
          } catch (e) {
            console.warn('updateProfile auth warning:', e);
          }
        }
        const userRef = doc(db, 'users', currentUser.uid);
        const { twoFactorPin: _omitPin, ...publicUpdated } = updated;
        const cleanPayload: Record<string, any> = cleanForFirestore(publicUpdated);
        if (updates.twoFactorPin !== undefined || updates.twoFactorEnabled !== undefined) {
          cleanPayload.twoFactorPin = deleteField();
          const privateSecRef = doc(db, 'users', currentUser.uid, 'private', 'security');
          await setDoc(
            privateSecRef,
            {
              twoFactorEnabled: Boolean(updated.twoFactorEnabled),
              twoFactorPin: updated.twoFactorPin || '',
              updatedAt: updated.updatedAt
            },
            { merge: true }
          ).catch(() => {});
        }
        await setDoc(userRef, cleanPayload, { merge: true }).catch(() => {});

        // Synchronize updated profile to active direct chats memberProfiles
        try {
          const chatsQuery = query(
            collection(db, 'chats'),
            where('memberIds', 'array-contains', currentUser.uid)
          );
          const snap = await getDocs(chatsQuery);
          snap.forEach(async (chatDoc) => {
            try {
              const chatData = chatDoc.data();
              const updatedProfiles = {
                ...(chatData.memberProfiles || {}),
                [currentUser.uid]: {
                  displayName: updates.displayName || currentUser.displayName || 'User',
                  photoURL: updates.photoURL || currentUser.photoURL || '',
                  username: currentUser.username || ''
                }
              };
              await updateDoc(doc(db, 'chats', chatDoc.id), {
                memberProfiles: updatedProfiles,
                updatedAt: new Date().toISOString()
              });
            } catch {}
          });
        } catch (syncErr) {
          console.warn('Chat member profiles sync warning:', syncErr);
        }

        // Synchronize updated avatar and name to user's active stories in Firestore
        if (updates.photoURL || updates.displayName) {
          try {
            const storiesQuery = query(
              collection(db, 'stories'),
              where('userId', '==', currentUser.uid)
            );
            const storiesSnap = await getDocs(storiesQuery);
            storiesSnap.forEach(async (storyDoc) => {
              try {
                await updateDoc(doc(db, 'stories', storyDoc.id), {
                  userAvatar: updates.photoURL || currentUser.photoURL || '',
                  userName: updates.displayName || currentUser.displayName || 'User'
                });
              } catch {}
            });
          } catch (storySyncErr) {
            console.warn('Stories user profile sync warning:', storySyncErr);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }
    }
  };

  const requestNotificationPermission = async (): Promise<NotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('denied');
      return 'denied';
    }
    try {
      let perm: NotificationPermission = Notification.permission;
      if (perm !== 'granted') {
        perm = await new Promise<NotificationPermission>((resolve) => {
          try {
            const p = Notification.requestPermission((status) => resolve(status));
            if (p && typeof p.then === 'function') {
              p.then(resolve).catch(() => resolve(Notification.permission));
            }
          } catch {
            resolve(Notification.permission || 'denied');
          }
        });
      }

      setNotificationPermission(perm);

      if (perm === 'granted') {
        if ('serviceWorker' in navigator) {
          try {
            await navigator.serviceWorker.register('/sw.js');
          } catch {}
        }
        if (currentUser) {
          requestAndSyncFcmToken(currentUser).catch(() => {});
        }
        soundEffects.playMessageChime();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([250, 100, 250]);
        }
        showSystemNotification('🔔 Notifications Active', {
          body: 'You will now receive instant messages & encrypted calls directly on your device!',
          tag: 'chatflayer-welcome'
        }).catch(() => {});
      }
      return perm;
    } catch {
      const fallback = Notification.permission || 'default';
      setNotificationPermission(fallback);
      return fallback;
    }
  };

  const isGuest = Boolean(
    currentUser?.isGuest ||
    currentUser?.username?.startsWith('guest_') ||
    currentUser?.displayName?.startsWith('Guest ') ||
    (currentUser?.email?.includes('@chatflayer.app') && currentUser?.email?.startsWith('guest_')) ||
    (currentUser?.email?.includes('@chatflare.app') && currentUser?.email?.startsWith('guest_'))
  );

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        firebaseUser,
        loading,
        isGuest,
        isTwoFactorPending,
        isAppLocked,
        setAppLocked,
        theme,
        toggleTheme,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        loginAsGuest,
        sendPasswordReset,
        verifyTwoFactorPin,
        logout,
        updateUserProfile,
        showAuthModal,
        setShowAuthModal,
        notificationPermission,
        requestNotificationPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
