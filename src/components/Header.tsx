import React, { useState } from 'react';
import {
  Shield,
  Moon,
  Sun,
  Bell,
  BellOff,
  LogOut,
  User,
  PhoneCall,
  Radio,
  PanelRight,
  MessageSquare,
  ShoppingBag,
  Headphones,
  Fingerprint,
  UserPlus,
  Lock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { ChatFlayerIcon } from './ChatFlayerLogo';
import { IrfanGlobalChatMedalLogo } from './GlobalChatLogos';
import { NotificationHelpModal } from './NotificationHelpModal';

interface HeaderProps {
  onOpenProfile: (tab?: 'profile' | 'privacy') => void;
  onOpenSecurity: () => void;
  onOpenConnect: () => void;
  onOpenSuperHub: (tab: 'business' | 'spaces' | 'privacy') => void;
  onOpenGlobalChat?: () => void;
  activeMode?: 'chatflayer' | 'globalchat';
  showRightDrawer: boolean;
  onToggleRightDrawer: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
  onOpenSecurity,
  onOpenConnect,
  onOpenSuperHub,
  onOpenGlobalChat,
  activeMode = 'chatflayer',
  showRightDrawer,
  onToggleRightDrawer
}) => {
  const {
    currentUser,
    theme,
    toggleTheme,
    logout,
    requestNotificationPermission,
    notificationPermission,
    setAppLocked
  } = useAuth();
  const { chats, activeChat, selectChat, activeCall } = useChat();
  const [showUserMenu, setShowUserMenu] = useState<boolean>(false);
  const [showNotifHelpModal, setShowNotifHelpModal] = useState<boolean>(false);

  const handleToggleNotifications = async () => {
    // If the browser already blocked/denied permission, requestPermission() silently resolves
    // to 'denied' without showing any dialog. Show the direct unblock help modal instead.
    const isCurrentlyDenied =
      notificationPermission === 'denied' ||
      (typeof Notification !== 'undefined' && Notification.permission === 'denied');

    if (isCurrentlyDenied) {
      setShowNotifHelpModal(true);
      return;
    }

    const perm = await requestNotificationPermission();
    if (perm === 'denied') {
      setShowNotifHelpModal(true);
    }
  };

  return (
    <>
      <nav className="w-full md:w-16 h-14 md:h-screen shrink-0 bg-white dark:bg-[#070709] border-b md:border-b-0 md:border-r border-zinc-200 dark:border-zinc-900 flex md:flex-col items-center justify-between px-2.5 sm:px-3 md:px-0 md:py-4 z-30 select-none">
      {/* Top Branding Logo + "Chats" Title on Mobile */}
      <div className="flex items-center space-x-2.5 md:space-x-0 md:flex-col md:space-y-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            const firstChat = chats[0];
            if (firstChat) selectChat(firstChat);
          }}
          className="group relative focus:outline-none"
          title="ChatFlayer"
          aria-label="ChatFlayer home"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-zinc-900 border border-zinc-800 text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 overflow-hidden p-1">
            <ChatFlayerIcon size={26} variant="white" glow={true} />
          </div>
        </button>
        <span className="md:hidden font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Chats
        </span>
      </div>

      {/* Center Navigation Shortcuts (Desktop Only - hidden on mobile phone screens to keep header clean) */}
      <div className="hidden md:flex md:flex-col items-center md:space-y-2 px-1 shrink min-w-0">
        {/* Direct Messages & Groups */}
        <button
          type="button"
          onClick={() => {
            const first = chats[0];
            if (first) selectChat(first);
          }}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 relative bg-black text-white dark:bg-white dark:text-black shadow-xs"
          title="Messages, Communities & Channels"
          aria-label="Messages & Chats"
        >
          <MessageSquare className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        </button>

        {/* Add People / Discovery */}
        <button
          type="button"
          onClick={onOpenConnect}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 relative"
          title="Add People & Universal Discovery"
          aria-label="Add People"
        >
          <UserPlus className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-zinc-900 dark:text-white" />
        </button>

        {/* IRFAN Global Chat Original Frequencies Hub Tab */}
        {onOpenGlobalChat && (
          <button
            type="button"
            onClick={onOpenGlobalChat}
            className={`btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 relative group ${
              activeMode === 'globalchat'
                ? 'bg-blue-600 text-white ring-2 ring-blue-400 shadow-md'
                : 'hover:bg-blue-500/10'
            }`}
            title="IRFAN - Global Chat (Original Frequencies & Inboxes)"
            aria-label="IRFAN Global Chat"
          >
            <IrfanGlobalChatMedalLogo size={18} />
          </button>
        )}

        {/* Super-App Spaces & Audio Rooms Hub */}
        <button
          type="button"
          onClick={() => onOpenSuperHub('spaces')}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 hidden sm:flex"
          title="Live Spaces & Drop-in Audio Rooms"
          aria-label="Audio Spaces Hub"
        >
          <Radio className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-zinc-900 dark:text-white" />
        </button>

        {/* Super-App Business Hub (Catalog, Orders, P2P Invoicing) */}
        <button
          type="button"
          onClick={() => onOpenSuperHub('business')}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 hidden sm:flex"
          title="Super-App Commerce & P2P Payments Hub"
          aria-label="Business Commerce Hub"
        >
          <ShoppingBag className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        </button>

        {/* End-to-End Cryptographic Security Hub */}
        <button
          type="button"
          onClick={onOpenSecurity}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 shrink-0 hidden sm:flex text-emerald-600 dark:text-emerald-400"
          title="Signal 256-Bit E2EE Security, Safety Numbers & Verifications"
          aria-label="E2EE Security Hub"
        >
          <Shield className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        </button>
      </div>

      {/* Bottom Controls (Notifications, Theme, Profile & Mobile Add People) */}
      <div className="flex md:flex-col items-center space-x-1 sm:space-x-1.5 md:space-x-0 md:space-y-2 shrink-0">
        {/* Active Call Floating Pulse indicator */}
        {activeCall && (
          <div
            className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center animate-pulse shadow-lg cursor-pointer"
            title="Call in progress"
          >
            <PhoneCall className="w-4 h-4" />
          </div>
        )}

        {/* Add People Button (Integrated into mobile top bar to save space) */}
        <button
          type="button"
          onClick={onOpenConnect}
          className="btn-icon md:hidden !w-8 !h-8 sm:!w-9 sm:!h-9"
          title="Add People & Universal Discovery"
          aria-label="Add People"
        >
          <UserPlus className="w-4.5 h-4.5 text-zinc-950 dark:text-white" />
        </button>

        {/* Toggle Theme (Pure Obsidian B&W vs Clean Editorial Light) */}
        <button
          type="button"
          onClick={toggleTheme}
          className="btn-icon hidden md:flex"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
        </button>

        {/* Push Notifications Toggle */}
        <button
          type="button"
          onClick={handleToggleNotifications}
          className="btn-icon !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 flex relative"
          title={`Push notifications: ${notificationPermission}`}
          aria-label="Toggle Push Notifications"
        >
          {notificationPermission === 'granted' ? (
            <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-emerald-500" />
          ) : (
            <>
              <BellOff className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-500/80" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            </>
          )}
        </button>

        {/* Toggle Editorial Profile & AI Inspector Drawer (Hidden on mobile top bar, visible on desktop) */}
        <button
          type="button"
          onClick={onToggleRightDrawer}
          className={`btn-icon hidden md:flex !w-8 !h-8 sm:!w-9 sm:!h-9 md:!w-10 md:!h-10 ${
            showRightDrawer
              ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-950 dark:text-white'
              : ''
          }`}
          title="Toggle Profile & AI Inspector Drawer"
          aria-label="Toggle Inspector Drawer"
        >
          <PanelRight className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        </button>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="p-0.5 rounded-full ring-2 ring-black dark:ring-white shadow-xs focus:outline-none shrink-0 cursor-pointer active:scale-95 transition"
            title={`${currentUser?.displayName || 'User'} — Account Menu & Log Out`}
            aria-label="User account menu"
          >
            <img
              src={
                currentUser?.photoURL ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid || 'user'}`
              }
              alt={currentUser?.displayName || 'User'}
              referrerPolicy="no-referrer"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover"
            />
          </button>

          {showUserMenu && (
            <>
              {/* Invisible backdrop to dismiss popover when tapping anywhere outside */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowUserMenu(false)}
              />
              <div className="absolute right-0 top-12 md:top-auto md:bottom-0 md:left-14 md:right-auto w-64 bg-white dark:bg-[#111113] rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                  <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                    {currentUser?.displayName || 'Signed In User'}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {currentUser?.username ? `@${currentUser.username}` : currentUser?.email}
                  </p>
                  {currentUser?.phoneNumber && (
                    <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                      {currentUser.phoneNumber}
                    </p>
                  )}
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenProfile('profile');
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition"
                  >
                    <User className="w-4 h-4 text-zinc-900 dark:text-white shrink-0" />
                    <span>Profile & 2FA Security</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenProfile('privacy');
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition"
                  >
                    <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Privacy & Presence</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setAppLocked(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition"
                  >
                    <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Lock App Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenConnect();
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition"
                  >
                    <UserPlus className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>Add People & QR Code</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenSecurity();
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition"
                  >
                    <Shield className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>E2EE Safety Numbers</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 transition md:hidden"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Moon className="w-4 h-4 text-zinc-800 shrink-0" />
                    )}
                    <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
                  </button>
                </div>

                <div className="border-t border-zinc-100 dark:border-zinc-800 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center space-x-2.5 transition"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>

    {/* Unblock & Help Guide Modal for Notifications */}
    <NotificationHelpModal
      isOpen={showNotifHelpModal}
      onClose={() => setShowNotifHelpModal(false)}
    />
  </>
  );
};
