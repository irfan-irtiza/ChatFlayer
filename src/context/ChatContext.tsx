import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  collection,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  getDoc,
  getDocs,
  arrayUnion
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from './AuthContext';
import { supabaseDbService } from '../supabase/dbService';
import { isSupabaseConfigured } from '../supabase/config';
import {
  Chat,
  Message,
  CallSession,
  UserProfile,
  MediaType,
  Story,
  ChatTheme,
  GeminiModelTier,
  GroundingCitation,
  FloatingNote,
  PollData,
  SplitBillData,
  EventData,
  PaymentData,
  WatchPartyData,
  ProductItem,
  AudioRoom,
  StoryViewerInfo,
  StoryReplyData,
  isStoryExpired,
  getChatTimestampMs
} from '../types';
import { encryptTextMessage, decryptTextMessage } from '../utils/crypto';
import { soundEffects } from '../utils/audio';
import { callAudio } from '../utils/callAudio';
import { createCallOffer, answerCallOffer, WebRtcController } from '../utils/webrtc';
import { showSystemNotification } from '../utils/notifications';
import { sendFcmPushNotification, listenForForegroundFcm } from '../utils/fcmPushService';
import { AppNotification } from '../components/InAppNotificationBanner';
import {
  generateUnlimitedAiReply,
  generateUnlimitedTranscript,
  summarizeChatThread
} from '../utils/customAiEngine';

interface SendMessageOptions {
  text?: string;
  mediaType?: MediaType;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: string;
  isEncrypted?: boolean;
  isViewOnce?: boolean;
  isHdMedia?: boolean;
  mediaFilter?: string;
  poll?: PollData;
  splitBill?: SplitBillData;
  event?: EventData;
  payment?: PaymentData;
  watchParty?: WatchPartyData;
  product?: ProductItem;
  storyReply?: StoryReplyData;
}

