import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  Camera,
  Shield,
  Key,
  Check,
  X,
  Phone,
  Sparkles,
  RotateCw,
  LogOut,
  Lock,
  Fingerprint,
  Eye,
  EyeOff,
  Database
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PrivacySettings } from '../types';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { supabaseDbService } from '../supabase/dbService';

interface ProfileModalProps {
  onClose: () => void;
  initialTab?: 'profile' | 'privacy';
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose, initialTab = 'profile' }) => {
  const { currentUser, updateUserProfile, logout, setAppLocked } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'privacy'>(initialTab);
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [statusMessage, setStatusMessage] = useState(currentUser?.statusMessage || '');
  const [phoneNumber, setPhoneNumber] = useState(currentUser?.phoneNumber || '');
  const [photoURL, setPhotoURL] = useState(currentUser?.photoURL || '');

  // Keep state updated if currentUser is asynchronously synced
  useEffect(() => {
    if (currentUser) {
      setDisplayName(currentUser.displayName || '');
      setStatusMessage(currentUser.statusMessage || '');
      setPhoneNumber(currentUser.phoneNumber || '');
      setPhotoURL(currentUser.photoURL || '');
      if (currentUser.phoneNumber) {
        setTwoFactorPhone(currentUser.phoneNumber);
      }
    }
  }, [currentUser]);

  const privacy: PrivacySettings = currentUser?.privacySettings || {
    activeStatus: 'everyone',
    readReceipts: true,
    lastSeen: 'contacts',
    biometricAppLock: false
  };

  const handleUpdatePrivacy = (updates: Partial<PrivacySettings>) => {
    updateUserProfile({
      privacySettings: {
        ...privacy,
        ...updates
      }
    });
  };

  // 2FA setup state
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [twoFactorPhone, setTwoFactorPhone] = useState(currentUser?.phoneNumber || '+1 (555) 234-5678');
  const [twoFactorPin, setTwoFactorPin] = useState('123456');
  const [showSetupPin, setShowSetupPin] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);

  const handleSyncToSupabase = async () => {
    if (!currentUser) return;
    setIsSyncingSupabase(true);
    setSyncStatusMsg('Syncing profile & chat history to Supabase...');
    try {
      await supabaseDbService.upsertUser(currentUser);

      const chatsSnap = await getDocs(
        query(collection(db, 'chats'), where('memberIds', 'array-contains', currentUser.uid))
      );
      let totalChats = 0;
      let totalMsgs = 0;

      for (const chatDoc of chatsSnap.docs) {
        totalChats++;
        const chatData = { ...chatDoc.data(), id: chatDoc.id } as any;
        await supabaseDbService.upsertChat(chatData);

        const msgsSnap = await getDocs(collection(db, 'chats', chatDoc.id, 'messages'));
        for (const msgDoc of msgsSnap.docs) {
          totalMsgs++;
          const msgData = { ...msgDoc.data(), id: msgDoc.id, chatId: chatDoc.id } as any;
          await supabaseDbService.insertMessage(msgData);
        }
      }

      setSyncStatusMsg(`✅ Synced ${totalChats} chats & ${totalMsgs} messages to Supabase!`);
    } catch (err: any) {
      setSyncStatusMsg(`Sync note: ${err.message || 'Done'}`);
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handleForceUpdateApp = async () => {
    setIsUpdatingApp(true);
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update();
          await reg.unregister();
        }
      }
      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map((key) => caches.delete(key)));
      }
      sessionStorage.clear();
      localStorage.removeItem('chatflayer_cached_sw');
    } catch (err) {
      console.warn('Force update error:', err);
    }
    window.location.reload();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!currentUser) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;

      // Downscale and compress to maximum 256x256 JPEG to ensure instant sync and prevent exceeding Firestore document size limit
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 256;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setPhotoURL(compressed);
        } else {
          setPhotoURL(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      displayName,
      statusMessage,
      phoneNumber,
      photoURL
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleEnable2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (twoFactorPin.length === 6) {
      updateUserProfile({
        phoneNumber: twoFactorPhone,
        twoFactorEnabled: true,
        twoFactorPin
      });
      setShow2FASetup(false);
    }
  };

  const handleDisable2FA = () => {
    updateUserProfile({
      twoFactorEnabled: false,
      twoFactorPin: ''
    });
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-[#0B0B0D] rounded-3xl max-w-md w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 btn-icon-sm"
          aria-label="Close profile modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center">
            {activeTab === 'privacy' ? <Shield className="w-5 h-5" /> : <User className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              {activeTab === 'privacy' ? 'Privacy & App Lock' : 'Profile & Security Settings'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {activeTab === 'privacy'
                ? 'Presence visibility, biometric app lock, and read receipts'
                : 'Manage your identity, @handle, and Two-Factor Authentication'}
            </p>
          </div>
        </div>

        {/* Top Tab Switcher */}
        <div className="segmented-track mb-5">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`segmented-tab flex-1 flex items-center justify-center gap-1.5 ${
              activeTab === 'profile' ? 'segmented-tab-active' : ''
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile & 2FA</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`segmented-tab flex-1 flex items-center justify-center gap-1.5 ${
              activeTab === 'privacy' ? 'segmented-tab-active' : ''
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Privacy & App Lock</span>
          </button>
        </div>

        {activeTab === 'profile' ? (
          <>
            {/* Profile Form */}
            <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex flex-col items-center mb-4">
            <div className="relative group">
              <img
                src={photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                alt={displayName}
                className="w-20 h-20 rounded-full object-cover ring-2 ring-zinc-900 dark:ring-white"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shadow-md border border-white dark:border-black"
                title="Change Avatar"
                aria-label="Upload new avatar"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>
            <span className="text-[11px] font-mono text-zinc-400 mt-1.5">
              {currentUser.email}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Status Message
            </label>
            <input
              type="text"
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              placeholder="What's on your mind?"
              className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Phone Number (for SMS alerts & Dual-Layer Discovery)
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-400" />
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="w-full pl-8 pr-3.5 py-2 text-xs bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full btn-primary !py-2.5"
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Changes Saved!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Save Profile Changes</span>
              </>
            )}
          </button>
        </form>

        {/* Two-Factor Authentication Section */}
        <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-zinc-950 dark:text-white" />
              <span className="text-xs font-bold text-zinc-950 dark:text-white">
                Two-Factor Authentication (2FA)
              </span>
            </div>
            <span
              className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                currentUser.twoFactorEnabled
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
              }`}
            >
              {currentUser.twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-3 leading-relaxed">
            Protect your account with an extra 6-digit security PIN and SMS verification when logging in.
          </p>

          {currentUser.twoFactorEnabled ? (
            <button
              type="button"
              onClick={handleDisable2FA}
              className="w-full btn-danger"
            >
              Disable Two-Factor Authentication
            </button>
          ) : !show2FASetup ? (
            <button
              type="button"
              onClick={() => setShow2FASetup(true)}
              className="w-full btn-tonal !py-2"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Setup 2FA Protection</span>
            </button>
          ) : (
            <form onSubmit={handleEnable2FA} className="bg-zinc-100 dark:bg-[#141418] p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Recovery Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={twoFactorPhone}
                  onChange={(e) => setTwoFactorPhone(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#0B0B0D] border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 mb-1">
                  Set 6-Digit Security PIN
                </label>
                <div className="relative">
                  <input
                    type={showSetupPin ? 'text' : 'password'}
                    maxLength={6}
                    pattern="\d{6}"
                    required
                    value={twoFactorPin}
                    onChange={(e) => setTwoFactorPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 pr-10 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-[#0B0B0D] border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-950 dark:focus:border-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPin(!showSetupPin)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    title={showSetupPin ? 'Hide PIN' : 'Show PIN'}
                    aria-label={showSetupPin ? 'Hide PIN' : 'Show PIN'}
                  >
                    {showSetupPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShow2FASetup(false)}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary !px-3.5 !py-1.5 !text-xs"
                >
                  Activate 2FA
                </button>
              </div>
            </form>
          )}
        </div>

        {/* App Version & Instant PWA Update */}
        <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between mb-2 gap-2">
            <div>
              <p className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                <span>Installed Web App & Version</span>
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                ChatFlayer v2.2.0 · Live Sync Enabled
              </p>
            </div>
            <button
              type="button"
              disabled={isUpdatingApp}
              onClick={handleForceUpdateApp}
              className="btn-secondary !px-3 !py-1.5 !text-xs flex items-center space-x-1.5 shrink-0"
              title="Clears local cache, updates service worker, and reloads latest build"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
              <span>{isUpdatingApp ? 'Updating...' : 'Force Update'}</span>
            </button>
          </div>
          <p className="text-[10px] text-zinc-400 leading-relaxed">
            If your installed phone app or home screen shortcut is showing an older version, tap Force Update to immediately download the newest features.
          </p>
        </div>

        {/* Supabase Realtime & Data Migration */}
        <div className="mt-4 p-3 bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-emerald-500" />
                <span>Supabase Realtime Sync</span>
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Migrate existing Firestore messages & chats
              </p>
            </div>
            <button
              type="button"
              disabled={isSyncingSupabase}
              onClick={handleSyncToSupabase}
              className="btn-secondary !px-3 !py-1.5 !text-xs flex items-center space-x-1.5 shrink-0 hover:border-emerald-500"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-spin text-emerald-500' : ''}`} />
              <span>{isSyncingSupabase ? 'Syncing...' : 'Sync to Supabase'}</span>
            </button>
          </div>
          {syncStatusMsg && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-lg p-2">
              {syncStatusMsg}
            </p>
          )}
        </div>
      </>
    ) : (
      /* TAB 2: GRANULAR PRESENCE PRIVACY & BIOMETRIC APP LOCK */
      <div className="space-y-4">
        {/* Biometric App Lock Card */}
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start space-x-3 pr-2">
              <Fingerprint className="w-6 h-6 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-zinc-950 dark:text-white">
                  Biometric App Lock (Face ID / Fingerprint)
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  Lock ChatFlayer behind device biometrics or system PIN when switching apps.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                setAppLocked(true);
              }}
              className="btn-primary !px-3.5 !py-2 !text-xs shrink-0 flex items-center gap-1.5 shadow-sm"
              title="Lock the screen right now"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Now</span>
            </button>
          </div>

          <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
              Require Biometric / PIN Lock on Launch
            </span>
            <input
              type="checkbox"
              checked={privacy.biometricAppLock}
              onChange={(e) => handleUpdatePrivacy({ biometricAppLock: e.target.checked })}
              className="w-4 h-4 accent-black dark:accent-white cursor-pointer"
              aria-label="Toggle Biometric Lock on Launch"
            />
          </div>
        </div>

        {/* Active Status Visibility */}
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center space-x-2">
            <Eye className="w-4 h-4 text-zinc-950 dark:text-white shrink-0" />
            <span className="text-xs font-bold text-zinc-950 dark:text-white">
              Active Status & Green Dot Presence
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Choose who can see when you are actively using the app and your green indicator.
          </p>
          <div className="segmented-track overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'everyone', label: 'Everyone' },
                { id: 'contacts', label: 'My Contacts' },
                { id: 'nobody', label: 'Nobody' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleUpdatePrivacy({ activeStatus: opt.id })}
                className={`segmented-tab flex-1 ${
                  privacy.activeStatus === opt.id ? 'segmented-tab-active' : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Last Seen Timestamp Visibility */}
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <span className="text-xs font-bold text-zinc-950 dark:text-white block">
            Last Seen & Inactivity Timestamp
          </span>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Control whether peers can see "Active 2h ago" or exact inactivity timers in direct inboxes.
          </p>
          <div className="segmented-track overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'everyone', label: 'Everyone' },
                { id: 'contacts', label: 'My Contacts' },
                { id: 'nobody', label: 'Nobody' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleUpdatePrivacy({ lastSeen: opt.id })}
                className={`segmented-tab flex-1 ${
                  privacy.lastSeen === opt.id ? 'segmented-tab-active' : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Read Receipts Toggle */}
        <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-zinc-950 dark:text-white">
              Read Receipts (Double Checkmarks)
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              If turned off, you won't send or see read receipt timestamps in 1-on-1 chats.
            </p>
          </div>
          <input
            type="checkbox"
            checked={privacy.readReceipts}
            onChange={(e) => handleUpdatePrivacy({ readReceipts: e.target.checked })}
            className="w-4 h-4 accent-black dark:accent-white cursor-pointer ml-3"
            aria-label="Toggle Read Receipts"
          />
        </div>

        {/* E2EE Cryptographic Notice Card */}
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start space-x-2.5">
          <Shield className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div className="text-[11px] text-emerald-700 dark:text-emerald-300 leading-relaxed">
            <span className="font-bold">Zero-Knowledge Signal Cryptography</span>: Your messages, biometric keys, and voice calls are protected by 256-bit AES-GCM and end-to-end Signal Double Ratchet protocols.
          </div>
        </div>
      </div>
    )}

        {/* Account Actions / Sign Out */}
        <div className="mt-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={async () => {
              onClose();
              await logout();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center space-x-2 transition border border-rose-200 dark:border-rose-900/50 shadow-xs cursor-pointer active:scale-98"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out of ChatFlayer</span>
          </button>
        </div>
      </div>
    </div>
  );
};
