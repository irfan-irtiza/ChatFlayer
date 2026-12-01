/**
 * ChatFlayer Firebase Cloud Messaging & Push Notification Service
 * Handles:
 * - dedicated service worker registration (firebase-messaging-sw.js)
 * - token generation, database synchronization & auto-cleanup
 * - high-priority incoming WebRTC audio/video call payloads (High-Priority Calling Style)
 * - high-priority text message notifications with auto-dismiss
 */

import { getMessaging, getToken, onMessage, isSupported, Messaging } from 'firebase/messaging';
import { doc, getDoc, updateDoc, setDoc, deleteField } from 'firebase/firestore';
import { app, db } from '../firebase/config';
import { UserProfile } from '../types';
import { supabaseDbService } from '../supabase/dbService';
import { isSupabaseConfigured } from '../supabase/config';
import { showSystemNotification } from './notifications';
import { soundEffects } from './audio';

const FCM_LOCAL_TOKEN_KEY = 'chatflayer_fcm_token';
const TOKEN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let messagingInstance: Messaging | null = null;
let currentSwRegistration: ServiceWorkerRegistration | null = null;
let broadcastChannel: BroadcastChannel | null = null;

// Initialize BroadcastChannel for cross-tab wakeups
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel('chatflayer_push_channel');
  } catch {}
}

/**
 * Safely acquire the Firebase Messaging instance if supported by the environment
 */
export async function getFcmMessaging(): Promise<Messaging | null> {
  if (messagingInstance) return messagingInstance;
  if (typeof window === 'undefined') return null;

  try {
    const supported = await isSupported();
    if (supported) {
      messagingInstance = getMessaging(app);
      return messagingInstance;
    }
  } catch (err) {
    console.warn('Firebase Messaging isSupported check failed:', err);
  }
  return null;
}

/**
 * Register dedicated firebase-messaging-sw.js
 */
export async function registerFirebaseMessagingSw(): Promise<ServiceWorkerRegistration | null> {
  if (currentSwRegistration) return currentSwRegistration;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;

  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      currentSwRegistration = existing;
      return existing;
    }
  } catch {}

  try {
    const ready = await navigator.serviceWorker.ready;
    if (ready) {
      currentSwRegistration = ready;
      return ready;
    }
  } catch {}

  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/',
      updateViaCache: 'none'
    });
    currentSwRegistration = registration;
    return registration;
  } catch (err) {
    console.warn('Register /firebase-messaging-sw.js error, falling back to ready:', err);
    try {
      const ready = await navigator.serviceWorker.ready;
      currentSwRegistration = ready;
      return ready;
    } catch {
      return null;
    }
  }
}

/**
 * Request FCM device token and store it in Firestore & Supabase with auto-cleanup of expired tokens
 */
export async function requestAndSyncFcmToken(currentUser: UserProfile): Promise<string | null> {
  if (typeof window === 'undefined' || !('Notification' in window)) return null;
  if (Notification.permission !== 'granted') return null;

  try {
    const messaging = await getFcmMessaging();
    if (!messaging) return null;

    const swReg = await registerFirebaseMessagingSw();
    if (!swReg) return null;

    const tokenOptions: { serviceWorkerRegistration: ServiceWorkerRegistration; vapidKey?: string } = {
      serviceWorkerRegistration: swReg
    };

    const envVapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (envVapidKey) {
      tokenOptions.vapidKey = envVapidKey;
    }

    const token = await getToken(messaging, tokenOptions);
    if (!token) return null;

    // Cache locally
    localStorage.setItem(FCM_LOCAL_TOKEN_KEY, token);

    // Save token to Firestore users/{uid} profile
    const userRef = doc(db, 'users', currentUser.uid);
    const now = Date.now();
    const tokenInfo = {
      token,
      updatedAt: now,
      createdAt: now,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web'
    };

    // Prune expired tokens and insert current token
    try {
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const userData = userSnap.data();
        const existingTokens: Record<string, any> = userData.fcmTokens || {};
        const cleanedTokens: Record<string, any> = {};

        // Auto-cleanup: remove tokens not updated in 30+ days
        Object.keys(existingTokens).forEach((t) => {
          const entry = existingTokens[t];
          const entryTime = typeof entry === 'number' ? entry : entry?.updatedAt || 0;
          if (now - entryTime < TOKEN_MAX_AGE_MS) {
            cleanedTokens[t] = entry;
          }
        });

        cleanedTokens[token] = tokenInfo;

        await updateDoc(userRef, {
          fcmTokens: cleanedTokens,
          latestFcmToken: token,
          fcmTokenUpdatedAt: now
        }).catch(async () => {
          await setDoc(userRef, { fcmTokens: cleanedTokens, latestFcmToken: token }, { merge: true });
        });
      } else {
        await setDoc(userRef, {
          fcmTokens: { [token]: tokenInfo },
          latestFcmToken: token,
          fcmTokenUpdatedAt: now
        }, { merge: true });
      }
    } catch (saveErr) {
      console.warn('Failed to save FCM token to Firestore:', saveErr);
    }

    return token;
  } catch (err) {
    console.warn('requestAndSyncFcmToken error:', err);
    return null;
  }
}