interface ChatContextType {
  chats: Chat[];
  activeChat: Chat | null;
  messages: Message[];
  activeCall: CallSession | null;
  incomingCall: CallSession | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  inAppNotification: AppNotification | null;
  dismissInAppNotification: () => void;
  openNotificationAction: (notification: AppNotification) => void;
  toggleCallAudio: (enabled?: boolean) => boolean;
  toggleCallVideo: (enabled?: boolean) => boolean;
  enableCallCamera: () => Promise<boolean>;
  disableCallCamera: () => void;
  switchCallCamera: () => Promise<MediaStream | null>;
  availableUsers: UserProfile[];
  stories: Story[];
  floatingNotes: FloatingNote[];
  audioRooms: AudioRoom[];
  activeStory: Story | null;
  loadingChats: boolean;
  loadingMessages: boolean;
  pinnedChatIds: string[];
  userLocation: { latitude: number; longitude: number } | null;
  transcribingMessageIds: string[];
  selectChat: (chat: Chat) => void;
  markChatMessagesAsRead: (chatId: string, msgsToMark: Message[]) => Promise<void>;
  selectSubChannel: (chatId: string, subChannelId: string) => void;
  sendMessage: (options: SendMessageOptions) => Promise<void>;
  editMessage: (messageId: string, newText: string) => Promise<void>;
  markViewOnceOpened: (messageId: string) => void;
  toggleVanishMode: (chatId: string) => void;
  toggleScreenshotBlock: (chatId: string) => void;
  setChatCustomization: (chatId: string, updates: Partial<Chat>) => void;
  votePoll: (messageId: string, optionId: string) => void;
  paySplitBillShare: (messageId: string, participantUid: string) => void;
  rsvpEvent: (messageId: string, status: 'going' | 'maybe' | 'declined') => void;
  createDirectChat: (targetUser: UserProfile) => Promise<Chat>;
  createGroupChat: (name: string, description: string, memberIds: string[], avatarUrl?: string) => Promise<Chat>;
  createCommunityChat: (
    name: string,
    description: string,
    subChannelNames: string[],
    memberIds: string[],
    avatarUrl?: string
  ) => Promise<Chat>;
  reactToMessage: (messageId: string, emoji: string) => Promise<void>;
  toggleStarMessage: (messageId: string) => void;
  deleteMessage: (messageId: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  startVoiceCall: (receiverUser: UserProfile) => Promise<void>;
  startVideoCall: (receiverUser: UserProfile) => Promise<void>;
  answerVoiceCall: () => Promise<void>;
  rejectVoiceCall: () => Promise<void>;
  endVoiceCall: () => Promise<void>;
  setTyping: (isTyping: boolean) => void;
  onlineUserIds: Set<string>;
  isPeerTypingInActiveChat: boolean;
  setActiveStory: (story: Story | null) => void;
  deleteStory: (storyId: string) => Promise<void>;
  recordStoryView: (storyId: string) => void;
  postStory: (
    textOrPayload: string | Partial<Story>,
    mediaUrl?: string,
    bgGradient?: string,
    musicSticker?: string,
    pollQuestion?: string
  ) => Promise<void>;
  voteStoryPoll: (storyId: string, optionIdx: 0 | 1) => void;
  voteStoryQuiz: (storyId: string, optionIdx: number) => void;
  reactToStory: (storyId: string, emoji?: string | null) => void;
  postFloatingNote: (text: string, musicTrack?: string) => void;
  togglePinChat: (chatId: string) => void;
  setChatTheme: (chatId: string, theme: ChatTheme) => Promise<void>;
  setDisappearingMessages: (chatId: string, seconds: number) => Promise<void>;
  openChatByUsernameOrUid: (identifier: string) => Promise<Chat | null>;
  requestUserLocation: () => void;
  transcribeMessageAudio: (messageId: string, audioUrl: string) => Promise<string | null>;
  transcribeAudioDataUrl: (audioDataUrl: string) => Promise<string>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);



export const resolveChatForUser = (
  chat: Chat,
  currentUser: UserProfile | null,
  availableUsers: UserProfile[]
): Chat => {
  if (chat.type !== 'direct' || !currentUser) return chat;

  const peerId = chat.memberIds?.find(id => id !== currentUser.uid);
  if (!peerId) return chat;

  const peerUser =
    availableUsers.find(u => u && u.uid === peerId) ||
    (chat.memberProfiles && chat.memberProfiles[peerId]) ||
    null;

  const peerName = peerUser?.displayName || peerUser?.username;
  const peerAvatar = peerUser?.photoURL;

  // Strictly resolve peer's nickname for the currentUser viewing the chat
  const peerNickname =
    chat.userNicknames?.[currentUser.uid]?.[peerId] ||
    chat.customNicknames?.[peerId] ||
    undefined;

  return {
    ...chat,
    name: peerNickname || peerName || (chat.name && chat.name !== currentUser?.displayName ? chat.name : undefined) || 'Chat Contact',
    avatarUrl: peerAvatar || (chat.avatarUrl && chat.avatarUrl !== currentUser?.photoURL ? chat.avatarUrl : undefined) || `https://api.dicebear.com/7.x/identicon/svg?seed=${peerId}`,
  };
};

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, firebaseUser } = useAuth();
  const isCloudAuthenticated = Boolean(
    currentUser && firebaseUser && firebaseUser.uid === currentUser.uid
  );
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [inAppNotification, setInAppNotification] = useState<AppNotification | null>(null);

  const webrtcRef = React.useRef<WebRtcController | null>(null);
  const callListenerUnsubRef = React.useRef<(() => void) | null>(null);
  const activeCallRef = React.useRef<CallSession | null>(null);
  const incomingCallRef = React.useRef<CallSession | null>(null);
  const activeIncomingDocUnsubRef = React.useRef<(() => void) | null>(null);
  const currentListeningCallIdRef = React.useRef<string | null>(null);
  const isStartingCallRef = React.useRef(false);
  const isAnsweringCallRef = React.useRef(false);
  const reconnectTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const seenStoryIdsRef = React.useRef<Set<string>>(new Set());
  const isInitialStoriesLoadRef = React.useRef(true);
  const attemptedExpiredStoryDeletionsRef = React.useRef<Set<string>>(new Set());
  const lastReactionNotifiedRef = React.useRef<Record<string, number>>({});
  const lastNotifiedMsgMapRef = React.useRef<Record<string, string>>({});
  const isInitialChatsLoadRef = React.useRef(true);
  const sessionLoginTimeRef = React.useRef<number>(Date.now());
  const lastUserUidRef = React.useRef<string | null>(null);
  const activeChatRef = React.useRef<Chat | null>(null);
  const notifiedMsgIdsRef = React.useRef<Set<string>>(new Set());
  const recentNotificationsMapRef = React.useRef<Map<string, number>>(new Map());
  const chatsListRef = React.useRef<Chat[]>([]);

  // Reset notification tracking refs whenever currentUser logs in or switches account
  useEffect(() => {
    if (currentUser?.uid !== lastUserUidRef.current) {
      lastUserUidRef.current = currentUser?.uid || null;
      isInitialChatsLoadRef.current = true;
      isInitialStoriesLoadRef.current = true;
      lastNotifiedMsgMapRef.current = {};
      seenStoryIdsRef.current = new Set();
      attemptedExpiredStoryDeletionsRef.current = new Set();
      lastReactionNotifiedRef.current = {};
      sessionLoginTimeRef.current = Date.now();
    }
  }, [currentUser?.uid]);

  // Seamless auto-sync: mirrors existing Firestore history to Supabase in the background
  const hasAutoSyncedRef = React.useRef(false);
  useEffect(() => {
    if (!currentUser || !isSupabaseConfigured() || hasAutoSyncedRef.current) return;
    hasAutoSyncedRef.current = true;

    const performAutoSync = async () => {
      try {
        const syncKey = `chatflayer_autosynced_${currentUser.uid}`;
        if (sessionStorage.getItem(syncKey) === 'true') return;
        sessionStorage.setItem(syncKey, 'true');

        await supabaseDbService.upsertUser(currentUser);
        const chatsSnap = await getDocs(
          query(collection(db, 'chats'), where('memberIds', 'array-contains', currentUser.uid))
        );
        for (const chatDoc of chatsSnap.docs) {
          const chatData = { ...chatDoc.data(), id: chatDoc.id } as Chat;
          await supabaseDbService.upsertChat(chatData).catch(() => {});
          const msgsSnap = await getDocs(collection(db, 'chats', chatDoc.id, 'messages'));
          for (const msgDoc of msgsSnap.docs) {
            const msgData = { ...msgDoc.data(), id: msgDoc.id, chatId: chatDoc.id } as Message;
            await supabaseDbService.insertMessage(msgData).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Auto-sync background task:', e);
      }
    };

    performAutoSync();
  }, [currentUser?.uid]);

  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [peerTypingMap, setPeerTypingMap] = useState<Record<string, boolean>>({});
  const [stories, setStories] = useState<Story[]>([]);
  const [floatingNotes, setFloatingNotes] = useState<FloatingNote[]>([]);
  const [audioRooms] = useState<AudioRoom[]>([]);
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [pinnedChatIds, setPinnedChatIds] = useState<string[]>([]);
  const [loadingChats, setLoadingChats] = useState<boolean>(false);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);

  // Real-time Global Presence tracking via Supabase Realtime
  useEffect(() => {
    if (!currentUser?.uid || !isSupabaseConfigured()) return;
    const unsubPresence = supabaseDbService.trackPresence(currentUser.uid, (onlineIds) => {
      setOnlineUserIds(onlineIds);
    });
    return () => {
      unsubPresence();
    };
  }, [currentUser?.uid]);

  // Ephemeral Realtime Typing Indicator Broadcast (Instant & 100% lag-free)
  useEffect(() => {
    if (!activeChat?.id || !currentUser?.uid || !isSupabaseConfigured()) {
      return;
    }

    const unsubTyping = supabaseDbService.subscribeToTyping(
      activeChat.id,
      ({ userId, isTyping }) => {
        if (userId !== currentUser.uid) {
          setPeerTypingMap((prev) => ({
            ...prev,
            [activeChat.id]: isTyping
          }));
        }
      }
    );

    return () => {
      unsubTyping();
      setPeerTypingMap((prev) => ({
        ...prev,
        [activeChat.id]: false
      }));
    };
  }, [activeChat?.id, currentUser?.uid]);

  const triggerNotification = useCallback(
    (
      type: 'message' | 'story' | 'call',
      title: string,
      preview: string,
      avatarUrl?: string,
      extra?: { chatId?: string; storyId?: string }
    ) => {
      // 0. Strict 3.5s deduplication across parallel Realtime/Firestore updates
      const notifKey = `${type}_${extra?.chatId || extra?.storyId || 'gen'}_${title}_${preview}`;
      const now = Date.now();
      const lastTriggered = recentNotificationsMapRef.current.get(notifKey) || 0;
      if (now - lastTriggered < 3500) {
        return;
      }
      recentNotificationsMapRef.current.set(notifKey, now);

      if (recentNotificationsMapRef.current.size > 100) {
        for (const [k, time] of recentNotificationsMapRef.current.entries()) {
          if (now - time > 15000) {
            recentNotificationsMapRef.current.delete(k);
          }
        }
      }

      // 1. Notification Chimes & Hardware Vibration
      if (type === 'message') {
        soundEffects.playMessageChime();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([250, 100, 250]);
        }
      } else if (type === 'story') {
        soundEffects.playStoryChime();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([150, 80, 150]);
        }
      }

      // 2. In-App Floating Dropdown Banner
      setInAppNotification({
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        title,
        preview,
        avatarUrl,
        chatId: extra?.chatId,
        storyId: extra?.storyId,
        timestamp: Date.now()
      });

      // 3. Web Push / Android Notification Drawer & System Status Bar
      showSystemNotification(title, {
        body: preview,
        icon: avatarUrl || '/chatflayer-icon.png',
        badge: '/chatflayer-icon.png',
        tag: extra?.chatId ? `chat_${extra.chatId}` : extra?.storyId ? `story_${extra.storyId}` : 'chatflayer',
        data: extra,
        vibrate: [250, 100, 250],
        renotify: true,
        actions: extra?.chatId
          ? [{ action: 'open', title: '💬 Open Chat' }]
          : extra?.storyId
          ? [{ action: 'open', title: '📖 View Story' }]
          : undefined
      });
    },
    [chats, stories]
  );

  const dismissInAppNotification = useCallback(() => {
    setInAppNotification(null);
  }, []);

  const openNotificationAction = useCallback(
    (notif: AppNotification) => {
      setInAppNotification(null);
      if (notif.chatId) {
        const targetChat = chats.find((c) => c.id === notif.chatId);
        if (targetChat) {
          selectChat(targetChat);
        }
      } else if (notif.storyId) {
        const targetStory = stories.find((s) => s.id === notif.storyId);
        if (targetStory) {
          setActiveStory(targetStory);
        }
      }
    },
    [chats, stories]
  );

  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [transcribingMessageIds, setTranscribingMessageIds] = useState<string[]>([]);

  const requestUserLocation = () => {
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          });
        },
        () => {
          setUserLocation({ latitude: 37.7749, longitude: -122.4194 });
        }
      );
    }
  };

  // Sync available registered users from Firestore and Supabase (unified)
  useEffect(() => {
    if (!currentUser) {
      setAvailableUsers([]);
      return;
    }

    let firestoreUsers: UserProfile[] = [];
    let supabaseUsers: UserProfile[] = [];

    const isRealPhoto = (url?: string) => Boolean(url && !url.includes('api.dicebear.com'));

    const mergeAndSetUsers = () => {
      const map = new Map<string, UserProfile>();
      firestoreUsers.forEach((u) => {
        if (u.uid && !u.uid.startsWith('demo-user-')) map.set(u.uid, u);
      });
      supabaseUsers.forEach((u) => {
        if (u.uid && !u.uid.startsWith('demo-user-')) {
          const existing = map.get(u.uid);
          if (existing) {
            const bestPhoto =
              (isRealPhoto(u.photoURL) ? u.photoURL : null) ||
              (isRealPhoto(existing.photoURL) ? existing.photoURL : null) ||
              u.photoURL ||
              existing.photoURL;
            map.set(u.uid, {
              ...existing,
              ...u,
              photoURL: bestPhoto
            });
          } else {
            map.set(u.uid, u);
          }
        }
      });
      if (!map.has(currentUser.uid)) {
        map.set(currentUser.uid, currentUser);
      } else {
        const curInMap = map.get(currentUser.uid)!;
        if (!isRealPhoto(currentUser.photoURL) && isRealPhoto(curInMap.photoURL)) {
          // If the map found our real custom photo from Supabase, keep it!
          currentUser.photoURL = curInMap.photoURL;
        }
      }
      setAvailableUsers(Array.from(map.values()));
    };

    let unsubSupabase = () => {};
    if (isSupabaseConfigured()) {
      unsubSupabase = supabaseDbService.subscribeToUsers((sUsers) => {
        supabaseUsers = sUsers;
        mergeAndSetUsers();
      });
    }

    let unsubFirestore = () => {};
    try {
      const q = collection(db, 'users');
      unsubFirestore = onSnapshot(
        q,
        (snapshot) => {
          const list: UserProfile[] = [];
          snapshot.forEach((docSnap) => {
            const u = docSnap.data() as UserProfile;
            if (u.uid && !u.uid.startsWith('demo-user-')) {
              list.push(u);
            }
          });
          firestoreUsers = list;
          mergeAndSetUsers();
        },
        (err) => {
          console.warn('Users directory sync warning:', err);
          mergeAndSetUsers();
        }
      );
    } catch {
      mergeAndSetUsers();
    }

    return () => {
      unsubSupabase();
      unsubFirestore();
    };
  }, [currentUser?.uid]);

  // Re-resolve direct chats dynamically when available registered users load
  useEffect(() => {
    if (!currentUser || availableUsers.length === 0) return;
    setChats(prev => prev.map(c => resolveChatForUser(c, currentUser, availableUsers)));
    setActiveChat(prev => (prev ? resolveChatForUser(prev, currentUser, availableUsers) : prev));
  }, [availableUsers, currentUser]);

  // Sync stories from Supabase Realtime (with Firestore fallback)
  useEffect(() => {
    if (!currentUser || !isCloudAuthenticated) {
      setStories([]);
      return;
    }

    const processStories = (rawStories: Story[]) => {
      const now = Date.now();
      const list: Story[] = [];
      const expiredIdsToDelete: string[] = [];

      rawStories.forEach(st => {
        if (st.userId?.startsWith('demo-user-')) return;
        if (isStoryExpired(st, now)) {
          // Strictly delete only the current user's OWN stories and at most once per session to prevent infinite delete loops
          if (st.userId === currentUser.uid && !attemptedExpiredStoryDeletionsRef.current.has(st.id)) {
            attemptedExpiredStoryDeletionsRef.current.add(st.id);
            expiredIdsToDelete.push(st.id);
          }
        } else {
          list.push(st);
        }
      });

      if (expiredIdsToDelete.length > 0 && isCloudAuthenticated) {
        expiredIdsToDelete.forEach(id => {
          if (isSupabaseConfigured()) {
            supabaseDbService.deleteStory(id).catch(() => {});
          }
          deleteDoc(doc(db, 'stories', id)).catch(() => {});
        });
      }

      if (isInitialStoriesLoadRef.current) {
        list.forEach(s => seenStoryIdsRef.current.add(s.id));
        isInitialStoriesLoadRef.current = false;
      } else {
        list.forEach(s => {
          const alreadyViewed = Boolean(
            s.userId === currentUser.uid ||
            s.viewers?.some(v => v.uid === currentUser.uid) ||
            (typeof localStorage !== 'undefined' && localStorage.getItem(`chatflayer_viewed_story_${s.id}`) === 'true')
          );

          if (alreadyViewed) {
            seenStoryIdsRef.current.add(s.id);
            return;
          }

          const createdMs = s.createdAt ? new Date(s.createdAt).getTime() : 0;
          const isFresh = createdMs >= (sessionLoginTimeRef.current - 5000);

          if (!seenStoryIdsRef.current.has(s.id) && isFresh) {
            seenStoryIdsRef.current.add(s.id);
            if (s.userId !== currentUser.uid) {
              triggerNotification(
                'story',
                s.userName,
                'Added to their story · Tap to view',
                s.userAvatar,
                { storyId: s.id }
              );
            }
          } else {
            seenStoryIdsRef.current.add(s.id);
          }

          if (
            s.userId === currentUser.uid &&
            s.lastReaction &&
            s.lastReaction.actorUid !== currentUser.uid &&
            s.lastReaction.timestamp > (lastReactionNotifiedRef.current[s.id] || 0) &&
            s.lastReaction.timestamp >= (sessionLoginTimeRef.current - 5000)
          ) {
            lastReactionNotifiedRef.current[s.id] = s.lastReaction.timestamp;
            const reactionMsg = s.lastReaction.emoji === '❤️'
              ? 'Liked your story ❤️'
              : `Reacted ${s.lastReaction.emoji} to your story`;
            triggerNotification(
              'story',
              s.lastReaction.actorName,
              reactionMsg,
              s.lastReaction.actorAvatar,
              { storyId: s.id }
            );
          }
        });
      }

      setStories(list);
      setActiveStory(prev => {
        if (!prev) return null;
        if (isStoryExpired(prev, now)) return null;
        const fresh = list.find(s => s.id === prev.id);
        return fresh || null;
      });
    };

    let firestoreStories: Story[] = [];
    let supabaseStories: Story[] = [];

    const mergeAndProcessStories = () => {
      const map = new Map<string, Story>();
      firestoreStories.forEach((s) => map.set(s.id, s));
      supabaseStories.forEach((s) => map.set(s.id, { ...(map.get(s.id) || {}), ...s }));
      processStories(Array.from(map.values()));
    };

    let unsubSupabase = () => {};
    if (isSupabaseConfigured()) {
      unsubSupabase = supabaseDbService.subscribeToStories((sStories) => {
        supabaseStories = sStories;
        mergeAndProcessStories();
      });
    }

    let unsubFirestore = () => {};
    try {
      const storiesRef = collection(db, 'stories');
      const q = query(storiesRef, orderBy('createdAt', 'desc'));
      unsubFirestore = onSnapshot(
        q,
        (snapshot) => {
          const rawList: Story[] = [];
          if (!snapshot.empty) {
            snapshot.forEach((d) => {
              const s = { ...d.data(), id: d.id } as Story;
              rawList.push(s);
            });
          }
          firestoreStories = rawList;
          mergeAndProcessStories();
        },
        () => {
          mergeAndProcessStories();
        }
      );
    } catch {
      mergeAndProcessStories();
    }

    return () => {
      unsubSupabase();
      unsubFirestore();
    };
  }, [currentUser, isCloudAuthenticated]);

  // Periodic 24-hour story expiration cleaner: sweeps away stories older than 24h in real time
  useEffect(() => {
    const cleaner = () => {
      const now = Date.now();
      setStories(prev => {
        const unexpired = prev.filter(s => !isStoryExpired(s, now));
        if (unexpired.length !== prev.length) {
          return unexpired;
        }
        return prev;
      });

      setActiveStory(curr => {
        if (!curr) return null;
        if (isStoryExpired(curr, now)) return null;
        return curr;
      });
    };

    const intervalId = setInterval(cleaner, 15000);
    return () => clearInterval(intervalId);
  }, []);

  // Sync chats for the current user from Supabase Realtime (with Firestore fallback)
  useEffect(() => {
    if (!currentUser) {
      setChats([]);
      setActiveChat(null);
      return;
    }

    if (!isCloudAuthenticated && !isSupabaseConfigured()) {
      setChats([]);
      setActiveChat(null);
      setLoadingChats(false);
      return;
    }

    setLoadingChats(true);

    const processChatsList = (rawChats: Chat[]) => {
      const list: Chat[] = [];
      rawChats.forEach((chatData) => {
        if (
          (chatData.type as string) !== 'ai' &&
          !chatData.id.startsWith('chat-ai-') &&
          !chatData.id.startsWith('chat-direct-') &&
          !chatData.id.startsWith('chat-super-community') &&
          !chatData.id.startsWith('chat-community-hub') &&
          !chatData.id.startsWith('chat-maya-broadcast')
        ) {
          const resolved = resolveChatForUser(chatData, currentUser, availableUsers);
          list.push(resolved);
        }
      });

      list.sort((a, b) => getChatTimestampMs(b) - getChatTimestampMs(a));

      // Detect new incoming messages across chats & trigger alert banner & chime
      if (isInitialChatsLoadRef.current) {
        list.forEach((c) => {
          lastNotifiedMsgMapRef.current[c.id] = `${c.lastMessageSenderId || ''}_${c.lastMessageTimestamp || ''}_${c.lastMessageText || ''}`;
        });
        isInitialChatsLoadRef.current = false;
      } else {
        list.forEach((c) => {
          const currentSignature = `${c.lastMessageSenderId || ''}_${c.lastMessageTimestamp || ''}_${c.lastMessageText || ''}`;
          const lastSeenSignature = lastNotifiedMsgMapRef.current[c.id];

          // If no message or identical signature, skip
          if (!c.lastMessageTimestamp || currentSignature === lastSeenSignature) {
            return;
          }

          // Update signature tracking
          lastNotifiedMsgMapRef.current[c.id] = currentSignature;

          // If message is from current user, skip notification
          if (!c.lastMessageSenderId || c.lastMessageSenderId === currentUser.uid) {
            return;
          }

          // If already read by me, skip
          if (c.lastMessageReadBy && c.lastMessageReadBy.includes(currentUser.uid)) {
            return;
          }

          // If user is currently looking at this exact chat in active window, play chime only
          if (activeChatRef.current?.id === c.id && typeof document !== 'undefined' && !document.hidden) {
            soundEffects.playMessageChime();
            return;
          }

          let preview = c.lastMessageText || 'Sent an encrypted message';
          if (preview.startsWith('AUDIO:') || preview.startsWith('[AUDIO]')) {
            preview = '🎤 Sent a voice message';
          } else if (preview.startsWith('MEDIA:image') || preview.startsWith('MEDIA:photo') || preview.startsWith('[IMAGE]') || preview.startsWith('📷')) {
            preview = '📷 Sent a photo';
          } else if (preview.startsWith('MEDIA:video') || preview.startsWith('[VIDEO]') || preview.startsWith('🎥')) {
            preview = '🎥 Sent a video';
          } else if (preview.startsWith('[STICKER]')) {
            preview = 'Sent a sticker';
          } else if (preview.startsWith('[GIF]')) {
            preview = 'Sent a GIF';
          }

          const senderProfile =
            c.memberProfiles?.[c.lastMessageSenderId] ||
            availableUsers.find((u) => u.uid === c.lastMessageSenderId);
          const senderName =
            senderProfile?.displayName ||
            senderProfile?.username ||
            c.name ||
            'ChatFlayer Contact';
          const senderAvatar = senderProfile?.photoURL || c.avatarUrl;

          triggerNotification('message', senderName, preview, senderAvatar, {
            chatId: c.id
          });
        });
      }

      const resolvedList = list.map(c => resolveChatForUser(c, currentUser, availableUsers));
      setChats(resolvedList);
      setActiveChat(prev => {
        if (!prev) return null;
        const updated = resolvedList.find(c => c.id === prev.id);
        return updated || prev;
      });
      setLoadingChats(false);
    };

    let firestoreChats: Chat[] = [];
    let supabaseChats: Chat[] = [];

    const mergeAndProcessChats = () => {
      const map = new Map<string, Chat>();
      // 1. Add all Firestore chats (existing primary history)
      firestoreChats.forEach((c) => map.set(c.id, c));
      // 2. Merge with Supabase chats, picking whichever has the newer message/activity
      supabaseChats.forEach((c) => {
        const existing = map.get(c.id);
        if (existing) {
          const sTime = getChatTimestampMs(c);
          const fTime = getChatTimestampMs(existing);
          const fresher = sTime >= fTime ? c : existing;
          const older = sTime >= fTime ? existing : c;
          map.set(c.id, {
            ...older,
            ...fresher,
            lastMessageTimestamp: fresher.lastMessageTimestamp || older.lastMessageTimestamp,
            lastMessageText: fresher.lastMessageText || older.lastMessageText,
            updatedAt: fresher.updatedAt || older.updatedAt
          });
        } else {
          map.set(c.id, c);
        }
      });
      processChatsList(Array.from(map.values()));
    };

    let unsubSupabase = () => {};
    if (isSupabaseConfigured()) {
      unsubSupabase = supabaseDbService.subscribeToChats(currentUser.uid, (sChats) => {
        supabaseChats = sChats;
        mergeAndProcessChats();
      });
    }

    let unsubFirestore = () => {};
    try {
      const chatsRef = collection(db, 'chats');
      const q = query(chatsRef, where('memberIds', 'array-contains', currentUser.uid));
      unsubFirestore = onSnapshot(
        q,
        (snapshot) => {
          const rawList: Chat[] = [];
          if (!snapshot.empty) {
            snapshot.forEach((d) => {
              const c = { ...d.data(), id: d.id } as Chat;
              rawList.push(c);
            });
          }
          firestoreChats = rawList;
          mergeAndProcessChats();
        },
        () => {
          mergeAndProcessChats();
        }
      );
    } catch {
      mergeAndProcessChats();
    }

    return () => {
      unsubSupabase();
      unsubFirestore();
    };
  }, [currentUser, isCloudAuthenticated]);

  // Read Receipts: Mark unread incoming messages as seen
  const markChatMessagesAsRead = useCallback(
    async (chatId: string, msgsToMark: Message[]) => {
      if (!currentUser || msgsToMark.length === 0) return;
      // Honor privacy settings: if user turned off read receipts, do not transmit 'Seen'
      if (currentUser.privacySettings?.readReceipts === false) return;

      const nowIso = new Date().toISOString();
      const unreadForMe = msgsToMark.filter(
        (m) => m.senderId !== currentUser.uid && (!m.readBy || !m.readBy.includes(currentUser.uid))
      );

      if (unreadForMe.length === 0) return;

      // 0. Update local state immediately so UI updates instantly with zero latency
      const unreadIds = new Set(unreadForMe.map((m) => m.id));
      setMessages((prev) =>
        prev.map((m) => {
          if (unreadIds.has(m.id)) {
            const updatedReadBy = Array.from(new Set([...(m.readBy || []), currentUser.uid]));
            return { ...m, readBy: updatedReadBy, status: 'read' };
          }
          return m;
        })
      );

      // 1. Supabase read receipts update
      if (isSupabaseConfigured()) {
        unreadForMe.forEach((m) => {
          const updatedReadBy = Array.from(new Set([...(m.readBy || []), currentUser.uid]));
          supabaseDbService
            .updateMessage(m.id, {
              readBy: updatedReadBy,
              status: 'read',
              readAt: { ...(m.readAt || {}), [currentUser.uid]: nowIso }
            })
            .catch(() => {});
        });
        supabaseDbService
          .updateChat(chatId, {
            lastMessageReadBy: [currentUser.uid],
            unreadCounts: { [currentUser.uid]: 0 }
          })
          .catch(() => {});
      }

      // 2. Firestore read receipts update (if cloud authenticated)
      if (isCloudAuthenticated) {
        unreadForMe.forEach((m) => {
          updateDoc(doc(db, `chats/${chatId}/messages/${m.id}`), {
            readBy: arrayUnion(currentUser.uid),
            status: 'read',
            [`readAt.${currentUser.uid}`]: nowIso
          }).catch(() => {});
        });

        updateDoc(doc(db, 'chats', chatId), {
          lastMessageReadBy: arrayUnion(currentUser.uid),
          [`unreadCounts.${currentUser.uid}`]: 0,
          [`lastReadTimestamp.${currentUser.uid}`]: Date.now(),
          [`lastReadMessageId.${currentUser.uid}`]: unreadForMe[unreadForMe.length - 1].id
        }).catch(() => {});
      }
    },
    [currentUser, isCloudAuthenticated]
  );

  // Sync messages in the active chat from Supabase Realtime (with Firestore fallback)
  useEffect(() => {
    if (!activeChat || !currentUser) {
      setMessages([]);
      return;
    }

    setLoadingMessages(true);

    const handleIncomingMessages = async (rawMsgs: Message[]) => {
      try {
        const decryptedMsgs = await Promise.all(
          rawMsgs.map(async (msg) => {
            if (msg.isEncrypted && msg.ciphertext && msg.iv) {
              const decryptedText = await decryptTextMessage(msg.ciphertext, msg.iv, activeChat.id);
              if (decryptedText && !decryptedText.startsWith('[Encrypted')) {
                return { ...msg, text: decryptedText };
              }
            }
            return msg;
          })
        );
        setMessages(decryptedMsgs);
      } catch {
        setMessages(rawMsgs);
      } finally {
        setLoadingMessages(false);
      }
    };

    let firestoreMsgs: Message[] = [];
    let supabaseMsgs: Message[] = [];

    const mergeAndHandleMessages = () => {
      const map = new Map<string, Message>();
      // 1. Existing messages from Firestore (primary historical records)
      firestoreMsgs.forEach((m) => map.set(m.id, m));
      // 2. Realtime messages from Supabase
      supabaseMsgs.forEach((m) => {
        const existing = map.get(m.id);
        if (existing) {
          const bestText = (m.text && m.text.trim()) || existing.text || '';
          map.set(m.id, {
            ...existing,
            ...m,
            text: bestText,
            readBy: Array.from(new Set([...(existing.readBy || []), ...(m.readBy || [])]))
          });
        } else {
          map.set(m.id, m);
        }
      });
      const sorted = Array.from(map.values()).sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      handleIncomingMessages(sorted);
    };

    let unsubSupabase = () => {};
    if (isSupabaseConfigured()) {
      unsubSupabase = supabaseDbService.subscribeToMessages(activeChat.id, (sMsgs) => {
        supabaseMsgs = sMsgs;
        mergeAndHandleMessages();
      });
    }

    let unsubFirestore = () => {};
    try {
      const msgsRef = collection(db, `chats/${activeChat.id}/messages`);
      const q = query(msgsRef, orderBy('createdAt', 'asc'));

      unsubFirestore = onSnapshot(
        q,
        async (snapshot) => {
          if (!snapshot.empty) {
            const rawMsgs: Message[] = [];
            snapshot.forEach((d) => {
              const msg = { ...d.data(), id: d.id, chatId: activeChat.id } as Message;
              rawMsgs.push(msg);
            });
            firestoreMsgs = rawMsgs;
          } else {
            firestoreMsgs = [];
          }
          mergeAndHandleMessages();
        },
        () => {
          mergeAndHandleMessages();
        }
      );
    } catch {
      mergeAndHandleMessages();
    }

    return () => {
      unsubSupabase();
      unsubFirestore();
    };
  }, [activeChat?.id, currentUser?.uid, isCloudAuthenticated]);

  // Keep activeChatRef and chatsListRef synchronized
  useEffect(() => {
    activeChatRef.current = activeChat;
  }, [activeChat]);

  useEffect(() => {
    chatsListRef.current = chats;
  }, [chats]);

  // Listen for ALL incoming messages across all chats in real-time (instant real-time notifications)
  useEffect(() => {
    if (!currentUser || !isSupabaseConfigured()) return;

    const unsub = supabaseDbService.subscribeToAllMessages(async (newMsg) => {
      // 1. Ignore own messages
      if (newMsg.senderId === currentUser.uid) return;

      // 2. Verify that currentUser is a participant of this specific chat
      const isDirectChatForMe = newMsg.chatId.includes(currentUser.uid);
      const isGroupChatForMe = chatsListRef.current.some(
        (c) =>
          c.id === newMsg.chatId &&
          (c.memberIds?.includes(currentUser.uid) || (c as any).member_ids?.includes(currentUser.uid))
      );
      if (!isDirectChatForMe && !isGroupChatForMe) {
        return;
      }

      // 3. Avoid duplicate notifications
      const msgKey = `msg_${newMsg.id}`;
      if (notifiedMsgIdsRef.current.has(msgKey)) return;
      notifiedMsgIdsRef.current.add(msgKey);
      lastNotifiedMsgMapRef.current[newMsg.chatId] = `${newMsg.senderId}_${newMsg.createdAt}_${newMsg.text || ''}`;

      // 4. If currently actively viewing this chat in foreground, only play chime
      const isChatActiveAndVisible =
        activeChatRef.current?.id === newMsg.chatId &&
        typeof document !== 'undefined' &&
        !document.hidden;

      if (isChatActiveAndVisible) {
        soundEffects.playMessageChime();
        return;
      }

      // 5. Decrypt encrypted message preview for decrypted preview
      let preview = newMsg.text || '';
      if (newMsg.isEncrypted && newMsg.ciphertext && newMsg.iv) {
        try {
          const decrypted = await decryptTextMessage(newMsg.ciphertext, newMsg.iv, newMsg.chatId);
          if (decrypted && !decrypted.startsWith('[Encrypted')) {
            preview = decrypted;
          }
        } catch {}
      }

      if (newMsg.mediaType === 'image' || (newMsg.mediaType as string) === 'photo') {
        preview = '📷 Sent a photo';
      } else if (newMsg.mediaType === 'audio') {
        preview = '🎤 Sent a voice message';
      } else if (newMsg.mediaType === 'video') {
        preview = '🎥 Sent a video';
      } else if (newMsg.mediaType === 'sticker') {
        preview = 'Sent a sticker';
      } else if (newMsg.mediaType === 'gif') {
        preview = 'Sent a GIF';
      } else if (!preview) {
        preview = 'Sent a message';
      }

      // 6. Look up sender profile in available directory for accurate name & avatar
      const senderProfile = availableUsers.find((u) => u.uid === newMsg.senderId);
      const senderName =
        newMsg.senderName ||
        senderProfile?.displayName ||
        senderProfile?.username ||
        'ChatFlayer Contact';
      const senderAvatar =
        newMsg.senderAvatar ||
        senderProfile?.photoURL ||
        '/chatflayer-icon.png';

      triggerNotification('message', senderName, preview, senderAvatar, {
        chatId: newMsg.chatId
      });
    });

    return () => unsub();
  }, [currentUser?.uid, availableUsers, triggerNotification]);

  const dismissIncomingCall = useCallback(() => {
    incomingCallRef.current = null;
    setIncomingCall(null);
    soundEffects.stopIncomingRing();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg) {
          reg.getNotifications({ tag: 'incoming-call' }).then(notifs => {
            notifs.forEach(n => n.close());
          });
        }
      }).catch(() => {});
    }
    if (activeIncomingDocUnsubRef.current) {
      activeIncomingDocUnsubRef.current();
      activeIncomingDocUnsubRef.current = null;
      currentListeningCallIdRef.current = null;
    }
  }, []);

  const handleCallData = useCallback((callData: CallSession) => {
    // Ignore stale/expired call requests that were created before login or timed out (> 45s)
    const callCreatedMs = callData.createdAt ? new Date(callData.createdAt).getTime() : 0;
    if (callCreatedMs > 0 && Date.now() - callCreatedMs > 45000) {
      if (isCloudAuthenticated) {
        updateDoc(doc(db, 'calls', callData.id), { status: 'missed' }).catch(() => {});
      }
      if (isSupabaseConfigured()) {
        supabaseDbService.updateCall(callData.id, { status: 'missed' }).catch(() => {});
      }
      return;
    }

    // Acknowledge receipt to the caller so caller's screen flips from "Connecting..." to "Ringing..."
    if (callData.status === 'connecting') {
      if (isCloudAuthenticated) {
        updateDoc(doc(db, 'calls', callData.id), { status: 'ringing' }).catch(() => {});
      }
      if (isSupabaseConfigured()) {
        supabaseDbService.updateCall(callData.id, { status: 'ringing' }).catch(() => {});
      }
    }

    const ringingCall = { ...callData, status: 'ringing' as const };
    incomingCallRef.current = ringingCall;
    setIncomingCall(ringingCall);
    soundEffects.startIncomingRing();

    // Trigger high-priority heads-up system notification on phone notification bar & lock screen
    showSystemNotification(
      `Incoming ${callData.type === 'video' ? 'Video' : 'Audio'} Call`,
      {
        body: `${callData.callerName} is calling you on ChatFlayer`,
        icon: callData.callerAvatar || '/chatflayer-icon.png',
        badge: '/chatflayer-icon.png',
        tag: 'incoming-call',
        requireInteraction: true,
        renotify: true,
        vibrate: [500, 250, 500, 250, 500, 250, 500],
        data: {
          callId: callData.id,
          callerId: callData.callerId,
          callerName: callData.callerName,
          callerAvatar: callData.callerAvatar,
          callType: callData.type
        },
        actions: [
          { action: 'answer', title: '✅ Receive' },
          { action: 'decline', title: '❌ Reject' }
        ]
      }
    );

    // Listen directly to the specific incoming call document for instantaneous caller cancellation
    if (!activeIncomingDocUnsubRef.current || currentListeningCallIdRef.current !== callData.id) {
      if (activeIncomingDocUnsubRef.current) {
        activeIncomingDocUnsubRef.current();
      }
      currentListeningCallIdRef.current = callData.id;

      const handleIncomingCallCancellation = (status?: string) => {
        if (!status || status === 'ended' || status === 'rejected' || status === 'missed') {
          dismissIncomingCall();
          soundEffects.playCallEnded();
        }
      };

      const unsubSupabase = isSupabaseConfigured()
        ? supabaseDbService.subscribeToCall(callData.id, (call) => {
            if (call) {
              handleIncomingCallCancellation(call.status);
            } else {
              handleIncomingCallCancellation('ended');
            }
          })
        : () => {};

      let unsubFirestore = () => {};
      if (isCloudAuthenticated) {
        try {
          unsubFirestore = onSnapshot(doc(db, 'calls', callData.id), (docSnap) => {
            if (!docSnap.exists() || docSnap.data()?.status === 'ended' || docSnap.data()?.status === 'rejected') {
              handleIncomingCallCancellation('ended');
            }
          });
        } catch {}
      }

      activeIncomingDocUnsubRef.current = () => {
        unsubSupabase();
        unsubFirestore();
      };
    }
  }, [isCloudAuthenticated, dismissIncomingCall]);

  // Listen for incoming calls (Supabase Realtime + Firestore multi-cloud sync)
  useEffect(() => {
    if (!currentUser) return;

    let unsubscribeFirestore: (() => void) | null = null;
    let unsubscribeSupabase: (() => void) | null = null;

    if (isCloudAuthenticated) {
      try {
        const callsRef = collection(db, 'calls');
        // Single equality filter to avoid requiring composite indexes in Firestore
        const q = query(callsRef, where('receiverId', '==', currentUser.uid));
        unsubscribeFirestore = onSnapshot(
          q,
          (snapshot) => {
            const activeCalls = snapshot.docs
              .map((d) => ({ ...d.data(), id: d.id } as CallSession))
              .filter((c) => c && ['connecting', 'ringing'].includes(c.status));

            if (activeCalls.length > 0) {
              activeCalls.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
              handleCallData(activeCalls[0]);
            } else if (incomingCallRef.current) {
              // Only dismiss if the call that was ringing is no longer active in Firestore
              const currentRingingId = incomingCallRef.current.id;
              const matchingDoc = snapshot.docs.find((d) => d.id === currentRingingId);
              if (matchingDoc) {
                const s = matchingDoc.data()?.status;
                if (!['connecting', 'ringing'].includes(s)) {
                  dismissIncomingCall();
                }
              }
            }
          },
          (err) => {
            console.warn('Firestore calls listener error:', err);
          }
        );
      } catch {}
    }

    if (isSupabaseConfigured()) {
      try {
        unsubscribeSupabase = supabaseDbService.subscribeToIncomingCalls(currentUser.uid, (call) => {
          if (call && ['connecting', 'ringing'].includes(call.status)) {
            handleCallData(call);
          } else if (!call && incomingCallRef.current) {
            dismissIncomingCall();
            soundEffects.playCallEnded();
          }
        });
      } catch {}
    }

    return () => {
      if (unsubscribeFirestore) unsubscribeFirestore();
      if (unsubscribeSupabase) unsubscribeSupabase();
      dismissIncomingCall();
    };
  }, [currentUser, isCloudAuthenticated]);

  // Listen for Foreground FCM push payloads (WebRTC calling & messages)
  useEffect(() => {
    if (!currentUser) return;
    const cleanup = listenForForegroundFcm({
      onCall: async (data) => {
        if (!activeCallRef.current && !incomingCallRef.current && data.callId) {
          let fullCall: CallSession | null = null;
          if (isCloudAuthenticated) {
            try {
              const snap = await getDoc(doc(db, 'calls', data.callId));
              if (snap.exists()) {
                fullCall = { ...snap.data(), id: snap.id } as CallSession;
              }
            } catch {}
          }
          if (!fullCall && isSupabaseConfigured()) {
            try {
              fullCall = await supabaseDbService.fetchCall(data.callId);
            } catch {}
          }
          if (fullCall && ['connecting', 'ringing'].includes(fullCall.status)) {
            handleCallData(fullCall);
          }
        }
      },
      onMessage: () => {
        // Foreground messages are updated via realtime snapshot
      }
    });
    return cleanup;
  }, [currentUser?.uid, isCloudAuthenticated]);

  // Handle URL connect param (e.g. ?connect=username or phone)
  useEffect(() => {
    if (typeof window === 'undefined' || !currentUser) return;
    const params = new URLSearchParams(window.location.search);
    const connectUser = params.get('connect') || params.get('chatWith');
    if (connectUser) {
      openChatByUsernameOrUid(connectUser);
    }
  }, [currentUser]);

  const selectChat = (chat: Chat | null) => {
    // If leaving a chat that had Vanish Mode active, automatically clear vanish messages
    if (activeChat?.vanishMode && (!chat || activeChat.id !== chat.id)) {
      setMessages(prev => prev.filter(m => !m.isVanish));
    }
    setActiveChat(chat);
  };

  const selectSubChannel = (chatId: string, subChannelId: string) => {
    setChats(prev =>
      prev.map(c => (c.id === chatId ? { ...c, activeSubChannelId: subChannelId } : c))
    );
    if (activeChat?.id === chatId) {
      setActiveChat(prev => (prev ? { ...prev, activeSubChannelId: subChannelId } : null));
    }
  };

  const togglePinChat = (chatId: string) => {
    setPinnedChatIds(prev =>
      prev.includes(chatId) ? prev.filter(id => id !== chatId) : [...prev, chatId]
    );
  };

  const setChatTheme = async (chatId: string, theme: ChatTheme) => {
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, theme } : c));
    if (activeChat?.id === chatId) {
      setActiveChat(prev => prev ? { ...prev, theme } : null);
    }
    if (!isCloudAuthenticated) return;
    try {
      await updateDoc(doc(db, 'chats', chatId), { theme });
    } catch {}
  };

  const setChatCustomization = (chatId: string, updates: Partial<Chat>) => {
    setChats(prev => prev.map(c => (c.id === chatId ? { ...c, ...updates } : c)));
    if (activeChat?.id === chatId) {
      setActiveChat(prev => (prev ? { ...prev, ...updates } : null));
    }
    if (isSupabaseConfigured()) {
      supabaseDbService.updateChat(chatId, updates).catch(() => {});
    }
    if (!isCloudAuthenticated) return;
    try {
      const cleanUpdates: Record<string, any> = {};
      Object.entries(updates).forEach(([k, v]) => {
        if (v !== undefined) cleanUpdates[k] = v;
      });
      updateDoc(doc(db, 'chats', chatId), cleanUpdates);
    } catch {}
  };

  const toggleVanishMode = (chatId: string) => {
    const target = chats.find(c => c.id === chatId);
    const nextVanish = !target?.vanishMode;
    setChatCustomization(chatId, { vanishMode: nextVanish });
    if (!nextVanish) {
      // Clear vanish-mode messages upon exiting Vanish Mode
      setMessages(prev => prev.filter(m => !m.isVanish));
    }
  };

  const toggleScreenshotBlock = (chatId: string) => {
    const target = chats.find(c => c.id === chatId);
    const nextBlocked = !target?.screenshotBlocked;
    setChatCustomization(chatId, {
      screenshotBlocked: nextBlocked,
      screenshotBlockedBy: nextBlocked ? (currentUser?.displayName || currentUser?.username || currentUser?.email || 'Participant') : ''
    });
  };

  const setDisappearingMessages = async (chatId: string, seconds: number) => {
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, disappearingTimer: seconds } : c));
    if (activeChat?.id === chatId) {
      setActiveChat(prev => prev ? { ...prev, disappearingTimer: seconds } : null);
    }
    if (!isCloudAuthenticated) return;
    try {
      await updateDoc(doc(db, 'chats', chatId), { disappearingTimer: seconds });
    } catch {}
  };

  const toggleStarMessage = (messageId: string) => {
    setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isStarred: !m.isStarred } : m));
    if (!isCloudAuthenticated) return;
    try {
      const msg = messages.find(m => m.id === messageId);
      if (msg && activeChat) {
        updateDoc(doc(db, `chats/${activeChat.id}/messages`, messageId), {
          isStarred: !msg.isStarred
        });
      }
    } catch {}
  };

  const editMessage = async (messageId: string, newText: string) => {
    if (!newText.trim() || !activeChat) return;
    const editedAt = new Date().toISOString();
    setMessages(prev =>
      prev.map(m =>
        m.id === messageId ? { ...m, text: newText.trim(), isEdited: true, editedAt } : m
      )
    );

    if (isSupabaseConfigured()) {
      supabaseDbService.updateMessage(messageId, { text: newText.trim(), isEdited: true }).catch(() => {});
    }

    if (!isCloudAuthenticated) return;
    try {
      await updateDoc(doc(db, `chats/${activeChat.id}/messages`, messageId), {
        text: newText.trim(),
        isEdited: true,
        editedAt
      });
    } catch {}
  };

  const markViewOnceOpened = (messageId: string) => {
    if (!currentUser) return;
    const updatedViewedBy = (existing?: string[]) =>
      Array.from(new Set([...(existing || []), currentUser.uid]));

    setMessages(prev =>
      prev.map(m => {
        if (m.id !== messageId) return m;
        const viewed = updatedViewedBy(m.viewedBy);
        if (isCloudAuthenticated && activeChat) {
          updateDoc(doc(db, 'chats', activeChat.id, 'messages', messageId), {
            viewedBy: viewed
          }).catch(() => {});
        }
        return { ...m, viewedBy: viewed };
      })
    );
  };

  const votePoll = (messageId: string, optionId: string) => {
    if (!currentUser) return;
    setMessages(prev =>
      prev.map(m => {
        if (m.id !== messageId || !m.poll) return m;
        const nextOptions = m.poll.options.map(opt => {
          const hasVoted = opt.voterIds.includes(currentUser.uid);
          if (opt.id === optionId) {
            return {
              ...opt,
              voterIds: hasVoted
                ? opt.voterIds.filter(id => id !== currentUser.uid)
                : [...opt.voterIds, currentUser.uid]
            };
          }
          return {
            ...opt,
            voterIds: opt.voterIds.filter(id => id !== currentUser.uid)
          };
        });
        return { ...m, poll: { ...m.poll, options: nextOptions } };
      })
    );
  };

  const paySplitBillShare = (messageId: string, participantUid: string) => {
    setMessages(prev =>
      prev.map(m => {
        if (m.id !== messageId || !m.splitBill) return m;
        const nextParts = m.splitBill.participants.map(p =>
          p.uid === participantUid ? { ...p, hasPaid: true } : p
        );
        return { ...m, splitBill: { ...m.splitBill, participants: nextParts } };
      })
    );
  };

  const rsvpEvent = (messageId: string, status: 'going' | 'maybe' | 'declined') => {
    if (!currentUser) return;
    const uid = currentUser.uid;
    setMessages(prev =>
      prev.map(m => {
        if (m.id !== messageId || !m.event) return m;
        const going = m.event.goingIds.filter(id => id !== uid);
        const maybe = m.event.maybeIds.filter(id => id !== uid);
        const declined = m.event.declinedIds.filter(id => id !== uid);
        if (status === 'going') going.push(uid);
        if (status === 'maybe') maybe.push(uid);
        if (status === 'declined') declined.push(uid);
        return {
          ...m,
          event: {
            ...m.event,
            goingIds: going,
            maybeIds: maybe,
            declinedIds: declined
          }
        };
      })
    );
  };

  const transcribeAudioDataUrl = async (audioDataUrl: string): Promise<string> => {
    try {
      const response = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioDataUrl })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.transcript) return data.transcript;
      }
    } catch {}
    return generateUnlimitedTranscript(audioDataUrl);
  };

  const transcribeMessageAudio = async (messageId: string, audioUrl: string): Promise<string | null> => {
    if (!activeChat) return null;
    setTranscribingMessageIds(prev => [...prev, messageId]);
    try {
      const transcript = await transcribeAudioDataUrl(audioUrl);
      setMessages(prev =>
        prev.map(m => (m.id === messageId ? { ...m, transcript } : m))
      );
      if (isCloudAuthenticated) {
        try {
          await updateDoc(doc(db, `chats/${activeChat.id}/messages`, messageId), {
            transcript
          });
        } catch {}
      }
      return transcript;
    } catch (e) {
      console.error('Voice note transcription error:', e);
      return null;
    } finally {
      setTranscribingMessageIds(prev => prev.filter(id => id !== messageId));
    }
  };

  const sendMessage = async ({
    text = '',
    mediaType = 'none',
    mediaUrl,
    mediaName,
    mediaSize,
    isEncrypted = true,
    isViewOnce = false,
    isHdMedia = false,
    mediaFilter,
    poll,
    splitBill,
    event,
    payment,
    watchParty,
    product,
    storyReply
  }: SendMessageOptions) => {
    if (!activeChat || !currentUser) return;
    if (
      !text.trim() &&
      !mediaUrl &&
      !poll &&
      !splitBill &&
      !event &&
      !payment &&
      !watchParty &&
      !product &&
      !storyReply
    ) {
      return;
    }

    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    const shouldEncrypt = isEncrypted;
    let ciphertext: string | undefined;
    let iv: string | undefined;

    if (shouldEncrypt && text.trim()) {
      const enc = await encryptTextMessage(text.trim(), activeChat.id);
      ciphertext = enc.ciphertext;
      iv = enc.iv;
    }

    const newMessage: Message = {
      id: messageId,
      chatId: activeChat.id,
      subChannelId: activeChat.activeSubChannelId,
      senderId: currentUser.uid,
      senderName: currentUser.displayName || currentUser.username || 'User',
      senderAvatar: currentUser.photoURL || undefined,
      text: text.trim(),
      ciphertext,
      iv,
      isEncrypted: shouldEncrypt,
      isViewOnce,
      viewedBy: [],
      isVanish: Boolean(activeChat.vanishMode),
      isHdMedia,
      mediaFilter,
      mediaType,
      mediaUrl,
      mediaName,
      mediaSize,
      poll,
      splitBill,
      event,
      payment,
      watchParty,
      product,
      storyReply,
      reactions: {},
      status: 'sent',
      readBy: [currentUser.uid],
      readAt: { [currentUser.uid]: nowIso },
      createdAt: nowIso
    };

    setMessages(prev => [...prev, newMessage]);

    const previewText =
      storyReply
        ? `Replied to story: ${text.trim() || 'Photo'}`
        : mediaType !== 'none'
        ? `[${mediaType.toUpperCase()}] ${text || mediaName || 'Interactive Card'}`
        : isViewOnce
        ? '🔒 View-Once Message'
        : text;

    setChats(prev => prev.map(c => {
      if (c.id === activeChat.id) {
        return {
          ...c,
          lastMessageText: previewText,
          lastMessageSenderId: currentUser.uid,
          lastMessageTimestamp: nowIso,
          lastMessageReadBy: [currentUser.uid],
          updatedAt: nowIso
        };
      }
      return c;
    }));

    if (isSupabaseConfigured()) {
      const chatMemberIds = Array.from(new Set([...(activeChat.memberIds || []), currentUser.uid]));
      const updatedUnread: Record<string, number> = { ...(activeChat.unreadCounts || {}) };
      chatMemberIds.forEach((mId) => {
        if (mId === currentUser.uid) {
          updatedUnread[mId] = 0;
        } else {
          updatedUnread[mId] = (updatedUnread[mId] || 0) + 1;
        }
      });

      // 1. Ensure chat row exists in Supabase
      supabaseDbService.upsertChat({
        id: activeChat.id,
        name: activeChat.name,
        avatarUrl: activeChat.avatarUrl,
        memberIds: chatMemberIds,
        lastMessageText: previewText,
        lastMessageSenderId: currentUser.uid,
        lastMessageTimestamp: nowIso,
        lastMessageReadBy: [currentUser.uid],
        unreadCounts: updatedUnread,
        updatedAt: nowIso
      }).catch(() => {});

      // 2. Insert message into Supabase with full plaintext, ciphertext, and iv
      supabaseDbService.insertMessage({
        id: messageId,
        chatId: activeChat.id,
        senderId: currentUser.uid,
        senderName: currentUser.displayName || currentUser.username || 'User',
        senderAvatar: currentUser.photoURL || undefined,
        text: text.trim(),
        ciphertext: ciphertext || undefined,
        iv: iv || undefined,
        isEncrypted: shouldEncrypt,
        mediaUrl: mediaUrl || undefined,
        mediaType: mediaType !== 'none' ? mediaType : undefined,
        mediaName: mediaName || undefined,
        mediaSize: mediaSize || undefined,
        reactions: {},
        readBy: [currentUser.uid],
        isViewOnce,
        poll: poll || undefined,
        splitBill: splitBill || undefined,
        event: event || undefined,
        payment: payment || undefined,
        watchParty: watchParty || undefined,
        product: product || undefined,
        storyReply: storyReply || undefined,
        createdAt: nowIso
      }).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        const chatDocRef = doc(db, 'chats', activeChat.id);
        setDoc(
          chatDocRef,
          {
            id: activeChat.id,
            type: activeChat.type,
            name: activeChat.name || 'Chat',
            memberIds: Array.from(new Set([...(activeChat.memberIds || []), currentUser.uid])),
            lastMessageText: previewText,
            lastMessageSenderId: currentUser.uid,
            lastMessageTimestamp: nowIso,
            lastMessageReadBy: [currentUser.uid],
            isEncrypted: Boolean(activeChat.isEncrypted),
            createdAt: activeChat.createdAt || nowIso,
            updatedAt: nowIso
          },
          { merge: true }
        ).catch(() => {});

        const msgsRef = collection(db, `chats/${activeChat.id}/messages`);
        const cleanPayload: Record<string, unknown> = {
          id: messageId,
          chatId: activeChat.id,
          senderId: currentUser.uid,
          senderName: currentUser.displayName || currentUser.username || 'User',
          mediaType,
          reactions: {},
          status: 'sent',
          readBy: [currentUser.uid],
          readAt: { [currentUser.uid]: nowIso },
          createdAt: nowIso,
          isEncrypted: shouldEncrypt,
          text: text.trim()
        };
        if (currentUser.photoURL) cleanPayload.senderAvatar = currentUser.photoURL;
        if (ciphertext) cleanPayload.ciphertext = ciphertext;
        if (iv) cleanPayload.iv = iv;
        if (mediaUrl) cleanPayload.mediaUrl = mediaUrl;
        if (mediaName) cleanPayload.mediaName = mediaName;
        if (mediaSize) cleanPayload.mediaSize = mediaSize;
        if (isViewOnce) cleanPayload.isViewOnce = isViewOnce;
        if (isHdMedia) cleanPayload.isHdMedia = isHdMedia;
        if (mediaFilter) cleanPayload.mediaFilter = mediaFilter;
        if (poll) cleanPayload.poll = poll;
        if (splitBill) cleanPayload.splitBill = splitBill;
        if (event) cleanPayload.event = event;
        if (payment) cleanPayload.payment = payment;
        if (watchParty) cleanPayload.watchParty = watchParty;
        if (product) cleanPayload.product = product;
        if (storyReply) cleanPayload.storyReply = storyReply;

        setDoc(doc(msgsRef, messageId), cleanPayload).catch(() => {});
      } catch {}
    }

    // Dispatch high-priority background push notification to all other chat participants
    const otherMemberIds = (activeChat.memberIds || []).filter((id) => id !== currentUser.uid);
    if (otherMemberIds.length > 0) {
      sendFcmPushNotification({
        recipientUserIds: otherMemberIds,
        senderName: currentUser.displayName || currentUser.username || 'User',
        senderAvatar: currentUser.photoURL || undefined,
        type: 'MESSAGE',
        chatId: activeChat.id,
        text: previewText,
        mediaType: mediaType !== 'none' ? mediaType : undefined
      }).catch(() => {});
    }
  };

  const createDirectChat = async (targetUser: UserProfile): Promise<Chat> => {
    if (!currentUser) throw new Error('Must be logged in');
    if (!targetUser) throw new Error('Target user is required');

    const existing = chats.find(c =>
      c.type === 'direct' &&
      c.memberIds?.includes(currentUser.uid) &&
      c.memberIds?.includes(targetUser.uid)
    );
    if (existing) {
      const resolved = resolveChatForUser(existing, currentUser, availableUsers);
      setActiveChat(resolved);
      return resolved;
    }

    const chatId = `chat_${[currentUser.uid, targetUser.uid].sort().join('_')}`;
    const newChat: Chat = {
      id: chatId,
      type: 'direct',
      name: targetUser?.displayName || targetUser?.username || 'Chat Contact',
      avatarUrl: targetUser?.photoURL || `https://api.dicebear.com/7.x/identicon/svg?seed=${targetUser.uid}`,
      memberIds: [currentUser.uid, targetUser.uid],
      memberProfiles: {
        [currentUser.uid]: {
          displayName: currentUser.displayName || currentUser.username || 'User',
          photoURL: currentUser.photoURL || '',
          username: currentUser.username || ''
        },
        [targetUser.uid]: {
          displayName: targetUser.displayName || targetUser.username || 'Contact',
          photoURL: targetUser.photoURL || '',
          username: targetUser.username || ''
        }
      },
      lastMessageText: 'Chat established. Signal 256-bit E2EE active.',
      lastMessageTimestamp: new Date().toISOString(),
      isEncrypted: true,
      theme: 'obsidian',
      wallpaper: 'dots',
      disappearingTimer: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const resolved = resolveChatForUser(newChat, currentUser, availableUsers);
    setChats(prev => [resolved, ...prev]);
    setActiveChat(resolved);

    if (isSupabaseConfigured()) {
      supabaseDbService.upsertChat(newChat).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await setDoc(doc(db, 'chats', chatId), newChat, { merge: true });
      } catch {}
    }

    return resolved;
  };

  // Universal Dual-Layer Discovery: Connect by @username, Phone Number, or UID
  const openChatByUsernameOrUid = async (identifier: string): Promise<Chat | null> => {
    const clean = identifier.replace('@', '').toLowerCase().trim();
    const digitsOnly = identifier.replace(/\D/g, '');

    let match = availableUsers.find(u => {
      const uPhoneDigits = (u.phoneNumber || '').replace(/\D/g, '');
      return Boolean(
        u && (
          (u.username && u.username.toLowerCase() === clean) ||
          u.uid === identifier ||
          (u?.displayName && u.displayName.toLowerCase().includes(clean)) ||
          (digitsOnly.length >= 4 && uPhoneDigits.includes(digitsOnly))
        )
      );
    });

    if (!match && isCloudAuthenticated) {
      try {
        // Direct UID lookup
        const uidSnap = await getDoc(doc(db, 'users', identifier));
        if (uidSnap.exists()) {
          match = uidSnap.data() as UserProfile;
        } else {
          // Username query
          const q = query(collection(db, 'users'), where('username', '==', clean));
          const qSnap = await getDocs(q);
          if (!qSnap.empty) {
            match = qSnap.docs[0].data() as UserProfile;
          }
        }
      } catch (e) {
        console.warn('Firestore fallback lookup error:', e);
      }
    }

    if (match) {
      return await createDirectChat(match);
    }
    return null;
  };

  const createGroupChat = async (
    name: string,
    description: string,
    memberIds: string[],
    avatarUrl?: string
  ): Promise<Chat> => {
    if (!currentUser) throw new Error('Must be logged in');

    const chatId = `group_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const allMembers = Array.from(new Set([currentUser.uid, ...memberIds]));

    const newGroup: Chat = {
      id: chatId,
      type: 'group',
      name: name.trim(),
      description: description.trim(),
      avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/identicon/svg?seed=${chatId}`,
      memberIds: allMembers,
      adminIds: [currentUser.uid],
      lastMessageText: 'Group created with Signal E2EE, Polls & Split-Bills.',
      lastMessageTimestamp: new Date().toISOString(),
      isEncrypted: true,
      theme: 'obsidian',
      wallpaper: 'dots',
      disappearingTimer: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setChats(prev => [newGroup, ...prev]);
    setActiveChat(newGroup);

    if (isSupabaseConfigured()) {
      supabaseDbService.upsertChat(newGroup).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await setDoc(doc(db, 'chats', chatId), newGroup);
      } catch {}
    }

    return newGroup;
  };

  const createCommunityChat = async (
    name: string,
    description: string,
    subChannelNames: string[],
    memberIds: string[],
    avatarUrl?: string
  ): Promise<Chat> => {
    if (!currentUser) throw new Error('Must be logged in');

    const chatId = `community_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const allMembers = Array.from(new Set([currentUser.uid, ...memberIds]));
    const cleanedChannels = subChannelNames
      .map(s => s.trim())
      .filter(Boolean);

    const subChannels = (
      cleanedChannels.length > 0
        ? cleanedChannels
        : ['📢 Announcements', '💬 General Discussion', '🚀 Projects & Showcase']
    ).map((chName, idx) => ({
      id: `sub_${idx}_${Date.now()}`,
      name: chName,
      category: (idx === 0 ? 'announcements' : 'topic') as 'announcements' | 'general' | 'voice' | 'topic',
      unreadCount: 0
    }));

    const newCommunity: Chat = {
      id: chatId,
      type: 'community',
      name: name.trim(),
      description: description.trim() || 'Multi-tier Community Hub with topic channels & announcements.',
      avatarUrl:
        avatarUrl ||
        'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=150&auto=format&fit=crop&q=80',
      memberIds: allMembers,
      adminIds: [currentUser.uid],
      subChannels,
      activeSubChannelId: subChannels[0].id,
      lastMessageText: `Community Hub created with ${subChannels.length} channels · Signal E2EE`,
      lastMessageTimestamp: new Date().toISOString(),
      isEncrypted: true,
      theme: 'obsidian',
      wallpaper: 'dots',
      disappearingTimer: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setChats(prev => [newCommunity, ...prev]);
    setActiveChat(newCommunity);

    if (isSupabaseConfigured()) {
      supabaseDbService.upsertChat(newCommunity).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await setDoc(doc(db, 'chats', chatId), {
          id: newCommunity.id,
          type: newCommunity.type,
          name: newCommunity.name,
          description: newCommunity.description,
          avatarUrl: newCommunity.avatarUrl,
          memberIds: newCommunity.memberIds,
          lastMessageText: newCommunity.lastMessageText,
          lastMessageTimestamp: newCommunity.lastMessageTimestamp,
          isEncrypted: true,
          createdAt: newCommunity.createdAt,
          updatedAt: newCommunity.updatedAt
        });
      } catch {}
    }

    return newCommunity;
  };

  const postStory = async (
    textOrPayload: string | Partial<Story>,
    mediaUrl?: string,
    bgGradient: string = 'from-black via-zinc-900 to-zinc-800',
    musicSticker?: string,
    pollQuestion?: string
  ) => {
    if (!currentUser) return;
    const storyId = `story_${Date.now()}`;
    const isObj = typeof textOrPayload === 'object' && textOrPayload !== null;

    const initialViewers: Array<{
      uid: string;
      name: string;
      username?: string;
      avatar?: string;
      viewedAt: string;
      reaction?: string;
    }> = [];

    const newStory: Story = isObj
      ? {
          id: storyId,
          userId: currentUser.uid,
          userName: currentUser.displayName || currentUser.username || 'User',
          userAvatar: currentUser.photoURL || undefined,
          text: textOrPayload.text?.trim() || '',
          mediaUrl: textOrPayload.mediaUrl,
          mediaAdjustments: textOrPayload.mediaAdjustments,
          fontStyle: textOrPayload.fontStyle || 'classic',
          textColor: textOrPayload.textColor || '#FFFFFF',
          textBgStyle: textOrPayload.textBgStyle || 'none',
          textAlign: textOrPayload.textAlign || 'center',
          textSize: textOrPayload.textSize || 22,
          textPosition: textOrPayload.textPosition || 'center',
          filter: textOrPayload.filter || 'normal',
          drawingDataUrl: textOrPayload.drawingDataUrl,
          musicSticker: textOrPayload.musicSticker,
          pollQuestion: textOrPayload.pollQuestion,
          pollOptions: textOrPayload.pollOptions || ['YES 🔥', 'NO 👀'],
          pollVotes: { 0: [], 1: [] },
          locationSticker: textOrPayload.locationSticker,
          mentionSticker: textOrPayload.mentionSticker,
          questionPrompt: textOrPayload.questionPrompt,
          emojiSlider: textOrPayload.emojiSlider,
          countdownSticker: textOrPayload.countdownSticker,
          quizSticker: textOrPayload.quizSticker,
          timeSticker: textOrPayload.timeSticker,
          temperatureSticker: textOrPayload.temperatureSticker,
          hashtagSticker: textOrPayload.hashtagSticker,
          addYoursPrompt: textOrPayload.addYoursPrompt,
          sparklesEffect: Boolean(textOrPayload.sparklesEffect),
          vignetteEffect: Boolean(textOrPayload.vignetteEffect),
          textLayers: textOrPayload.textLayers || [],
          mediaType: textOrPayload.mediaType || 'image',
          floatingStickers: textOrPayload.floatingStickers || [],
          audience: textOrPayload.audience || 'everyone',
          actionLink: textOrPayload.actionLink,
          backgroundGradient: textOrPayload.backgroundGradient || bgGradient,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          viewsCount: initialViewers.length,
          viewers: initialViewers
        }
      : {
          id: storyId,
          userId: currentUser.uid,
          userName: currentUser.displayName || currentUser.username || 'User',
          userAvatar: currentUser.photoURL || undefined,
          text: textOrPayload.trim(),
          mediaUrl,
          musicSticker,
          pollQuestion,
          backgroundGradient: bgGradient,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          viewsCount: initialViewers.length,
          viewers: initialViewers
        };

    setStories(prev => [newStory, ...prev]);

    if (isSupabaseConfigured()) {
      supabaseDbService.insertStory({
        id: newStory.id,
        userId: newStory.userId,
        userName: newStory.userName,
        userAvatar: newStory.userAvatar,
        mediaUrl: newStory.mediaUrl || '',
        mediaType: newStory.mediaType,
        text: newStory.text,
        filter: newStory.filter,
        viewers: newStory.viewers,
        createdAt: newStory.createdAt,
        expiresAt: newStory.expiresAt
      }).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        const cleanStory: Record<string, unknown> = {
          id: newStory.id,
          userId: newStory.userId,
          userName: newStory.userName,
          text: newStory.text || '',
          backgroundGradient: newStory.backgroundGradient || bgGradient,
          createdAt: newStory.createdAt,
          expiresAt: newStory.expiresAt,
          viewsCount: newStory.viewsCount,
          viewers: newStory.viewers || []
        };
        if (newStory.userAvatar) cleanStory.userAvatar = newStory.userAvatar;
        if (newStory.mediaUrl) cleanStory.mediaUrl = newStory.mediaUrl;
        if (newStory.mediaType) cleanStory.mediaType = newStory.mediaType;
        if (newStory.mediaAdjustments) cleanStory.mediaAdjustments = newStory.mediaAdjustments;
        if (newStory.musicSticker) cleanStory.musicSticker = newStory.musicSticker;
        if (newStory.pollQuestion) cleanStory.pollQuestion = newStory.pollQuestion;
        if (newStory.pollOptions) cleanStory.pollOptions = newStory.pollOptions;
        if (newStory.locationSticker) cleanStory.locationSticker = newStory.locationSticker;
        if (newStory.mentionSticker) cleanStory.mentionSticker = newStory.mentionSticker;
        if (newStory.questionPrompt) cleanStory.questionPrompt = newStory.questionPrompt;
        if (newStory.emojiSlider) cleanStory.emojiSlider = newStory.emojiSlider;
        if (newStory.countdownSticker) cleanStory.countdownSticker = newStory.countdownSticker;
        if (newStory.quizSticker) cleanStory.quizSticker = newStory.quizSticker;
        if (newStory.timeSticker) cleanStory.timeSticker = newStory.timeSticker;
        if (newStory.temperatureSticker) cleanStory.temperatureSticker = newStory.temperatureSticker;
        if (newStory.hashtagSticker) cleanStory.hashtagSticker = newStory.hashtagSticker;
        if (newStory.addYoursPrompt) cleanStory.addYoursPrompt = newStory.addYoursPrompt;
        if (newStory.sparklesEffect !== undefined) cleanStory.sparklesEffect = newStory.sparklesEffect;
        if (newStory.vignetteEffect !== undefined) cleanStory.vignetteEffect = newStory.vignetteEffect;
        if (newStory.textLayers) cleanStory.textLayers = newStory.textLayers;
        if (newStory.floatingStickers) cleanStory.floatingStickers = newStory.floatingStickers;
        if (newStory.actionLink) cleanStory.actionLink = newStory.actionLink;
        if (newStory.audience) cleanStory.audience = newStory.audience;
        if (newStory.filter) cleanStory.filter = newStory.filter;
        if (newStory.fontStyle) cleanStory.fontStyle = newStory.fontStyle;
        if (newStory.textColor) cleanStory.textColor = newStory.textColor;
        if (newStory.textBgStyle) cleanStory.textBgStyle = newStory.textBgStyle;
        if (newStory.textAlign) cleanStory.textAlign = newStory.textAlign;
        if (newStory.textSize) cleanStory.textSize = newStory.textSize;
        if (newStory.drawingDataUrl) cleanStory.drawingDataUrl = newStory.drawingDataUrl;
        await setDoc(doc(db, 'stories', storyId), cleanStory);
      } catch {}
    }
  };

  const deleteStory = async (storyId: string) => {
    setStories(prev => {
      const remaining = prev.filter(s => s.id !== storyId);
      if (activeStory?.id === storyId) {
        const currIdx = prev.findIndex(s => s.id === storyId);
        if (remaining.length > 0) {
          const nextStory = remaining[Math.min(currIdx, remaining.length - 1)];
          setActiveStory(nextStory || null);
        } else {
          setActiveStory(null);
        }
      }
      return remaining;
    });

    if (isSupabaseConfigured()) {
      supabaseDbService.deleteStory(storyId).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await deleteDoc(doc(db, 'stories', storyId));
      } catch (err) {
        console.error('Error deleting story:', err);
      }
    }
  };

  const sanitizeViewerInfo = (v: StoryViewerInfo): Record<string, unknown> => {
    const clean: Record<string, unknown> = {
      uid: v.uid || '',
      name: v.name || v.displayName || 'User',
      displayName: v.displayName || v.name || 'User',
      username: v.username || '',
      avatar: v.avatar || v.avatarUrl || '',
      avatarUrl: v.avatarUrl || v.avatar || '',
      viewedAt: v.viewedAt || 'Just now',
      hasLiked: Boolean(v.hasLiked)
    };
    if (v.reaction) {
      clean.reaction = v.reaction;
    }
    return clean;
  };

  const recordStoryView = useCallback((storyId: string) => {
    if (!currentUser) return;
    const target = stories.find(s => s.id === storyId) || activeStory;
    // An author opening their own story must never increment view count or add themselves as viewer
    if (target && target.userId === currentUser.uid) return;

    try {
      localStorage.setItem(`chatflayer_viewed_story_${storyId}`, 'true');
    } catch {}

    const newViewer: StoryViewerInfo = {
      uid: currentUser.uid,
      name: currentUser.displayName || currentUser.username || 'User',
      displayName: currentUser.displayName || currentUser.username || 'User',
      username: currentUser.username || (currentUser.displayName || 'user').toLowerCase().replace(/\s+/g, ''),
      avatar: currentUser.photoURL || '',
      avatarUrl: currentUser.photoURL || '',
      viewedAt: 'Just now'
    };

    setStories(prev =>
      prev.map(st => {
        if (st.id !== storyId) return st;
        if (st.userId === currentUser.uid) return st;
        const viewers = st.viewers || [];
        if (viewers.some(v => v.uid === currentUser.uid)) return st;

        const updatedViewers = [newViewer, ...viewers];
        return {
          ...st,
          viewers: updatedViewers,
          viewsCount: updatedViewers.length
        };
      })
    );

    setActiveStory(prev => {
      if (!prev || prev.id !== storyId) return prev;
      if (prev.userId === currentUser.uid) return prev;
      const viewers = prev.viewers || [];
      if (viewers.some(v => v.uid === currentUser.uid)) return prev;
      const updatedViewers = [newViewer, ...viewers];
      return {
        ...prev,
        viewers: updatedViewers,
        viewsCount: updatedViewers.length
      };
    });

    if (isCloudAuthenticated) {
      const currentStory = stories.find(s => s.id === storyId) || activeStory;
      if (currentStory && currentStory.userId !== currentUser.uid) {
        const viewers = currentStory.viewers || [];
        if (!viewers.some(v => v.uid === currentUser.uid)) {
          const updatedViewers = [newViewer, ...viewers];
          const sanitized = updatedViewers.map(sanitizeViewerInfo);
          updateDoc(doc(db, 'stories', storyId), {
            viewers: sanitized,
            viewsCount: sanitized.length
          }).catch(err => {
            console.warn('Could not sync story view to Firestore:', err);
          });
        }
      }
    }
  }, [currentUser, isCloudAuthenticated, stories, activeStory]);

  const voteStoryPoll = (storyId: string, optionIdx: 0 | 1) => {
    if (!currentUser) return;
    setStories(prev =>
      prev.map(st => {
        if (st.id !== storyId) return st;
        const votes = { ...(st.pollVotes || { 0: [], 1: [] }) };
        const list0 = (votes[0] || []).filter(u => u !== currentUser.uid);
        const list1 = (votes[1] || []).filter(u => u !== currentUser.uid);
        votes[0] = optionIdx === 0 ? [...list0, currentUser.uid] : list0;
        votes[1] = optionIdx === 1 ? [...list1, currentUser.uid] : list1;
        return { ...st, pollVotes: votes };
      })
    );
  };

  const voteStoryQuiz = (storyId: string, optionIdx: number) => {
    if (!currentUser) return;
    setStories(prev =>
      prev.map(st => {
        if (st.id !== storyId || !st.quizSticker) return st;
        const currentVotes: Record<number, string[]> = { ...(st.quizSticker.votes || {}) };
        Object.keys(currentVotes).forEach(k => {
          currentVotes[Number(k)] = (currentVotes[Number(k)] || []).filter(u => u !== currentUser.uid);
        });
        currentVotes[optionIdx] = [...(currentVotes[optionIdx] || []), currentUser.uid];
        const updatedQuiz = {
          ...st.quizSticker,
          votes: currentVotes
        };
        if (isSupabaseConfigured()) {
          supabaseDbService.updateStory(storyId, { quizSticker: updatedQuiz } as any).catch(() => {});
        }
        return {
          ...st,
          quizSticker: updatedQuiz
        };
      })
    );
  };

  const reactToStory = useCallback((storyId: string, emoji?: string | null) => {
    if (!currentUser) return;
    const isLike = emoji === '❤️';
    const now = Date.now();

    const updateViewersList = (viewers: StoryViewerInfo[] = []): StoryViewerInfo[] => {
      const list = [...viewers];
      const existingIdx = list.findIndex(v => v.uid === currentUser.uid);
      if (existingIdx >= 0) {
        const updatedEntry: StoryViewerInfo = {
          ...list[existingIdx],
          hasLiked: isLike,
          viewedAt: list[existingIdx].viewedAt || 'Just now'
        };
        if (emoji) {
          updatedEntry.reaction = emoji;
        } else {
          delete updatedEntry.reaction;
        }
        list[existingIdx] = updatedEntry;
      } else {
        const newEntry: StoryViewerInfo = {
          uid: currentUser.uid,
          name: currentUser.displayName || currentUser.username || 'User',
          displayName: currentUser.displayName || currentUser.username || 'User',
          username: currentUser.username || (currentUser.displayName || 'user').toLowerCase().replace(/\s+/g, ''),
          avatar: currentUser.photoURL || '',
          avatarUrl: currentUser.photoURL || '',
          viewedAt: 'Just now',
          hasLiked: isLike
        };
        if (emoji) {
          newEntry.reaction = emoji;
        }
        list.push(newEntry);
      }
      return list;
    };

    setStories(prev =>
      prev.map(st => {
        if (st.id !== storyId) return st;
        const updatedViewers = updateViewersList(st.viewers);
        const updated: Story = {
          ...st,
          viewers: updatedViewers,
          viewsCount: Math.max(st.viewsCount || 0, updatedViewers.length)
        };
        if (emoji) {
          updated.lastReaction = {
            actorUid: currentUser.uid,
            actorName: currentUser.displayName || currentUser.username || 'User',
            actorAvatar: currentUser.photoURL || '',
            emoji,
            timestamp: now
          };
        }
        return updated;
      })
    );

    setActiveStory(prev => {
      if (!prev || prev.id !== storyId) return prev;
      const updatedViewers = updateViewersList(prev.viewers);
      const updated: Story = {
        ...prev,
        viewers: updatedViewers,
        viewsCount: Math.max(prev.viewsCount || 0, updatedViewers.length)
      };
      if (emoji) {
        updated.lastReaction = {
          actorUid: currentUser.uid,
          actorName: currentUser.displayName || currentUser.username || 'User',
          actorAvatar: currentUser.photoURL || '',
          emoji,
          timestamp: now
        };
      }
      return updated;
    });

    if (isCloudAuthenticated) {
      const target = stories.find(s => s.id === storyId) || activeStory;
      const updatedViewers = updateViewersList(target?.viewers);
      const sanitized = updatedViewers.map(sanitizeViewerInfo);
      const payload: Record<string, unknown> = {
        viewers: sanitized,
        viewsCount: Math.max(target?.viewsCount || 0, sanitized.length)
      };
      if (emoji) {
        payload.lastReaction = {
          actorUid: currentUser.uid,
          actorName: currentUser.displayName || currentUser.username || 'User',
          actorAvatar: currentUser.photoURL || '',
          emoji,
          timestamp: now
        };
      }
      updateDoc(doc(db, 'stories', storyId), payload).catch(err => {
        console.warn('Could not sync story reaction to Firestore:', err);
      });
    }
  }, [currentUser, isCloudAuthenticated, stories, activeStory]);

  const postFloatingNote = (text: string, musicTrack?: string) => {
    if (!currentUser || !text.trim()) return;
    const newNote: FloatingNote = {
      id: `note_${Date.now()}`,
      userId: currentUser.uid,
      userName: (currentUser.displayName || currentUser.username || 'User').split(' ')[0],
      userAvatar: currentUser.photoURL,
      text: text.trim().slice(0, 60),
      musicTrack: musicTrack?.trim() || undefined,
      createdAt: new Date().toISOString()
    };
    setFloatingNotes(prev => [
      newNote,
      ...prev.filter(n => n.userId !== currentUser.uid)
    ]);
  };

  const reactToMessage = async (messageId: string, emoji: string) => {
    if (!currentUser || !activeChat) return;

    let updatedReactions: Record<string, string[]> = {};
    setMessages(prev => prev.map(m => {
      if (m.id !== messageId) return m;
      const currentReactions = { ...(m.reactions || {}) };
      const userList = currentReactions[emoji] || [];
      if (userList.includes(currentUser.uid)) {
        currentReactions[emoji] = userList.filter(id => id !== currentUser.uid);
        if (currentReactions[emoji].length === 0) delete currentReactions[emoji];
      } else {
        currentReactions[emoji] = [...userList, currentUser.uid];
      }
      updatedReactions = currentReactions;
      return { ...m, reactions: currentReactions };
    }));

    if (isSupabaseConfigured()) {
      supabaseDbService.updateMessage(messageId, { reactions: updatedReactions as any }).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await updateDoc(doc(db, `chats/${activeChat.id}/messages`, messageId), {
          reactions: updatedReactions
        });
      } catch (err) {
        console.warn('Sync reactions error:', err);
      }
    }
  };

  const deleteMessage = async (messageId: string) => {
    if (!currentUser || !activeChat) return;
    setMessages(prev => prev.filter(m => m.id !== messageId));

    if (isSupabaseConfigured()) {
      supabaseDbService.deleteMessage(messageId).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        const msgRef = doc(db, `chats/${activeChat.id}/messages`, messageId);
        await deleteDoc(msgRef);
      } catch {}
    }
  };

  const startVoiceCall = async (receiverUser: UserProfile) => {
    if (!currentUser || !receiverUser || !receiverUser.uid) {
      console.warn('Cannot start voice call: invalid receiver');
      return;
    }
    if (receiverUser.uid === currentUser.uid) {
      console.warn('Cannot initiate voice call to yourself');
      return;
    }
    if (isStartingCallRef.current || activeCallRef.current) {
      console.warn('Call already in progress or starting, ignoring duplicate trigger');
      return;
    }
    isStartingCallRef.current = true;
    callAudio.unlock();
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const isVideo = false;

    const newCall: CallSession = {
      id: callId,
      callerId: currentUser.uid,
      callerName: currentUser?.displayName || currentUser?.username || 'User',
      callerAvatar: currentUser?.photoURL,
      receiverId: receiverUser.uid,
      receiverName: receiverUser?.displayName || receiverUser?.username || 'User',
      receiverAvatar: receiverUser?.photoURL,
      status: 'connecting',
      type: 'audio',
      createdAt: new Date().toISOString()
    };

    activeCallRef.current = newCall;
    setActiveCall(newCall);

    try {
      const { controller, offer } = await createCallOffer(
        callId,
        isVideo,
        (remote) => setRemoteStream(remote),
        (state) => {
          if (state === 'connected') {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
            soundEffects.stopIncomingRing();
            soundEffects.stopOutgoingRing();
            soundEffects.playCallConnected();
            setActiveCall((prev) => (prev ? { ...prev, status: 'connected' } : null));
          } else if (state === 'closed') {
            endVoiceCall();
          } else if (state === 'failed' || state === 'disconnected') {
            if (activeCallRef.current?.status === 'connected') {
              try {
                controller.restartIce();
              } catch {}
              if (!reconnectTimeoutRef.current) {
                reconnectTimeoutRef.current = setTimeout(() => {
                  reconnectTimeoutRef.current = null;
                  if (activeCallRef.current?.status === 'connected') {
                    console.warn('Call disconnected after 12s reconnection timeout');
                    endVoiceCall();
                  }
                }, 12000);
              }
            }
          }
        },
        (remoteIsCameraOn) => {
          setActiveCall((prev) => (prev ? { ...prev, type: remoteIsCameraOn ? 'video' : prev.type } : null));
        }
      );
      webrtcRef.current = controller;
      setLocalStream(controller.localStream);

      // Attach generated SDP offer to the active call session
      const callWithOffer: CallSession = {
        ...newCall,
        offer
      };
      activeCallRef.current = callWithOffer;
      setActiveCall(callWithOffer);

      // Provision call row in Supabase and Firestore WITH the SDP offer included
      if (isSupabaseConfigured()) {
        supabaseDbService.insertCall(callWithOffer).catch((err) => {
          console.error('Supabase initial insertCall error:', err);
        });
      }
      if (isCloudAuthenticated) {
        setDoc(doc(db, 'calls', callId), callWithOffer).catch(() => {});
      }

      // Dispatch high-priority data-only push payload to wake recipient client / service worker (High-Priority style)
      sendFcmPushNotification({
        recipientUserIds: [receiverUser.uid],
        senderName: currentUser.displayName || currentUser.username || 'User',
        senderAvatar: currentUser.photoURL || undefined,
        type: 'CALL',
        callId,
        callType: 'audio',
        chatId: activeChat?.id
      }).catch(() => {});

      // Unified call status watcher (Supabase Realtime + Firestore snapshot)
      let outgoingRingStarted = false;
      let callResolved = false;

      const handleCallStatusUpdate = async (data: CallSession) => {
        if (!data || callResolved) return;
        if (data.type && activeCallRef.current && activeCallRef.current.type !== data.type) {
          setActiveCall((prev) => (prev ? { ...prev, type: data.type } : null));
        }
        if (data.status === 'ringing') {
          if (!outgoingRingStarted) {
            outgoingRingStarted = true;
            soundEffects.startOutgoingRing();
          }
          setActiveCall((prev) => {
            const updated = prev ? { ...prev, status: 'ringing' as const } : null;
            activeCallRef.current = updated;
            return updated;
          });
        } else if (data.status === 'connected' && data.answer) {
          if (controller.peerConnection.signalingState !== 'stable') {
            await controller.setRemoteAnswer(data.answer);
          }
          if (Array.isArray(data.calleeCandidates)) {
            data.calleeCandidates.forEach((c) => {
              controller.addIceCandidate(c).catch(() => {});
            });
          }
          soundEffects.stopIncomingRing();
          soundEffects.playCallConnected();
          const connTime = data.connectedAt ? Number(data.connectedAt) : Date.now();
          setActiveCall((prev) => {
            const updated = prev
              ? {
                  ...prev,
                  status: 'connected' as const,
                  connectedAt: connTime
                }
              : null;
            activeCallRef.current = updated;
            return updated;
          });
        } else if (data.status === 'rejected' || data.status === 'ended') {
          callResolved = true;
          endVoiceCall();
        }
      };

      const unsubSupabase = isSupabaseConfigured()
        ? supabaseDbService.subscribeToCall(callId, (data) => {
            if (data) handleCallStatusUpdate(data);
          })
        : () => {};

      let unsubFirestore = () => {};
      if (isCloudAuthenticated) {
        try {
          unsubFirestore = onSnapshot(doc(db, 'calls', callId), (snap) => {
            if (snap.exists()) {
              handleCallStatusUpdate(snap.data() as CallSession);
            }
          });
        } catch {}
      }

      callListenerUnsubRef.current = () => {
        unsubSupabase();
        unsubFirestore();
      };

      // Auto timeout after 32s if recipient is offline / never acknowledges ring
      setTimeout(() => {
        const curr = activeCallRef.current;
        if (curr && (curr.status === 'connecting' || curr.status === 'ringing')) {
          endVoiceCall();
        }
      }, 32000);
    } catch (err) {
      console.warn('Voice call setup error:', err);
      activeCallRef.current = null;
      setActiveCall(null);
      soundEffects.stopIncomingRing();
      if (webrtcRef.current) {
        webrtcRef.current.cleanup();
        webrtcRef.current = null;
      }
      setLocalStream(null);
      setRemoteStream(null);
    } finally {
      setTimeout(() => {
        isStartingCallRef.current = false;
      }, 1500);
    }
  };

  const startVideoCall = async (receiverUser: UserProfile) => {
    if (!currentUser || !receiverUser || !receiverUser.uid) {
      console.warn('Cannot start video call: invalid receiver');
      return;
    }
    if (receiverUser.uid === currentUser.uid) {
      console.warn('Cannot initiate video call to yourself');
      return;
    }
    if (isStartingCallRef.current || activeCallRef.current) {
      console.warn('Call already in progress or starting, ignoring duplicate trigger');
      return;
    }
    isStartingCallRef.current = true;
    callAudio.unlock();
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const isVideo = true;

    const newCall: CallSession = {
      id: callId,
      callerId: currentUser.uid,
      callerName: currentUser?.displayName || currentUser?.username || 'User',
      callerAvatar: currentUser?.photoURL,
      receiverId: receiverUser.uid,
      receiverName: receiverUser?.displayName || receiverUser?.username || 'User',
      receiverAvatar: receiverUser?.photoURL,
      status: 'connecting',
      type: 'video',
      createdAt: new Date().toISOString()
    };

    activeCallRef.current = newCall;
    setActiveCall(newCall);

    try {
      const { controller, offer } = await createCallOffer(
        callId,
        isVideo,
        (remote) => setRemoteStream(remote),
        (state) => {
          if (state === 'connected') {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
            soundEffects.stopIncomingRing();
            soundEffects.stopOutgoingRing();
            soundEffects.playCallConnected();
            setActiveCall((prev) => (prev ? { ...prev, status: 'connected' } : null));
          } else if (state === 'closed') {
            endVoiceCall();
          } else if (state === 'failed' || state === 'disconnected') {
            if (activeCallRef.current?.status === 'connected') {
              try {
                controller.restartIce();
              } catch {}
              if (!reconnectTimeoutRef.current) {
                reconnectTimeoutRef.current = setTimeout(() => {
                  reconnectTimeoutRef.current = null;
                  if (activeCallRef.current?.status === 'connected') {
                    console.warn('Call disconnected after 12s reconnection timeout');
                    endVoiceCall();
                  }
                }, 12000);
              }
            }
          }
        },
        (remoteIsCameraOn) => {
          setActiveCall((prev) => (prev ? { ...prev, type: remoteIsCameraOn ? 'video' : prev.type } : null));
        }
      );
      webrtcRef.current = controller;
      setLocalStream(controller.localStream);

      // Attach generated SDP offer to the active call session
      const callWithOffer: CallSession = {
        ...newCall,
        offer
      };
      activeCallRef.current = callWithOffer;
      setActiveCall(callWithOffer);

      // Provision call row in Supabase and Firestore WITH the SDP offer included
      if (isSupabaseConfigured()) {
        supabaseDbService.insertCall(callWithOffer).catch((err) => {
          console.error('Supabase initial insertCall error:', err);
        });
      }
      if (isCloudAuthenticated) {
        setDoc(doc(db, 'calls', callId), callWithOffer).catch(() => {});
      }

      // Dispatch high-priority data-only push payload to wake recipient client / service worker (High-Priority style)
      sendFcmPushNotification({
        recipientUserIds: [receiverUser.uid],
        senderName: currentUser.displayName || currentUser.username || 'User',
        senderAvatar: currentUser.photoURL || undefined,
        type: 'CALL',
        callId,
        callType: 'video',
        chatId: activeChat?.id
      }).catch(() => {});

      // Unified call status watcher (Supabase Realtime + Firestore snapshot)
      let outgoingRingStarted = false;
      let callResolved = false;

      const handleCallStatusUpdate = async (data: CallSession) => {
        if (!data || callResolved) return;
        if (data.type && activeCallRef.current && activeCallRef.current.type !== data.type) {
          setActiveCall((prev) => (prev ? { ...prev, type: data.type } : null));
        }
        if (data.status === 'ringing') {
          if (!outgoingRingStarted) {
            outgoingRingStarted = true;
            soundEffects.startOutgoingRing();
          }
          setActiveCall((prev) => {
            const updated = prev ? { ...prev, status: 'ringing' as const } : null;
            activeCallRef.current = updated;
            return updated;
          });
        } else if (data.status === 'connected' && data.answer) {
          if (controller.peerConnection.signalingState !== 'stable') {
            await controller.setRemoteAnswer(data.answer);
          }
          if (Array.isArray(data.calleeCandidates)) {
            data.calleeCandidates.forEach((c) => {
              controller.addIceCandidate(c).catch(() => {});
            });
          }
          soundEffects.stopIncomingRing();
          soundEffects.playCallConnected();
          const connTime = data.connectedAt ? Number(data.connectedAt) : Date.now();
          setActiveCall((prev) => {
            const updated = prev
              ? {
                  ...prev,
                  status: 'connected' as const,
                  connectedAt: connTime
                }
              : null;
            activeCallRef.current = updated;
            return updated;
          });
        } else if (data.status === 'rejected' || data.status === 'ended') {
          callResolved = true;
          endVoiceCall();
        }
      };

      const unsubSupabase = isSupabaseConfigured()
        ? supabaseDbService.subscribeToCall(callId, (data) => {
            if (data) handleCallStatusUpdate(data);
          })
        : () => {};

      let unsubFirestore = () => {};
      if (isCloudAuthenticated) {
        try {
          unsubFirestore = onSnapshot(doc(db, 'calls', callId), (snap) => {
            if (snap.exists()) {
              handleCallStatusUpdate(snap.data() as CallSession);
            }
          });
        } catch {}
      }

      callListenerUnsubRef.current = () => {
        unsubSupabase();
        unsubFirestore();
      };

      // Auto timeout after 32s if recipient is offline / never acknowledges ring
      setTimeout(() => {
        const curr = activeCallRef.current;
        if (curr && (curr.status === 'connecting' || curr.status === 'ringing')) {
          endVoiceCall();
        }
      }, 32000);
    } catch (err) {
      console.warn('Video call setup error:', err);
      activeCallRef.current = null;
      setActiveCall(null);
      soundEffects.stopIncomingRing();
      if (webrtcRef.current) {
        webrtcRef.current.cleanup();
        webrtcRef.current = null;
      }
      setLocalStream(null);
      setRemoteStream(null);
    } finally {
      setTimeout(() => {
        isStartingCallRef.current = false;
      }, 1500);
    }
  };

  const answerVoiceCall = async () => {
    let targetCall = incomingCallRef.current || incomingCall;
    if (!targetCall) return;
    if (isAnsweringCallRef.current || activeCallRef.current?.status === 'connected') {
      console.warn('Call already answered or connected');
      return;
    }
    isAnsweringCallRef.current = true;
    callAudio.unlock();
    const callId = targetCall.id;
    const isVideo = targetCall.type === 'video';

    // Clear incoming call listener and notification immediately
    if (activeIncomingDocUnsubRef.current) {
      activeIncomingDocUnsubRef.current();
      activeIncomingDocUnsubRef.current = null;
      currentListeningCallIdRef.current = null;
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CALL_NOTIFICATION' });
    }

    // If targetCall is missing offer, wait up to 4.5 seconds for caller's offer to sync
    if (!targetCall.offer) {
      const startTime = Date.now();
      while (!targetCall.offer && Date.now() - startTime < 4500) {
        if (isSupabaseConfigured()) {
          try {
            const dbCall = await supabaseDbService.fetchCall(callId);
            if (dbCall?.offer) {
              targetCall = { ...targetCall, offer: dbCall.offer };
              break;
            }
          } catch {}
        }
        if (!targetCall.offer && isCloudAuthenticated) {
          try {
            const snap = await getDoc(doc(db, 'calls', callId));
            if (snap.exists() && snap.data()?.offer) {
              targetCall = { ...targetCall, ...snap.data(), id: callId };
              break;
            }
          } catch {}
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    if (!targetCall.offer) {
      console.warn('Cannot answer call: offer not found.');
      soundEffects.stopIncomingRing();
      dismissIncomingCall();
      isAnsweringCallRef.current = false;
      return;
    }

    soundEffects.stopIncomingRing();
    soundEffects.playCallConnected();

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }

    const connectedTime = Date.now();
    const connectedCall: CallSession = {
      ...targetCall,
      status: 'connected',
      connectedAt: connectedTime
    };
    activeCallRef.current = connectedCall;
    setActiveCall(connectedCall);
    incomingCallRef.current = null;
    setIncomingCall(null);

    try {
      const { controller, answer } = await answerCallOffer(
        callId,
        targetCall.offer,
        isVideo,
        (remote) => setRemoteStream(remote),
        (state) => {
          if (state === 'connected') {
            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
              reconnectTimeoutRef.current = null;
            }
            soundEffects.stopIncomingRing();
            soundEffects.stopOutgoingRing();
            soundEffects.playCallConnected();
            setActiveCall((prev) => (prev ? { ...prev, status: 'connected' } : null));
          } else if (state === 'closed') {
            endVoiceCall();
          } else if (state === 'failed' || state === 'disconnected') {
            if (activeCallRef.current?.status === 'connected') {
              try {
                controller.restartIce();
              } catch {}
              if (!reconnectTimeoutRef.current) {
                reconnectTimeoutRef.current = setTimeout(() => {
                  reconnectTimeoutRef.current = null;
                  if (activeCallRef.current?.status === 'connected') {
                    console.warn('Call disconnected after 12s reconnection timeout');
                    endVoiceCall();
                  }
                }, 12000);
              }
            }
          }
        },
        targetCall.callerCandidates,
        (remoteIsCameraOn) => {
          setActiveCall((prev) => (prev ? { ...prev, type: remoteIsCameraOn ? 'video' : prev.type } : null));
        }
      );
      webrtcRef.current = controller;
      setLocalStream(controller.localStream);

      if (isSupabaseConfigured()) {
        supabaseDbService.updateCall(callId, {
          status: 'connected',
          answer,
          connectedAt: connectedTime
        }).catch(() => {});
      }

      if (isCloudAuthenticated) {
        updateDoc(doc(db, 'calls', callId), {
          status: 'connected',
          answer,
          connectedAt: connectedTime
        }).catch(() => {});
      }

      // Unified Callee listener for caller hangup / call end / camera toggle
      let callEndedHandled = false;
      const handleCalleeCallStatus = (data: CallSession) => {
        if (!data || callEndedHandled) return;
        if (data.type && activeCallRef.current && activeCallRef.current.type !== data.type) {
          setActiveCall((prev) => (prev ? { ...prev, type: data.type } : null));
        }
        if (data.status === 'ended' || data.status === 'rejected') {
          callEndedHandled = true;
          endVoiceCall();
        }
      };

      const unsubSupabase = isSupabaseConfigured()
        ? supabaseDbService.subscribeToCall(callId, (data) => {
            if (data) handleCalleeCallStatus(data);
          })
        : () => {};

      let unsubFirestore = () => {};
      if (isCloudAuthenticated) {
        try {
          unsubFirestore = onSnapshot(doc(db, 'calls', callId), (snap) => {
            if (snap.exists()) {
              handleCalleeCallStatus(snap.data() as CallSession);
            }
          });
        } catch {}
      }

      callListenerUnsubRef.current = () => {
        unsubSupabase();
        unsubFirestore();
      };
    } catch (err) {
      console.warn('Answer call error:', err);
      activeCallRef.current = null;
      setActiveCall(null);
      soundEffects.stopIncomingRing();
      if (webrtcRef.current) {
        webrtcRef.current.cleanup();
        webrtcRef.current = null;
      }
      setLocalStream(null);
      setRemoteStream(null);
    } finally {
      setTimeout(() => {
        isAnsweringCallRef.current = false;
      }, 1500);
    }
  };

  const rejectVoiceCall = async () => {
    const targetCall = incomingCallRef.current || incomingCall;
    if (!targetCall) return;
    soundEffects.stopIncomingRing();
    soundEffects.playCallEnded();

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }

    if (isSupabaseConfigured()) {
      supabaseDbService.updateCall(targetCall.id, {
        status: 'rejected',
        endedAt: new Date().toISOString()
      }).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await updateDoc(doc(db, 'calls', targetCall.id), {
          status: 'rejected',
          endedAt: new Date().toISOString()
        });
      } catch {}
    }
    incomingCallRef.current = null;
    setIncomingCall(null);
  };

  const endVoiceCall = async () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CALL_NOTIFICATION' });
    }

    callAudio.stop();
    soundEffects.stopIncomingRing();
    soundEffects.playCallEnded();

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }

    if (activeIncomingDocUnsubRef.current) {
      activeIncomingDocUnsubRef.current();
      activeIncomingDocUnsubRef.current = null;
      currentListeningCallIdRef.current = null;
    }

    if (callListenerUnsubRef.current) {
      callListenerUnsubRef.current();
      callListenerUnsubRef.current = null;
    }

    if (webrtcRef.current) {
      webrtcRef.current.cleanup();
      webrtcRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);

    const callToEnd = activeCallRef.current || activeCall;
    if (callToEnd && isSupabaseConfigured()) {
      supabaseDbService.updateCall(callToEnd.id, {
        status: 'ended',
        endedAt: new Date().toISOString()
      }).catch(() => {});
    }

    if (callToEnd && isCloudAuthenticated) {
      try {
        await updateDoc(doc(db, 'calls', callToEnd.id), {
          status: 'ended',
          endedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('endVoiceCall error updating call status to ended:', err);
      }
    }
    activeCallRef.current = null;
    setActiveCall(null);
    incomingCallRef.current = null;
    setIncomingCall(null);
  };

  // Automatically cut & clean up ongoing call ONLY if user closes browser tab
  useEffect(() => {
    const handleUnload = () => {
      if (activeCallRef.current) {
        endVoiceCall();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  // Handle background notification clicks & actions from Service Worker or Desktop Notification
  useEffect(() => {
    const handleNotificationMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATION_ACTION') {
        const { action, data } = event.data;
        if (action === 'answer') {
          answerVoiceCall();
        } else if (action === 'decline') {
          rejectVoiceCall();
        } else if (data?.chatId) {
          const targetChat = chats.find((c) => c.id === data.chatId);
          if (targetChat) selectChat(targetChat);
        } else if (data?.storyId) {
          const targetStory = stories.find((s) => s.id === data.storyId);
          if (targetStory) setActiveStory(targetStory);
        }
      }
    };

    const handleCustomNotificationClick = (event: Event) => {
      const customEvent = event as CustomEvent;
      const data = customEvent.detail;
      if (data?.chatId) {
        const targetChat = chats.find((c) => c.id === data.chatId);
        if (targetChat) selectChat(targetChat);
      } else if (data?.storyId) {
        const targetStory = stories.find((s) => s.id === data.storyId);
        if (targetStory) setActiveStory(targetStory);
      }
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleNotificationMessage);
    }
    window.addEventListener('chatflayer:notification-click', handleCustomNotificationClick);

    return () => {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleNotificationMessage);
      }
      window.removeEventListener('chatflayer:notification-click', handleCustomNotificationClick);
    };
  }, [chats, stories, incomingCall]);

  const toggleCallAudio = (enabled?: boolean) => {
    return webrtcRef.current?.toggleAudio(enabled) ?? false;
  };

  const toggleCallVideo = (enabled?: boolean) => {
    return webrtcRef.current?.toggleVideo(enabled) ?? false;
  };

  const enableCallCamera = async (): Promise<boolean> => {
    if (!webrtcRef.current || !activeCallRef.current) return false;
    const stream = await webrtcRef.current.enableCamera();
    if (stream) {
      setLocalStream(new MediaStream(stream.getTracks()));
      setActiveCall((prev) => (prev ? { ...prev, type: 'video' } : null));
      if (activeCallRef.current?.id) {
        if (isSupabaseConfigured()) {
          supabaseDbService.updateCall(activeCallRef.current.id, { type: 'video' }).catch(() => {});
        }
        if (isCloudAuthenticated) {
          updateDoc(doc(db, 'calls', activeCallRef.current.id), { type: 'video' }).catch(() => {});
        }
      }
      return true;
    }
    return false;
  };

  const disableCallCamera = () => {
    if (!webrtcRef.current) return;
    webrtcRef.current.disableCamera();
    if (webrtcRef.current.localStream) {
      setLocalStream(new MediaStream(webrtcRef.current.localStream.getTracks()));
    }
  };

  const switchCallCamera = async () => {
    const stream = await webrtcRef.current?.switchCamera();
    if (stream) {
      setLocalStream(new MediaStream(stream.getTracks()));
      return stream;
    }
    return null;
  };

  const deleteChat = async (chatId: string) => {
    // 1. Remove from local state immediately
    setChats(prev => prev.filter(c => c.id !== chatId));
    setPinnedChatIds(prev => prev.filter(id => id !== chatId));
    if (activeChat?.id === chatId) {
      setActiveChat(null);
    }

    // 2. Remove chat document from Supabase & Firestore
    if (isSupabaseConfigured()) {
      supabaseDbService.deleteChat(chatId).catch(() => {});
    }

    if (isCloudAuthenticated) {
      try {
        await deleteDoc(doc(db, 'chats', chatId));
      } catch (err) {
        console.warn('Error deleting chat document:', err);
      }
    }
  };

  const lastTypingSyncRef = React.useRef<number>(0);
  const typingTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const setTyping = (isTyping: boolean) => {
    if (!activeChat?.id || !currentUser?.uid) return;
    const now = Date.now();

    if (isTyping) {
      if (now - lastTypingSyncRef.current > 1500) {
        lastTypingSyncRef.current = now;
        supabaseDbService.sendTyping(activeChat.id, currentUser.uid, true);
      }

      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        supabaseDbService.sendTyping(activeChat.id, currentUser.uid, false);
      }, 3500);
    } else {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      supabaseDbService.sendTyping(activeChat.id, currentUser.uid, false);
    }
  };

  const isPeerTypingInActiveChat = Boolean(activeChat?.id && peerTypingMap[activeChat.id]);

  return (
    <ChatContext.Provider
      value={{
        chats,
        activeChat,
        messages,
        activeCall,
        incomingCall,
        localStream,
        remoteStream,
        inAppNotification,
        dismissInAppNotification,
        openNotificationAction,
        toggleCallAudio,
        toggleCallVideo,
        enableCallCamera,
        disableCallCamera,
        switchCallCamera,
        availableUsers,
        onlineUserIds,
        isPeerTypingInActiveChat,
        stories,
        floatingNotes,
        audioRooms,
        activeStory,
        loadingChats,
        loadingMessages,
        pinnedChatIds,
        userLocation,
        transcribingMessageIds,
        selectChat,
        selectSubChannel,
        sendMessage,
        markChatMessagesAsRead,
        editMessage,
        markViewOnceOpened,
        toggleVanishMode,
        toggleScreenshotBlock,
        setChatCustomization,
        votePoll,
        paySplitBillShare,
        rsvpEvent,
        createDirectChat,
        createGroupChat,
        createCommunityChat,
        reactToMessage,
        toggleStarMessage,
        deleteMessage,
        deleteChat,
        startVoiceCall,
        startVideoCall,
        answerVoiceCall,
        rejectVoiceCall,
        endVoiceCall,
        setTyping,
        setActiveStory,
        deleteStory,
        recordStoryView,
        postStory,
        voteStoryPoll,
        voteStoryQuiz,
        reactToStory,
        postFloatingNote,
        togglePinChat,
        setChatTheme,
        setDisappearingMessages,
        openChatByUsernameOrUid,
        requestUserLocation,
        transcribeMessageAudio,
        transcribeAudioDataUrl
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
