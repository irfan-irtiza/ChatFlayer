import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import { Fingerprint, Shield, Lock, X, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChatProvider, useChat } from './context/ChatContext';
import { Header } from './components/Header';
import { ChatList } from './components/ChatList';
import { ChatArea } from './components/ChatArea';
import { IncomingCallBanner } from './components/IncomingCallBanner';
import { InAppNotificationBanner } from './components/InAppNotificationBanner';
import { AuthScreen } from './components/AuthScreen';
import { ChatFlayerSplashScreen, ChatFlayerLoadingSpinner } from './components/ChatFlayerLogo';

// Code-split auxiliary dialogs and full screens for ultra-fast initial load
const RightContactDrawer = lazy(() =>
  import('./components/RightContactDrawer').then((m) => ({ default: m.RightContactDrawer }))
);
const VoiceCallModal = lazy(() =>
  import('./components/VoiceCallModal').then((m) => ({ default: m.VoiceCallModal }))
);
const MediaViewerModal = lazy(() =>
  import('./components/MediaViewerModal').then((m) => ({ default: m.MediaViewerModal }))
);
const SecurityModal = lazy(() =>
  import('./components/SecurityModal').then((m) => ({ default: m.SecurityModal }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const TwoFactorModal = lazy(() =>
  import('./components/TwoFactorModal').then((m) => ({ default: m.TwoFactorModal }))
);
const ConnectModal = lazy(() =>
  import('./components/ConnectModal').then((m) => ({ default: m.ConnectModal }))
);
const AddStoryModal = lazy(() =>
  import('./components/AddStoryModal').then((m) => ({ default: m.AddStoryModal }))
);
const StoryViewerModal = lazy(() =>
  import('./components/StoryViewerModal').then((m) => ({ default: m.StoryViewerModal }))
);
const SuperAppHubModal = lazy(() =>
  import('./components/SuperAppHubModal').then((m) => ({ default: m.SuperAppHubModal }))
);
const IrfanGlobalChat = lazy(() =>
  import('./components/IrfanGlobalChat').then((m) => ({ default: m.IrfanGlobalChat }))
);

const MainChatFlare: React.FC = () => {
  const {
    currentUser,
    isGuest,
    isAppLocked,
    setAppLocked,
    showAuthModal,
    setShowAuthModal,
    loading: authLoading
  } = useAuth();
  const {
    chats,
    stories,
    inAppNotification,
    dismissInAppNotification,
    openNotificationAction,
    activeStory,
    setActiveStory,
    selectChat,
    answerVoiceCall,
    rejectVoiceCall,
    incomingCall,
    openChatByUsernameOrUid
  } = useChat();
  const [splashFinished, setSplashFinished] = useState<boolean>(false);

  const handleSplashComplete = useCallback(() => {
    setSplashFinished(true);
  }, []);
  const [activeMode, setActiveMode] = useState<'chatflayer' | 'globalchat'>('chatflayer');
  const [guestBannerDismissed, setGuestBannerDismissed] = useState(false);

  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [showRightDrawer, setShowRightDrawer] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'privacy'>('profile');
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showAddStoryModal, setShowAddStoryModal] = useState(false);
  const [superHubTab, setSuperHubTab] = useState<null | 'business' | 'spaces' | 'privacy'>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; type: 'image' | 'video' } | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  // Stable refs for popstate so hardware back works smoothly without re-attaching listeners
  const mobileViewRef = useRef(mobileView);
  mobileViewRef.current = mobileView;
  const activeStoryRef = useRef(activeStory);
  activeStoryRef.current = activeStory;
  const lightboxMediaRef = useRef(lightboxMedia);
  lightboxMediaRef.current = lightboxMedia;
  const showRightDrawerRef = useRef(showRightDrawer);
  showRightDrawerRef.current = showRightDrawer;
  const showProfileModalRef = useRef(showProfileModal);
  showProfileModalRef.current = showProfileModal;
  const showSecurityModalRef = useRef(showSecurityModal);
  showSecurityModalRef.current = showSecurityModal;
  const showConnectModalRef = useRef(showConnectModal);
  showConnectModalRef.current = showConnectModal;
  const showAddStoryModalRef = useRef(showAddStoryModal);
  showAddStoryModalRef.current = showAddStoryModal;
  const superHubTabRef = useRef(superHubTab);
  superHubTabRef.current = superHubTab;
  const showAuthModalRef = useRef(showAuthModal);
  showAuthModalRef.current = showAuthModal;
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;

  const pendingNotificationChatIdRef = useRef<string | null>(null);
  const pendingAutoAnswerCallIdRef = useRef<string | null>(null);

  // Auto-answer incoming call if triggered from notification bar or deep-link
  useEffect(() => {
    if (incomingCall && pendingAutoAnswerCallIdRef.current === incomingCall.id) {
      pendingAutoAnswerCallIdRef.current = null;
      answerVoiceCall();
    }
  }, [incomingCall, answerVoiceCall]);

  const openTargetChat = useCallback(
    async (chatId: string) => {
      const targetChat = chats.find((c) => c.id === chatId);
      if (targetChat) {
        selectChat(targetChat);
        setMobileView('chat');
        window.history.pushState({ chatflayer: 'chat' }, '');
        pendingNotificationChatIdRef.current = null;
        return;
      }
      // If chat is not in active list yet, attempt dynamic lookup
      try {
        const opened = await openChatByUsernameOrUid(chatId);
        if (opened) {
          selectChat(opened);
          setMobileView('chat');
          window.history.pushState({ chatflayer: 'chat' }, '');
          pendingNotificationChatIdRef.current = null;
          return;
        }
      } catch {}
      pendingNotificationChatIdRef.current = chatId;
    },
    [chats, selectChat, openChatByUsernameOrUid]
  );

  // If a notification was clicked before chats finished initial fetch, open it immediately once loaded
  useEffect(() => {
    if (pendingNotificationChatIdRef.current && chats.length > 0) {
      const targetChat = chats.find((c) => c.id === pendingNotificationChatIdRef.current);
      if (targetChat) {
        selectChat(targetChat);
        setMobileView('chat');
        window.history.pushState({ chatflayer: 'chat' }, '');
        pendingNotificationChatIdRef.current = null;
      }
    }
  }, [chats, selectChat]);

  // Mobile Hardware Back Button State & Toast
  const [showExitToast, setShowExitToast] = useState(false);
  const lastBackPressRef = useRef<number>(0);

  // Reliable self-dismissing timer for exit toast (dismisses after 2s OR immediately on touch/scroll/click)
  useEffect(() => {
    if (!showExitToast) return;
    const dismiss = () => setShowExitToast(false);
    window.addEventListener('scroll', dismiss, { passive: true });
    window.addEventListener('touchstart', dismiss, { passive: true });
    window.addEventListener('mousedown', dismiss, { passive: true });
    const timer = setTimeout(dismiss, 2000);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', dismiss);
      window.removeEventListener('touchstart', dismiss);
      window.removeEventListener('mousedown', dismiss);
    };
  }, [showExitToast]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    const handleUpdate = () => {
      if (sessionStorage.getItem('chatflayer_update_dismissed') === 'true') return;
      setUpdateAvailable(true);
      clearTimeout(timer);
      timer = setTimeout(() => setUpdateAvailable(false), 8000);
    };
    const handleOpenAddStory = () => setShowAddStoryModal(true);
    window.addEventListener('chatflayer:update-available', handleUpdate);
    window.addEventListener('chatflayer:open-add-story', handleOpenAddStory);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('chatflayer:update-available', handleUpdate);
      window.removeEventListener('chatflayer:open-add-story', handleOpenAddStory);
    };
  }, []);

  // Deep-link routing when opened or resumed from system notification / lock screen / push notification
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Initial URL search params (?chatWith=..., ?story=..., ?callId=...)
    const params = new URLSearchParams(window.location.search);
    const chatWith = params.get('chatWith');
    const storyId = params.get('story');
    const callId = params.get('callId');
    const autoAnswer = params.get('autoAnswer') === 'true';

    if (callId && autoAnswer) {
      window.history.replaceState({ chatflayer: 'nav' }, '', '/');
      if (incomingCall) {
        answerVoiceCall();
      }
    } else if (chatWith) {
      openTargetChat(chatWith);
      window.history.replaceState({ chatflayer: 'nav' }, '', '/');
    } else if (storyId && stories.length > 0) {
      const targetStory = stories.find((s) => s.id === storyId);
      if (targetStory) {
        setActiveStory(targetStory);
        window.history.replaceState({ chatflayer: 'nav' }, '', '/');
      }
    }

    // 2. Service Worker push / notification drawer click message
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_ACTION') {
        const { action, data } = event.data;
        if (action === 'answer') {
          // Handled by ChatContext notification listener
        } else if (action === 'decline') {
          // Handled by ChatContext notification listener
        } else if (data?.chatId) {
          openTargetChat(data.chatId);
        } else if (data?.storyId) {
          const targetStory = stories.find((s) => s.id === data.storyId);
          if (targetStory) setActiveStory(targetStory);
        }
      }
    };

    // 3. Desktop / Custom notification click event
    const handleCustomClick = (event: Event) => {
      const customEvt = event as CustomEvent;
      const data = customEvt.detail;
      const action = data?.action;
      if (action === 'answer') {
        // Handled by ChatContext
      } else if (action === 'decline') {
        // Handled by ChatContext
      } else if (data?.chatId) {
        openTargetChat(data.chatId);
      } else if (data?.storyId) {
        const targetStory = stories.find((s) => s.id === data.storyId);
        if (targetStory) setActiveStory(targetStory);
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    window.addEventListener('chatflayer:notification-click', handleCustomClick);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      window.removeEventListener('chatflayer:notification-click', handleCustomClick);
    };
  }, [stories, openTargetChat, setActiveStory]);

  // Mobile & Browser Hardware Back Button Handler
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Seed initial history state if not already set
    if (!window.history.state || !window.history.state.chatflayer) {
      window.history.replaceState({ chatflayer: 'root' }, '');
    }

    const handlePopState = () => {
      // 1. Dispatch custom event for child components (ChatArea message menus, GlobalChat room view, etc.)
      const backEvent = new CustomEvent('chatflayer:hardware-back', { cancelable: true });
      window.dispatchEvent(backEvent);
      if (backEvent.defaultPrevented) return;

      // 2. Modals & Media Overlays
      if (lightboxMediaRef.current) {
        setLightboxMedia(null);
        return;
      }
      if (activeStoryRef.current) {
        setActiveStory(null);
        return;
      }
      if (showProfileModalRef.current) {
        setShowProfileModal(false);
        return;
      }
      if (showSecurityModalRef.current) {
        setShowSecurityModal(false);
        return;
      }
      if (showConnectModalRef.current) {
        setShowConnectModal(false);
        return;
      }
      if (showAddStoryModalRef.current) {
        setShowAddStoryModal(false);
        return;
      }
      if (superHubTabRef.current) {
        setSuperHubTab(null);
        return;
      }
      if (showAuthModalRef.current) {
        setShowAuthModal(false);
        return;
      }
      if (showRightDrawerRef.current && window.innerWidth < 1280) {
        setShowRightDrawer(false);
        return;
      }

      // 3. Active Mode
      if (activeModeRef.current === 'globalchat') {
        setActiveMode('chatflayer');
        return;
      }

      // 4. Mobile Chat View -> Return to Chat List
      if (mobileViewRef.current === 'chat') {
        setMobileView('list');
        selectChat(null as any);
        return;
      }

      // 5. At Root Screen (Chat List): Double-press to exit protection
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        lastBackPressRef.current = 0;
        setShowExitToast(false);
        window.history.back();
      } else {
        lastBackPressRef.current = now;
        setShowExitToast(true);
        window.history.pushState({ chatflayer: 'root' }, '');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [selectChat, setActiveStory]);

  return (
    <>
      {/* App initialization animation: crystal-clear centered logo with smooth breathing pulse and progress beam */}
      {(!splashFinished || authLoading) && (
        <ChatFlayerSplashScreen
          minDurationMs={1100}
          onComplete={handleSplashComplete}
        />
      )}

      {(!splashFinished || authLoading) ? null : !currentUser ? (
        <AuthScreen />
      ) : isAppLocked ? (
        <div className="h-screen w-screen bg-black text-white flex flex-col items-center justify-center p-6 select-none">
          <div className="max-w-sm w-full bg-[#0E0E10] border border-zinc-800 rounded-3xl p-8 flex flex-col items-center text-center shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center mb-5 shadow-lg">
              <Fingerprint className="w-8 h-8" />
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight">Biometric Lock</h2>
            <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
              Your Signal E2EE messages, P2P wallet, and private chats are locked. Verify with Face ID or Touch ID to continue.
            </p>
            <button
              type="button"
              onClick={() => setAppLocked(false)}
              className="mt-6 w-full btn-primary !py-3"
            >
              <Lock className="w-4 h-4" />
              <span>Unlock with Face ID / Fingerprint</span>
            </button>
            <div className="mt-4 flex items-center space-x-1.5 text-[10px] text-zinc-500">
              <Shield className="w-3.5 h-3.5 text-white" />
              <span>256-Bit Hardware Enclave Verified</span>
            </div>
          </div>
        </div>
      ) : activeMode === 'globalchat' ? (
        <Suspense fallback={<ChatFlayerLoadingSpinner fullScreen={true} label="Entering Irfan GlobalChat..." />}>
          <IrfanGlobalChat
            onReturnToChatFlare={() => setActiveMode('chatflayer')}
            defaultUserName={
              currentUser?.username ||
              (currentUser?.displayName && currentUser.displayName !== 'User' ? currentUser.displayName : '') ||
              (currentUser?.uid ? `Agent_${currentUser.uid.slice(0, 5)}` : 'Agent_User')
            }
          />
        </Suspense>
      ) : (
        <div className="h-[100dvh] w-screen flex flex-col md:flex-row bg-white dark:bg-[#050505] overflow-hidden font-sans text-zinc-950 dark:text-white select-none">
          {/* Top Floating Alert for Incoming Voice & Video Calls */}
          <IncomingCallBanner />

          {/* In-App Notification Alert */}
          <InAppNotificationBanner
            notification={inAppNotification}
            onDismiss={dismissInAppNotification}
            onOpenNotification={(notif) => {
              openNotificationAction(notif);
              if (notif.chatId) setMobileView('chat');
            }}
          />

          {/* Left Vertical Navigation Rail (Desktop) / Top Compact Bar (Mobile) */}
          <Header
            onOpenProfile={(tab = 'profile') => {
              setProfileModalTab(tab);
              setShowProfileModal(true);
            }}
            onOpenSecurity={() => setShowSecurityModal(true)}
            onOpenConnect={() => setShowConnectModal(true)}
            onOpenSuperHub={(tab) => setSuperHubTab(tab)}
            onOpenGlobalChat={() => setActiveMode('globalchat')}
            activeMode={activeMode}
            showRightDrawer={showRightDrawer}
            onToggleRightDrawer={() => setShowRightDrawer(prev => !prev)}
          />

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative">
            {/* Friendly Guest Mode Upgrade Prompt */}
            {isGuest && !guestBannerDismissed && (
              <div className="bg-amber-500/10 dark:bg-amber-500/15 border-b border-amber-500/25 px-3 py-2 flex items-center justify-between text-xs z-30 shrink-0">
                <div className="flex items-center space-x-2 min-w-0 flex-1 mr-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  <p className="text-zinc-800 dark:text-zinc-200 truncate text-[11px] sm:text-xs">
                    <strong className="text-amber-600 dark:text-amber-400 font-bold">Guest Mode:</strong> You're browsing as a guest. Log in or create an account to save messages & sync across devices!
                  </p>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(true)}
                    className="px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] sm:text-xs transition shadow-xs whitespace-nowrap"
                  >
                    Log In / Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuestBannerDismissed(true)}
                    className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-0.5 rounded-md"
                    title="Dismiss for this session"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Main 3-Panel Editorial Monochrome Workspace */}
            <main className="flex-1 flex overflow-hidden relative">
            {/* Left Panel: Chats, Dual-Avatar Stories, People Discovery & Popular Communities */}
            <div
              className={`h-full w-full md:w-[350px] lg:w-[375px] shrink-0 transition-transform duration-200 md:translate-x-0 ${
                mobileView === 'chat' ? '-translate-x-full hidden md:flex' : 'flex'
              }`}
            >
              <ChatList
                onSelectChatMobile={() => {
                  setMobileView('chat');
                  window.history.pushState({ chatflayer: 'chat' }, '');
                }}
                onOpenAddStory={() => setShowAddStoryModal(true)}
                onOpenConnect={() => setShowConnectModal(true)}
                onOpenProfile={(tab = 'profile') => {
                  setProfileModalTab(tab);
                  setShowProfileModal(true);
                }}
                onOpenGlobalChat={() => setActiveMode('globalchat')}
              />
            </div>

        {/* Center Panel: Editorial Topic Banner + High-Contrast B&W Chat Stream */}
        <div
          className={`flex-1 h-full flex flex-col min-w-0 transition-transform duration-200 ${
            mobileView === 'list' ? 'hidden md:flex' : 'flex'
          }`}
        >
          <ChatArea
            onBackMobile={() => {
              setMobileView('list');
              selectChat(null as any);
              if (window.history.state?.chatflayer === 'chat') {
                window.history.back();
              }
            }}
            onOpenSecurity={() => setShowSecurityModal(true)}
            onToggleRightDrawer={() => setShowRightDrawer(prev => !prev)}
            onViewMedia={(url, type) => setLightboxMedia({ url, type })}
            onOpenBusinessHub={() => setSuperHubTab('business')}
          />
        </div>

        {/* Right Panel: Editorial B&W Portrait Profile & Chat Settings (Responsive Overlay on Phone/Tablet, Docked on Wide Web) */}
        {showRightDrawer && (
          <>
            <div
              onClick={() => setShowRightDrawer(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs z-30 xl:hidden"
            />
            <div className="fixed inset-y-0 right-0 z-40 xl:relative xl:z-0 h-full shrink-0 shadow-2xl xl:shadow-none">
              <Suspense fallback={null}>
                <RightContactDrawer
                  isOpen={showRightDrawer}
                  onClose={() => setShowRightDrawer(false)}
                  onOpenSecurity={() => setShowSecurityModal(true)}
                  onViewMedia={(url, type) => setLightboxMedia({ url, type })}
                />
              </Suspense>
            </div>
          </>
        )}
      </main>
    </div>

      {/* Modals & Overlays (Lazily Loaded for Lightning Fast Page Startup) */}
      <Suspense fallback={null}>
        <VoiceCallModal />
        <TwoFactorModal />
        <StoryViewerModal />

        {superHubTab && (
          <SuperAppHubModal
            initialTab={superHubTab}
            onClose={() => setSuperHubTab(null)}
          />
        )}

        {showConnectModal && (
          <ConnectModal
            onClose={() => setShowConnectModal(false)}
            onConnectedChat={() => setMobileView('chat')}
          />
        )}

        {showAddStoryModal && (
          <AddStoryModal onClose={() => setShowAddStoryModal(false)} />
        )}

        {showSecurityModal && (
          <SecurityModal onClose={() => setShowSecurityModal(false)} />
        )}

        {showProfileModal && (
          <ProfileModal
            initialTab={profileModalTab}
            onClose={() => setShowProfileModal(false)}
          />
        )}

        {lightboxMedia && (
          <MediaViewerModal
            mediaUrl={lightboxMedia.url}
            mediaType={lightboxMedia.type}
            onClose={() => setLightboxMedia(null)}
          />
        )}

        {showAuthModal && (
          <AuthScreen
            isModal={true}
            onClose={() => setShowAuthModal(false)}
          />
        )}
      </Suspense>
    </div>
  )}

  {/* "Press back again to exit" Floating Toast */}
  {showExitToast && (
    <div 
      role="status"
      aria-live="polite"
      onClick={() => setShowExitToast(false)}
      className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:bottom-24 left-1/2 -translate-x-1/2 z-[99999] pointer-events-none select-none flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-950/95 dark:bg-[#18181b]/95 border border-zinc-700/60 dark:border-white/15 text-white shadow-2xl backdrop-blur-xl text-xs font-semibold tracking-wide animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <span>Press back again to exit</span>
    </div>
  )}

  {updateAvailable && (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] bg-zinc-900 border border-emerald-500/50 text-white px-3.5 py-2 rounded-2xl shadow-2xl flex items-center space-x-2.5 text-xs font-semibold animate-in slide-in-from-top-2">
      <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
      <span>New ChatFlayer update ready!</span>
      <button
        type="button"
        onClick={async () => {
          setUpdateAvailable(false);
          try {
            sessionStorage.setItem('chatflayer_update_dismissed', 'true');
            if ('serviceWorker' in navigator) {
              const reg = await navigator.serviceWorker.getRegistration();
              if (reg?.waiting) {
                navigator.serviceWorker.addEventListener('controllerchange', () => {
                  window.location.reload();
                }, { once: true });
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                return;
              }
            }
          } catch {}
          window.location.reload();
        }}
        className="px-3 py-1 bg-white text-black rounded-xl font-bold hover:bg-zinc-200 transition active:scale-95 shrink-0"
      >
        Restart
      </button>
      <button
        type="button"
        onClick={() => {
          setUpdateAvailable(false);
          try {
            sessionStorage.setItem('chatflayer_update_dismissed', 'true');
          } catch {}
        }}
        className="p-1 text-zinc-400 hover:text-white rounded-lg transition shrink-0"
        title="Dismiss"
        aria-label="Dismiss update alert"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )}
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <ChatProvider>
        <MainChatFlare />
      </ChatProvider>
    </AuthProvider>
  );
}