/**
 * Remove an invalid or expired FCM token from a user's database document
 */
export async function removeInvalidFcmToken(userId: string, invalidToken: string): Promise<void> {
  if (!userId || !invalidToken) return;
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      [`fcmTokens.${invalidToken}`]: deleteField()
    }).catch(() => {});
  } catch (err) {
    console.warn('removeInvalidFcmToken error:', err);
  }
}

/**
 * Dispatch high-priority push notification payload to target recipient(s)
 */
export interface SendPushPayloadOptions {
  recipientUserIds: string[];
  senderName: string;
  senderAvatar?: string;
  type: 'CALL' | 'MESSAGE';
  callId?: string;
  callType?: 'audio' | 'video';
  chatId?: string;
  text?: string;
  mediaType?: string;
}

export async function sendFcmPushNotification(options: SendPushPayloadOptions): Promise<void> {
  const { recipientUserIds, senderName, senderAvatar, type, callId, callType, chatId, text, mediaType } = options;
  if (!recipientUserIds || recipientUserIds.length === 0) return;

  const isCall = type === 'CALL';
  const payloadData: Record<string, string> = {
    type,
    senderName,
    senderAvatar: senderAvatar || '',
    chatId: chatId || '',
    timestamp: Date.now().toString()
  };

  if (isCall && callId) {
    payloadData.callId = callId;
    payloadData.callType = callType || 'audio';
    payloadData.callerName = senderName;
    payloadData.callerAvatar = senderAvatar || '';
  }

  if (text) {
    payloadData.text = text;
  }
  if (mediaType) {
    payloadData.mediaType = mediaType;
  }

  // 1. Broadcast text message locally for multi-tab sync (calls use WebSockets / Firestore signaling with SDP offers)
  if (!isCall && broadcastChannel) {
    try {
      broadcastChannel.postMessage({
        type: 'TEXT_MESSAGE_PAYLOAD',
        data: payloadData,
        recipientUserIds
      });
    } catch {}
  }

  // 2. Collect FCM tokens from recipient user profiles
  const allTokens: { userId: string; token: string }[] = [];

  for (const uid of recipientUserIds) {
    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const uData = userSnap.data();
        const fcmTokens = uData.fcmTokens || {};
        Object.keys(fcmTokens).forEach((tok) => {
          allTokens.push({ userId: uid, token: tok });
        });
        if (uData.latestFcmToken && !fcmTokens[uData.latestFcmToken]) {
          allTokens.push({ userId: uid, token: uData.latestFcmToken });
        }
      }
    } catch (fetchErr) {
      console.warn('Error fetching recipient tokens for push:', fetchErr);
    }
  }

  if (allTokens.length === 0) return;

  // 3. Dispatch to backend push endpoint
  try {
    const response = await fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tokens: allTokens.map((t) => t.token),
        isCall,
        priority: 'high',
        data: payloadData
      })
    });

    if (response.ok) {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const result = await response.json();
        // Auto-cleanup invalid or expired tokens returned by FCM
        if (Array.isArray(result.invalidTokens)) {
          for (const badToken of result.invalidTokens) {
            const match = allTokens.find((t) => t.token === badToken);
            if (match) {
              removeInvalidFcmToken(match.userId, badToken).catch(() => {});
            }
          }
        }
      }
    }
  } catch (netErr) {
    console.warn('Call to /api/push/send failed (offline or serverless):', netErr);
  }
}

/**
 * Setup Foreground FCM message listener
 */
export function listenForForegroundFcm(callbacks: {
  onCall: (data: any) => void;
  onMessage: (data: any) => void;
}): () => void {
  let unsubOnMessage: (() => void) | null = null;

  getFcmMessaging().then((messaging) => {
    if (!messaging) return;
    unsubOnMessage = onMessage(messaging, (payload) => {
      const data = payload.data || {};
      const isCall = data.type === 'CALL' || Boolean(data.callId);

      if (isCall) {
        callbacks.onCall(data);
      } else {
        callbacks.onMessage(data);
        // Play incoming message chime if in background or different chat
        soundEffects.playMessageChime();
        showSystemNotification(data.senderName || 'ChatFlayer', {
          body: data.text || 'New message',
          icon: data.senderAvatar || '/chatflayer-icon.png',
          tag: data.chatId ? `chat-${data.chatId}` : 'chat-msg',
          data
        }).catch(() => {});
      }
    });
  });

  // Listen to BroadcastChannel for multi-tab sync
  const handleBroadcast = (evt: MessageEvent) => {
    const msg = evt.data;
    if (!msg || !msg.data) return;
    if (msg.type === 'INCOMING_CALL_PAYLOAD') {
      callbacks.onCall(msg.data);
    } else if (msg.type === 'TEXT_MESSAGE_PAYLOAD') {
      callbacks.onMessage(msg.data);
    }
  };

  if (broadcastChannel) {
    broadcastChannel.addEventListener('message', handleBroadcast);
  }

  return () => {
    if (unsubOnMessage) unsubOnMessage();
    if (broadcastChannel) {
      broadcastChannel.removeEventListener('message', handleBroadcast);
    }
  };
}
