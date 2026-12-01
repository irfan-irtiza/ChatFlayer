import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit
} from 'firebase/firestore';
import {
  Shield,
  Lock,
  PhoneCall,
  Mic,
  Smile,
  Paperclip,
  Send,
  X,
  Copy,
  Edit2,
  Trash2,
  CornerUpLeft,
  Search,
  Sliders,
  ChevronLeft,
  Users,
  Eye,
  EyeOff,
  Globe,
  Radio,
  ArrowLeft,
  Maximize2,
  Minimize2,
  ArrowLeftRight
} from 'lucide-react';
import { ChatFlayerIcon } from './ChatFlayerLogo';
import { globalChatDb, GlobalChatRoom, GlobalChatMessage } from '../firebase/globalChatFirebase';
import {
  GlobalChatAppLogo,
  GlobalChatGOrbitLogo,
  IrfanGlobalChatMedalLogo
} from './GlobalChatLogos';
import { showSystemNotification } from '../utils/notifications';

interface IrfanGlobalChatProps {
  onReturnToChatFlare: () => void;
  defaultUserName?: string;
}

const COLOR_THEMES: Record<string, string> = {
  default: 'linear-gradient(135deg, #0084ff 0%, #00d2ff 100%)',
  amber: 'linear-gradient(135deg, #f59e0b 0%, #92400e 100%)',
  crimson: 'linear-gradient(135deg, #ef4444 0%, #7f1d1d 100%)',
  emerald: 'linear-gradient(135deg, #10b981 0%, #064e3b 100%)',
  violet: 'linear-gradient(135deg, #8b5cf6 0%, #4c1d95 100%)',
  rose: 'linear-gradient(135deg, #ec4899 0%, #831843 100%)',
  carbon: 'linear-gradient(135deg, #444 0%, #000 100%)',
  sky: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
  orange: 'linear-gradient(135deg, #f97316 0%, #9a3412 100%)',
  snow: 'linear-gradient(135deg, #f1f5f9 0%, #94a3b8 100%)'
};

const TEXTURES: Record<string, { url: string; blend: string }> = {
  none: { url: 'none', blend: 'normal' },
  carbon: { url: "url('https://www.transparenttextures.com/patterns/carbon-fibre.png')", blend: 'soft-light' },
  cubes: { url: "url('https://www.transparenttextures.com/patterns/cubes.png')", blend: 'overlay' },
  diamonds: { url: "url('https://www.transparenttextures.com/patterns/diagmonds-light.png')", blend: 'overlay' },
  dust: { url: "url('https://www.transparenttextures.com/patterns/stardust.png')", blend: 'screen' },
  sand: { url: "url('https://www.transparenttextures.com/patterns/sandpaper.png')", blend: 'multiply' },
  grid: { url: "url('https://www.transparenttextures.com/patterns/grid-me.png')", blend: 'overlay' },
  circuit: { url: "url('https://www.transparenttextures.com/patterns/circuit-board.png')", blend: 'overlay' },
  fiber: { url: "url('https://www.transparenttextures.com/patterns/polyester.png')", blend: 'soft-light' },
  noise: { url: "url('https://www.transparenttextures.com/patterns/asfalt-dark.png')", blend: 'soft-light' },
  paper: { url: "url('https://www.transparenttextures.com/patterns/black-paper.png')", blend: 'multiply' },
  leather: { url: "url('https://www.transparenttextures.com/patterns/dark-leather.png')", blend: 'soft-light' },
  wood: { url: "url('https://www.transparenttextures.com/patterns/dark-wood.png')", blend: 'multiply' },
  hexagon: { url: "url('https://www.transparenttextures.com/patterns/hexellence.png')", blend: 'overlay' },
  cross: { url: "url('https://www.transparenttextures.com/patterns/crissxcross.png')", blend: 'soft-light' },
  matter: { url: "url('https://www.transparenttextures.com/patterns/dark-matter.png')", blend: 'overlay' },
  squares: { url: "url('https://www.transparenttextures.com/patterns/mirrored-squares.png')", blend: 'overlay' },
  skulls: { url: "url('https://www.transparenttextures.com/patterns/skulls.png')", blend: 'soft-light' },
  woven: { url: "url('https://www.transparenttextures.com/patterns/woven.png')", blend: 'multiply' },
  carbon2: { url: "url('https://www.transparenttextures.com/patterns/carbon-fibre-v2.png')", blend: 'overlay' }
};

const COMMON_EMOJIS = ['😊', '🔥', '🚀', '⚡', '👍', '❤️', '🙌', '🎉', '💯', '👏', '🎯', '✨', '😎', '💬', '🤖', '👑', '🛡️', '🌐', '📡', '🔒'];

export const IrfanGlobalChat: React.FC<IrfanGlobalChatProps> = ({
  onReturnToChatFlare,
  defaultUserName
}) => {
  // Operative Identity
  const [currentUser, setCurrentUser] = useState<string>(() => {
    return localStorage.getItem('chat-username') || defaultUserName || '';
  });
  const [tempUserNameInput, setTempUserNameInput] = useState<string>(currentUser);

  // Active Screen
  const [currentView, setCurrentView] = useState<'welcome' | 'lobby' | 'chat'>(() => {
    return (localStorage.getItem('chat-username') || defaultUserName) ? 'lobby' : 'welcome';
  });

  // PC Layout Mode: Centered Mobile/Tablet Frame (original) vs Full-Width Desktop Workspace
  const [isDesktopExpanded, setIsDesktopExpanded] = useState<boolean>(() => {
    return localStorage.getItem('globalchat-desktop-expanded') === 'true';
  });
  const [showAppSwitcher, setShowAppSwitcher] = useState(false);

  const toggleDesktopExpanded = () => {
    setIsDesktopExpanded((prev) => {
      const next = !prev;
      localStorage.setItem('globalchat-desktop-expanded', String(next));
      return next;
    });
  };

  // Theme & Texture state
  const [themeColor, setThemeColor] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('theme-config') || '{}');
      return saved.color || 'default';
    } catch {
      return 'default';
    }
  });
  const [textureKey, setTextureKey] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('theme-config') || '{}');
      return saved.tex || 'none';
    } catch {
      return 'none';
    }
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('dark-mode');
    return saved === null ? true : saved === 'true';
  });

  // Nicknames cache (stored locally)
  const [nicknames, setNicknames] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('chat-nicknames') || '{}');
    } catch {
      return {};
    }
  });

  // Lobby & Rooms
  const [rooms, setRooms] = useState<GlobalChatRoom[]>([]);
  const [roomSearchTerm, setRoomSearchTerm] = useState<string>('');
  const [activeRoomId, setActiveRoomId] = useState<string>('common');
  const [activeRoomName, setActiveRoomName] = useState<string>('Common Channel');

  // Chat Room Data
  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);
  const [activeMembers, setActiveMembers] = useState<string[]>([]);
  const [isSomeoneTyping, setIsSomeoneTyping] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Input & Reply & Edit
  const [textInput, setTextInput] = useState<string>('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; sender: string; text: string } | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);

  // Modals & Action Sheet
  const [createRoomModalOpen, setCreateRoomModalOpen] = useState<boolean>(false);
  const [newRoomName, setNewRoomName] = useState<string>('');
  const [newRoomIsPrivate, setNewRoomIsPrivate] = useState<boolean>(false);
  const [newRoomPass, setNewRoomPass] = useState<string>('');
  const [showNewRoomPass, setShowNewRoomPass] = useState<boolean>(false);

  const [passwordModalOpen, setPasswordModalOpen] = useState<boolean>(false);
  const [pendingJoinRoom, setPendingJoinRoom] = useState<GlobalChatRoom | null>(null);
  const [joinPasswordInput, setJoinPasswordInput] = useState<string>('');
  const [showJoinPass, setShowJoinPass] = useState<boolean>(false);

  const [actionSheetOpen, setActionSheetOpen] = useState<boolean>(false);
  const [selectedMessage, setSelectedMessage] = useState<GlobalChatMessage | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', onConfirm: () => {} });

  // Calls
  const [incomingCallData, setIncomingCallData] = useState<{ caller: string; room: string } | null>(null);
  const [activeJitsiRoom, setActiveJitsiRoom] = useState<string | null>(null);

  // Refs
  const chatWindowRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Mobile Back Button Handling inside Global Chat
  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (actionSheetOpen) {
        setActionSheetOpen(false);
        e.preventDefault();
      } else if (showEmojiPicker) {
        setShowEmojiPicker(false);
        e.preventDefault();
      } else if (passwordModalOpen) {
        setPasswordModalOpen(false);
        setPendingJoinRoom(null);
        e.preventDefault();
      } else if (createRoomModalOpen) {
        setCreateRoomModalOpen(false);
        e.preventDefault();
      } else if (confirmModal.open) {
        setConfirmModal((prev) => ({ ...prev, open: false }));
        e.preventDefault();
      } else if (isSettingsOpen) {
        setIsSettingsOpen(false);
        e.preventDefault();
      } else if (editingMsgId) {
        setEditingMsgId(null);
        setTextInput('');
        e.preventDefault();
      } else if (currentView === 'chat') {
        setCurrentView('lobby');
        e.preventDefault();
      } else if (currentView === 'lobby') {
        onReturnToChatFlare();
        e.preventDefault();
      }
    };
    window.addEventListener('chatflayer:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('chatflayer:hardware-back', handleHardwareBack);
  }, [
    actionSheetOpen,
    showEmojiPicker,
    passwordModalOpen,
    createRoomModalOpen,
    confirmModal.open,
    isSettingsOpen,
    editingMsgId,
    currentView,
    onReturnToChatFlare
  ]);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTypingBroadcastRef = useRef<number>(0);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Play Notification Chime
  const playNotify = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // AudioContext could be blocked by autoplay rules
    }
  }, []);

  // Sync theme changes to CSS vars
  useEffect(() => {
    const grad = COLOR_THEMES[themeColor] || COLOR_THEMES.default;
    const tex = TEXTURES[textureKey] || TEXTURES.none;
    const root = document.documentElement;
    root.style.setProperty('--gradient', grad);
    root.style.setProperty('--primary', '#0084ff');
    root.style.setProperty('--texture', tex.url);
    root.style.setProperty('--tex-blend', tex.blend);
    localStorage.setItem('theme-config', JSON.stringify({ color: themeColor, tex: textureKey }));
  }, [themeColor, textureKey]);

  useEffect(() => {
    localStorage.setItem('dark-mode', String(isDarkMode));
  }, [isDarkMode]);

  // Real-time Rooms Listener from Firestore
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(globalChatDb, 'rooms'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: GlobalChatRoom[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Omit<GlobalChatRoom, 'id'>;
          // Direct Inbox filtering: only show if user is a participant
          if (data.isInbox && data.participants && !data.participants.includes(currentUser)) {
            return;
          }
          loaded.push({ id: d.id, ...data });
        });
        setRooms(loaded);
      },
      (error) => {
        console.warn('Rooms snapshot warning:', error);
      }
    );
    return () => unsubscribe();
  }, [currentUser]);

  // Real-time Messages & Presence & Typing for Active Room
  useEffect(() => {
    if (currentView !== 'chat' || !currentUser || !activeRoomId) return;

    const cutoff = parseInt(localStorage.getItem(`deleted_at_${activeRoomId}`) || '0', 10);
    const hiddenList: string[] = JSON.parse(
      localStorage.getItem(`hidden_${activeRoomId}`) || '[]'
    );

    // 1. Messages Listener (limited to recent 100 messages for fast rendering)
    const msgQuery = query(
      collection(globalChatDb, 'messages'),
      where('room', '==', activeRoomId),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const msgUnsub = onSnapshot(
      msgQuery,
      (snapshot) => {
        const list: GlobalChatMessage[] = [];

        snapshot.forEach((d) => {
          const m = { id: d.id, ...(d.data() as Omit<GlobalChatMessage, 'id'>) };
          if (hiddenList.includes(m.id)) return;
          const createdMillis = m.createdAt?.toMillis ? m.createdAt.toMillis() : Date.now();
          if (createdMillis <= cutoff) return;

          // Check if it's a Call alert
          if (m.isCall && m.sender !== currentUser && Date.now() - createdMillis < 45000) {
            setIncomingCallData({ caller: m.sender, room: activeRoomId });
            playNotify();
            showSystemNotification(`Group Call from ${m.sender}`, {
              body: `Incoming Frequency Transmission in ${activeRoomId}`,
              tag: 'globalchat_call',
              requireInteraction: true,
              renotify: true,
              vibrate: [500, 250, 500, 250, 500]
            });
          } else if (m.sender !== currentUser && Date.now() - createdMillis < 10000) {
            // Background message notification
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
              playNotify();
              showSystemNotification(`[IRFAN] ${m.sender}`, {
                body: m.text || (m.image ? '📷 Image' : '🎤 Audio transmission'),
                tag: `globalchat_${activeRoomId}`,
                vibrate: [250, 100, 250],
                renotify: true
              });
            }
          }

          list.push(m);
        });

        setMessages(list);

        // Auto-scroll to bottom
        setTimeout(() => {
          if (chatWindowRef.current) {
            chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
          }
        }, 80);
      },
      (err) => {
        console.warn('GlobalChat messages warning:', err);
      }
    );

    // 2. Presence setup
    const presenceRef = doc(globalChatDb, 'presence', currentUser);
    setDoc(
      presenceRef,
      {
        room: activeRoomId,
        online: true,
        lastSeen: Date.now(),
        username: currentUser
      },
      { merge: true }
    );

    const presenceQuery = query(
      collection(globalChatDb, 'presence'),
      where('room', '==', activeRoomId),
      where('online', '==', true)
    );

    const presenceUnsub = onSnapshot(presenceQuery, (snap) => {
      const activeMembersList: string[] = [];
      snap.forEach((d) => {
        activeMembersList.push(d.id);
      });
      setActiveMembers(activeMembersList);
    });

    // 3. Typing Listener
    const typingQuery = query(
      collection(globalChatDb, 'typing'),
      where('room', '==', activeRoomId),
      where('isTyping', '==', true)
    );

    const typingUnsub = onSnapshot(typingQuery, (snap) => {
      const otherTyping = snap.docs.some(
        (d) => d.id !== currentUser && Date.now() - (d.data().lastUpdated || 0) < 5000
      );
      setIsSomeoneTyping(otherTyping);
    });

    return () => {
      msgUnsub();
      presenceUnsub();
      typingUnsub();
    };
  }, [currentView, currentUser, activeRoomId, playNotify]);

  // Handle typing broadcast with 2s throttling to prevent network lag
  const handleTypingBroadcast = async (text: string) => {
    setTextInput(text);
    if (!currentUser || !activeRoomId) return;

    const now = Date.now();
    if (now - lastTypingBroadcastRef.current > 2000) {
      lastTypingBroadcastRef.current = now;
      try {
        await setDoc(
          doc(globalChatDb, 'typing', currentUser),
          {
            room: activeRoomId,
            isTyping: text.trim().length > 0,
            lastUpdated: Date.now()
          },
          { merge: true }
        );
      } catch {
        // Ignore typing sync error
      }
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(async () => {
      try {
        await setDoc(
          doc(globalChatDb, 'typing', currentUser),
          {
            room: activeRoomId,
            isTyping: false,
            lastUpdated: Date.now()
          },
          { merge: true }
        );
      } catch {
        // Ignore error
      }
    }, 3000);
  };

  // Welcome View Submit
  const handleWelcomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tempUserNameInput.trim().toUpperCase();
    if (!clean) return;
    localStorage.setItem('chat-username', clean);
    setCurrentUser(clean);
    setCurrentView('lobby');
  };

  // Send Message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanText = textInput.trim();
    if (!cleanText || !currentUser || !activeRoomId) return;

    setTextInput('');

    // If Editing
    if (editingMsgId) {
      const msgIdToEdit = editingMsgId;
      setEditingMsgId(null);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgIdToEdit ? { ...m, text: cleanText, editedAt: new Date() } : m
        )
      );
      try {
        await updateDoc(doc(globalChatDb, 'messages', msgIdToEdit), {
          text: cleanText,
          editedAt: serverTimestamp()
        });
      } catch (err) {
        console.warn('Edit error:', err);
      }
      return;
    }

    // Normal Send
    try {
      const payload: any = {
        room: activeRoomId,
        sender: currentUser,
        text: cleanText,
        createdAt: serverTimestamp()
      };
      if (replyTo) {
        payload.replyTo = {
          id: replyTo.id,
          sender: replyTo.sender,
          text: replyTo.text
        };
      }
      await addDoc(collection(globalChatDb, 'messages'), payload);
      setReplyTo(null);

      // Reset typing
      await setDoc(
        doc(globalChatDb, 'typing', currentUser),
        { room: activeRoomId, isTyping: false },
        { merge: true }
      );
    } catch (err) {
      console.warn('Send error:', err);
    }
  };

  // Upload Photo
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser || !activeRoomId) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      if (!base64) return;
      try {
        await addDoc(collection(globalChatDb, 'messages'), {
          room: activeRoomId,
          sender: currentUser,
          image: base64,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        console.warn('Image send error:', err);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Audio Note Recording
  const startRecordingAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async (ev) => {
          const b64 = ev.target?.result as string;
          if (b64 && currentUser && activeRoomId) {
            await addDoc(collection(globalChatDb, 'messages'), {
              room: activeRoomId,
              sender: currentUser,
              audio: b64,
              createdAt: serverTimestamp()
            });
          }
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecordingAudio(true);
    } catch {
      alert('Microphone access denied or unavailable.');
    }
  };

  const stopRecordingAudio = () => {
    if (mediaRecorderRef.current && isRecordingAudio) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
    }
  };

  // Create New Room
  const handleCreateRoom = async () => {
    const cleanName = newRoomName.trim();
    if (!cleanName || !currentUser) return;
    try {
      await addDoc(collection(globalChatDb, 'rooms'), {
        name: cleanName,
        isPrivate: newRoomIsPrivate,
        password: newRoomIsPrivate ? newRoomPass.trim() : '',
        createdBy: currentUser,
        createdAt: serverTimestamp()
      });
      setCreateRoomModalOpen(false);
      setNewRoomName('');
      setNewRoomPass('');
      setNewRoomIsPrivate(false);
    } catch (err) {
      console.warn('Create room error:', err);
    }
  };

  // Attempt enter room
  const attemptEnterRoom = (room: { id: string; name: string; isPrivate?: boolean; password?: string }) => {
    if (room.isPrivate && room.password) {
      setPendingJoinRoom(room as GlobalChatRoom);
      setJoinPasswordInput('');
      setPasswordModalOpen(true);
      return;
    }
    setActiveRoomId(room.id);
    setActiveRoomName(room.name);
    setCurrentView('chat');
  };

  const handleSubmitJoinPass = () => {
    if (!pendingJoinRoom) return;
    if (joinPasswordInput.trim() === pendingJoinRoom.password) {
      setPasswordModalOpen(false);
      setActiveRoomId(pendingJoinRoom.id);
      setActiveRoomName(pendingJoinRoom.name);
      setCurrentView('chat');
    } else {
      alert('Incorrect Security Key for this channel.');
    }
  };

  // Start direct secure 1-on-1 inbox
  const handleStartSecureInbox = async (targetUsername: string) => {
    const cleanTarget = targetUsername.trim().toUpperCase();
    if (!cleanTarget || cleanTarget === currentUser) return;

    const roomId = [currentUser, cleanTarget].sort().join('_inbox_');
    try {
      await setDoc(
        doc(globalChatDb, 'rooms', roomId),
        {
          name: `Inbox: ${cleanTarget}`,
          isPrivate: true,
          isInbox: true,
          participants: [currentUser, cleanTarget],
          createdBy: currentUser,
          createdAt: serverTimestamp()
        },
        { merge: true }
      );
      setActiveRoomId(roomId);
      setActiveRoomName(`Inbox: ${cleanTarget}`);
      setCurrentView('chat');
    } catch (err) {
      console.warn('Inbox error:', err);
    }
  };

  // Delete message
  const handleDeleteMessage = async (forEveryone: boolean) => {
    if (!selectedMessage) return;
    const idToDelete = selectedMessage.id;
    setActionSheetOpen(false);
    setSelectedMessage(null);

    // Optimistic local UI removal
    setMessages((prev) => prev.filter((m) => m.id !== idToDelete));

    if (forEveryone) {
      try {
        await deleteDoc(doc(globalChatDb, 'messages', idToDelete));
      } catch (err) {
        console.warn('Delete error:', err);
      }
    } else {
      const hidden: string[] = JSON.parse(
        localStorage.getItem(`hidden_${activeRoomId}`) || '[]'
      );
      hidden.push(idToDelete);
      localStorage.setItem(`hidden_${activeRoomId}`, JSON.stringify(hidden));
    }
  };

  // React to message in Global Chat
  const handleReactToMessage = async (msgId: string, emoji: string) => {
    if (!currentUser || !activeRoomId) return;

    let target = messages.find((m) => m.id === msgId);
    if (!target) return;

    const currentReactions: Record<string, string[]> = { ...(target.reactions || {}) };
    const userList: string[] = currentReactions[emoji] || [];

    if (userList.includes(currentUser)) {
      currentReactions[emoji] = userList.filter((id) => id !== currentUser);
      if (currentReactions[emoji].length === 0) delete currentReactions[emoji];
    } else {
      currentReactions[emoji] = [...userList, currentUser];
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, reactions: currentReactions } : m))
    );

    try {
      await updateDoc(doc(globalChatDb, 'messages', msgId), {
        reactions: currentReactions
      });
    } catch (err) {
      console.warn('Sync reaction error:', err);
    }
  };

  // Clear device history
  const handleClearHistory = () => {
    setConfirmModal({
      open: true,
      title: 'Clear Device History',
      description: 'Wipe all room messages locally on this device?',
      onConfirm: () => {
        localStorage.setItem(`deleted_at_${activeRoomId}`, String(Date.now()));
        setMessages([]);
        setConfirmModal((prev) => ({ ...prev, open: false }));
      }
    });
  };

  // Start Group Call (Jitsi Meet)
  const handleStartGroupCall = async () => {
    if (!currentUser || !activeRoomId) return;
    try {
      await addDoc(collection(globalChatDb, 'messages'), {
        room: activeRoomId,
        sender: currentUser,
        text: `${currentUser} started a secure Group Call. Tap to join!`,
        isCall: true,
        createdAt: serverTimestamp()
      });
      setActiveJitsiRoom(activeRoomId);
    } catch (err) {
      console.warn('Call start error:', err);
    }
  };

  // Long press detection for Action Sheet
  const handleMessageTouchStart = (m: GlobalChatMessage, e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);

    longPressTimerRef.current = setTimeout(() => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(40);
        } catch {}
      }
      setSelectedMessage(m);
      setActionSheetOpen(true);
      longPressTimerRef.current = null;
    }, 420);
  };

  const handleMessageTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartRef.current.y);
    if (dx > 10 || dy > 10) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchStartRef.current = null;
    }
  };

  const handleMessageTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  };

  // Filtered rooms in Lobby
  const filteredRooms = rooms.filter((r) =>
    r.name.toLowerCase().includes(roomSearchTerm.toLowerCase())
  );

  return (
    <div
      className={`h-[100dvh] w-screen flex flex-col font-sans transition-colors duration-300 overflow-hidden select-none fixed inset-0 ${
        isDarkMode ? 'dark bg-[#010409] text-white' : 'bg-slate-100 text-slate-900'
      }`}
      style={
        {
          '--primary': '#0084ff',
          '--gradient': COLOR_THEMES[themeColor] || COLOR_THEMES.default,
          '--texture': TEXTURES[textureKey]?.url || 'none',
          '--tex-blend': TEXTURES[textureKey]?.blend || 'normal'
        } as React.CSSProperties
      }
    >
      {/* Sleek Top Universal Switcher Bar with Back Button to ChatFlayer */}
      <header className="h-10 sm:h-11 bg-black text-white px-2.5 sm:px-4 flex items-center justify-between border-b border-white/10 shrink-0 z-40">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          <button
            type="button"
            onClick={onReturnToChatFlare}
            className="flex items-center space-x-1 sm:space-x-1.5 px-2 sm:px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors shrink-0"
            title="Return to ChatFlayer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline text-[11px]">Back to</span>
            <span className="text-emerald-400 font-extrabold text-[11px]">ChatFlayer</span>
          </button>

          <div className="h-3.5 w-[1px] bg-white/20 shrink-0" />

          {/* Brand Logo & Mode Badge */}
          <div className="flex items-center space-x-1.5 min-w-0">
            <IrfanGlobalChatMedalLogo size={20} className="shrink-0" />
            <span
              className="text-xs font-black italic tracking-wider truncate constant-logo"
              style={{ letterSpacing: '2px' }}
            >
              IRFAN GLOBALCHAT
            </span>
          </div>
        </div>

        {/* Right Info & PC Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <div className="hidden sm:flex items-center space-x-1.5 bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg">
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span className="text-[10px] font-mono text-zinc-300 truncate max-w-[110px]">
              {currentUser || 'Operative'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsDarkMode((prev) => !prev)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white"
            title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
          >
            {isDarkMode ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {/* Main Container: Full-bleed on Phone, Perfectly Proportioned Console on Desktop PC */}
      <div className="flex-1 flex justify-center items-center overflow-hidden relative w-full h-full md:p-3 lg:p-4 bg-slate-950/60 min-h-0">
        <div
          className={`w-full h-full flex flex-col relative overflow-hidden shadow-2xl bg-white dark:bg-[#0d1117] border-black/10 dark:border-white/10 transition-all duration-300 min-h-0 ${
            isDesktopExpanded
              ? 'max-w-5xl md:rounded-3xl md:border'
              : 'max-w-xl md:max-w-2xl md:rounded-3xl md:border'
          }`}
        >
          {/* ========================================================================= */}
          {/* 1. WELCOME VIEW */}
          {/* ========================================================================= */}
          {currentView === 'welcome' && (
            <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center bg-slate-50 dark:bg-[#0d1117]">
              <div className="w-full max-w-xs space-y-7 animate-in fade-in zoom-in-95">
                <div className="flex justify-center mb-2">
                  <IrfanGlobalChatMedalLogo size={84} />
                </div>
                <div>
                  <h1 className="constant-logo text-3xl font-black italic tracking-widest">
                    GLOBALCHAT
                  </h1>
                  <p className="text-xs font-bold opacity-50 uppercase tracking-widest mt-1 text-slate-500 dark:text-slate-400">
                    Neural Secure Mesh Network
                  </p>
                </div>
                <form onSubmit={handleWelcomeSubmit} className="space-y-4">
                  <input
                    type="text"
                    value={tempUserNameInput}
                    onChange={(e) => setTempUserNameInput(e.target.value)}
                    placeholder="ENTER CODENAME"
                    className="w-full bg-slate-100 dark:bg-white/5 p-4 rounded-2xl font-black text-center text-sm outline-none uppercase tracking-wider text-slate-900 dark:text-white border border-slate-300 dark:border-white/10 focus:border-blue-500"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="w-full py-4 rounded-2xl text-white font-black text-sm uppercase shadow-xl hover:opacity-90 active:scale-95 transition-all"
                    style={{ background: COLOR_THEMES[themeColor] || COLOR_THEMES.default }}
                  >
                    INITIALIZE ACCESS
                  </button>
                  <button
                    type="button"
                    onClick={onReturnToChatFlare}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-bold transition flex items-center justify-center gap-1.5 py-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Return to ChatFlayer</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. LOBBY VIEW */}
          {/* ========================================================================= */}
          {currentView === 'lobby' && (
            <div className="h-full w-full flex flex-col bg-slate-50 dark:bg-[#0d1117] overflow-hidden">
              {/* Lobby Header */}
              <div className="p-5 sm:p-6 pb-4 bg-white dark:bg-[#0d1117] border-b border-black/5 dark:border-white/5 shrink-0">
                <div className="flex justify-between items-center mb-5">
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-white shadow-md cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                      style={{ background: COLOR_THEMES[themeColor] || COLOR_THEMES.default }}
                      onClick={onReturnToChatFlare}
                      title="Return to ChatFlayer"
                    >
                      G
                    </div>
                    <div>
                      <h2
                        className="text-2xl sm:text-3xl font-black italic tracking-tighter text-slate-900 dark:text-white"
                        style={{ fontFamily: "'Orbitron', sans-serif" }}
                      >
                        LOBBY
                      </h2>
                      <p className="text-[10px] font-bold opacity-50 uppercase tracking-widest text-slate-500 dark:text-slate-400">
                        Operative: {currentUser || 'Unknown'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsDarkMode((prev) => !prev)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-xs transition"
                      title={isDarkMode ? 'Light Mode' : 'Dark Mode'}
                    >
                      {isDarkMode ? '☀️' : '🌙'}
                    </button>
                    <button
                      type="button"
                      onClick={onReturnToChatFlare}
                      className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-500/20 transition"
                      title="Return to ChatFlayer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline text-[11px]">ChatFlayer</span>
                    </button>
                    <div
                      className="w-9 h-9 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center font-black text-xs border border-blue-500/20 shadow-xs shrink-0"
                      title={`Active: ${currentUser}`}
                    >
                      {currentUser ? currentUser.charAt(0).toUpperCase() : '?'}
                    </div>
                  </div>
                </div>

                {/* Search Frequencies & Secure Inbox Button */}
                <div className="space-y-2.5">
                  <div className="flex items-center bg-slate-100 dark:bg-white/5 px-3 py-2.5 rounded-2xl border border-black/5 dark:border-white/5">
                    <Search className="w-4 h-4 opacity-40 mr-2 text-slate-400" />
                    <input
                      type="text"
                      value={roomSearchTerm}
                      onChange={(e) => setRoomSearchTerm(e.target.value)}
                      placeholder="Search frequencies..."
                      className="w-full bg-transparent font-bold text-xs outline-none text-slate-900 dark:text-white placeholder:opacity-50"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const target = prompt('Enter the exact operative codename to establish an encrypted inbox:');
                      if (target) handleStartSecureInbox(target);
                    }}
                    className="w-full bg-blue-500/10 text-blue-600 dark:text-blue-400 p-3 rounded-2xl font-black text-xs outline-none border border-blue-500/20 hover:bg-blue-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4" />
                    <span>START SECURE INBOX</span>
                  </button>
                </div>
              </div>

              {/* Room List */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
                {/* Default Common Channel (Always available) */}
                <div
                  onClick={() =>
                    attemptEnterRoom({ id: 'common', name: 'Common Channel', isPrivate: false })
                  }
                  className="flex items-center justify-between p-3.5 bg-white dark:bg-white/5 hover:bg-blue-500/10 dark:hover:bg-blue-500/10 rounded-2xl border border-black/5 dark:border-white/10 cursor-pointer transition-all hover:scale-[1.01] shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                      <Globe className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        Common Channel
                      </span>
                      <span className="text-[9px] opacity-50 uppercase text-slate-500 dark:text-slate-400">
                        Public Frequency · Default
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-black uppercase text-blue-500 bg-blue-500/10 px-2 py-0.5 rounded-md">
                    Open
                  </span>
                </div>

                {/* Dynamic Firestore Rooms */}
                {filteredRooms.map((r) => {
                  const isInbox = r.isInbox;
                  let displayName = r.name;
                  if (isInbox && r.participants) {
                    const other = r.participants.find((p) => p !== currentUser) || currentUser;
                    displayName = `Inbox: ${other}`;
                  }

                  return (
                    <div
                      key={r.id}
                      onClick={() => attemptEnterRoom(r)}
                      className="flex items-center justify-between p-3.5 bg-white dark:bg-white/5 hover:bg-blue-500/10 dark:hover:bg-blue-500/10 rounded-2xl border border-black/5 dark:border-white/10 cursor-pointer transition-all hover:scale-[1.01] shadow-2xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            isInbox
                              ? 'bg-blue-500/10 text-blue-500'
                              : r.isPrivate
                              ? 'bg-red-500/10 text-red-500'
                              : 'bg-emerald-500/10 text-emerald-500'
                          }`}
                        >
                          {isInbox ? (
                            <Shield className="w-5 h-5" />
                          ) : r.isPrivate ? (
                            <Lock className="w-5 h-5" />
                          ) : (
                            <Radio className="w-5 h-5" />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {displayName}
                          </span>
                          <span className="text-[9px] opacity-50 uppercase text-slate-500 dark:text-slate-400">
                            {isInbox
                              ? 'Direct Encrypted Inbox'
                              : r.isPrivate
                              ? 'Restricted Channel'
                              : 'Public Frequency'}{' '}
                            · by {r.createdBy || 'Unknown'}
                          </span>
                        </div>
                      </div>

                      {r.isPrivate && (
                        <span className="text-[10px] font-bold text-red-500 bg-red-500/10 px-2 py-0.5 rounded-md">
                          Key Req
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Floating Action Button (+) to deploy room */}
              <button
                type="button"
                onClick={() => setCreateRoomModalOpen(true)}
                className="absolute bottom-6 right-6 w-14 h-14 rounded-full text-white flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-transform z-20 cursor-pointer"
                style={{ background: COLOR_THEMES[themeColor] || COLOR_THEMES.default }}
                title="Deploy New Frequency"
              >
                <span className="text-2xl font-light">+</span>
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 3. CHAT VIEW (Original Authentic UI Restored & Optimized)                  */}
          {/* ========================================================================= */}
          {currentView === 'chat' && (
            <div className="h-full w-full flex flex-col relative overflow-hidden bg-slate-50 dark:bg-[#0d1117]">
              {/* Settings / Control Center Drawer (System Override) */}
              {isSettingsOpen && (
                <div className="absolute inset-0 bg-[#0d1117] text-white z-50 flex flex-col overflow-y-auto animate-in slide-in-from-bottom duration-300">
                  <div className="p-5 flex justify-between items-center border-b border-white/10 sticky top-0 bg-[#0d1117] z-10">
                    <h2 className="text-xl font-black italic tracking-wider constant-logo">
                      SYSTEM OVERRIDE
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(false)}
                      className="text-xl font-bold p-2 hover:scale-110 transition-transform"
                      aria-label="Close control center"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-5 sm:p-6 space-y-6 overflow-y-auto max-h-[calc(100vh-80px)]">
                    {/* Atmosphere Palette */}
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block mb-2">
                        Atmosphere Palette
                      </span>
                      <div className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar">
                        {Object.keys(COLOR_THEMES).map((key) => (
                          <div
                            key={key}
                            onClick={() => setThemeColor(key)}
                            className={`theme-dot ${themeColor === key ? 'ring-2 ring-white scale-110' : ''}`}
                            style={{ background: COLOR_THEMES[key] }}
                            title={key}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Surface Texture Overlay */}
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block mb-2">
                        Surface Texture Overlay
                      </span>
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                        {Object.keys(TEXTURES).map((key) => (
                          <div
                            key={key}
                            onClick={() => setTextureKey(key)}
                            className={`h-12 rounded-xl border border-white/10 flex items-center justify-center text-[10px] font-black uppercase cursor-pointer hover:scale-105 transition-all p-1 text-center ${
                              textureKey === key
                                ? 'bg-blue-600 text-white border-blue-400'
                                : 'bg-white/5 text-zinc-300'
                            }`}
                            style={{
                              backgroundImage: TEXTURES[key]?.url !== 'none' ? TEXTURES[key]?.url : undefined
                            }}
                          >
                            <span className="bg-black/60 px-1 py-0.5 rounded">{key}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Interface Calibration */}
                    <div className="pt-4 border-t border-white/10 space-y-3.5">
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block">
                        Interface Calibration
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Theme Mode</span>
                        <div className="flex bg-white/10 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => setIsDarkMode(false)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                              !isDarkMode ? 'bg-white text-black shadow-xs' : 'text-white'
                            }`}
                          >
                            Light
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsDarkMode(true)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                              isDarkMode ? 'bg-blue-600 text-white shadow-xs' : 'text-white'
                            }`}
                          >
                            Dark
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Sound Feedback (Chime)</span>
                        <button
                          type="button"
                          onClick={() => playNotify()}
                          className="px-3 py-1 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-emerald-400"
                        >
                          TEST CHIME
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Group Call Channel</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSettingsOpen(false);
                            handleStartGroupCall();
                          }}
                          className="px-3 py-1 rounded-xl text-xs font-bold bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/50"
                        >
                          LAUNCH CALL
                        </button>
                      </div>
                    </div>

                    {/* Active Operatives */}
                    <div className="pt-4 border-t border-white/10">
                      <span className="text-[10px] font-black uppercase tracking-wider opacity-60 block mb-2">
                        Active Operatives ({activeMembers.length})
                      </span>
                      <div className="space-y-2 mt-2 max-h-48 overflow-y-auto">
                        {activeMembers.map((m) => (
                          <div
                            key={m}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10"
                          >
                            <span className="text-xs font-bold">{m}</span>
                            {m !== currentUser && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsSettingsOpen(false);
                                  handleStartSecureInbox(m);
                                }}
                                className="text-[10px] font-black uppercase bg-blue-600 px-2.5 py-1 rounded-lg text-white"
                              >
                                Inbox
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Chat View Header — Exact Original Styling with High Legibility */}
              <div
                className="p-4 sm:p-5 text-white shrink-0 shadow-lg relative"
                style={{
                  background: COLOR_THEMES[themeColor] || COLOR_THEMES.default,
                  backgroundImage: `${TEXTURES[textureKey]?.url || 'none'}, ${
                    COLOR_THEMES[themeColor] || COLOR_THEMES.default
                  }`,
                  backgroundBlendMode: (TEXTURES[textureKey]?.blend || 'normal') as any
                }}
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setCurrentView('lobby')}
                        className="p-1 -ml-1 rounded-lg bg-black/20 hover:bg-black/40 text-white shrink-0"
                        title="Back to Lobby"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <h1 className="constant-logo text-2xl sm:text-3xl font-black italic">
                        IRFAN
                      </h1>
                    </div>

                    {/* Status badge: Pulsing green or blue typing */}
                    <div id="status-container" className="mt-1 flex items-center h-[28px]">
                      {isSomeoneTyping ? (
                        <div className="status-pill bg-blue-600/80 text-white animate-pulse">
                          <span className="truncate">Someone is typing...</span>
                        </div>
                      ) : (
                        <div className="status-pill">
                          <div className="pulse-dot" />
                          <span className="truncate">ONLINE</span>
                        </div>
                      )}
                    </div>

                    <span className="text-[9px] font-bold opacity-70 bg-black/20 px-2 py-0.5 rounded uppercase mt-1 inline-block">
                      Room: {activeRoomName}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="bg-white/20 px-3 py-1 rounded-full text-[9px] font-black">
                      {activeMembers.length} ACTIVE
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentView('lobby')}
                      className="text-[9px] font-black opacity-80 uppercase hover:text-white transition-colors flex items-center gap-1 bg-black/20 px-2 py-1 rounded"
                      title="Back to Lobby"
                    >
                      <ChevronLeft className="w-3 h-3" />
                      Back to Lobby
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleStartGroupCall}
                        className="text-[9px] font-black text-emerald-200 uppercase hover:text-white transition-colors flex items-center gap-1 bg-black/30 px-2 py-1 rounded"
                        title="Group Call"
                      >
                        <PhoneCall className="w-2.5 h-2.5" />
                        <span>Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearHistory}
                        className="text-[9px] font-black text-red-100 uppercase hover:text-red-400 transition-colors bg-black/30 px-2 py-1 rounded"
                        title="Clear Device History"
                      >
                        Clear Device
                      </button>
                    </div>
                  </div>
                </div>

                {/* Search word filter inside messages + Settings button */}
                <div className="mt-4 sm:mt-5 flex items-center bg-white/20 rounded-xl px-3.5 py-2 sm:py-2.5 backdrop-blur-md">
                  <Search className="w-4 h-4 opacity-70 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search word in room..."
                    className="bg-transparent border-none text-xs outline-none w-full text-white placeholder:text-white/60 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="shrink-0 hover:scale-110 ml-2 p-1 text-white"
                    title="System Override / Settings"
                  >
                    <Sliders className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Chat Message Window — Digital Scrollbar, Original Bubbles */}
              <div
                ref={chatWindowRef}
                className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 scroll-smooth"
              >
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 p-8">
                    <IrfanGlobalChatMedalLogo size={48} className="opacity-30 mb-2" />
                    <p className="text-xs font-bold">Frequency initialized and secure.</p>
                    <p className="text-[10px] opacity-60 mt-1">Transmit the first message below.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender === currentUser;
                    const senderDisplay = nicknames[m.sender] || m.sender;
                    const isMatch =
                      !searchQuery.trim() ||
                      (m.text && m.text.toLowerCase().includes(searchQuery.toLowerCase()));
                    const isCallCard = m.isCall;

                    return (
                      <div
                        key={m.id}
                        id={`msg-${m.id}`}
                        onTouchStart={(e) => handleMessageTouchStart(m, e)}
                        onTouchMove={handleMessageTouchMove}
                        onTouchEnd={handleMessageTouchEnd}
                        onTouchCancel={handleMessageTouchEnd}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setSelectedMessage(m);
                          setActionSheetOpen(true);
                        }}
                        className={`msg-container flex flex-col ${
                          isMe ? 'items-end' : 'items-start'
                        } w-full ${!isMatch ? 'msg-blurred' : ''}`}
                      >
                        {/* Group Call Message Card */}
                        {isCallCard ? (
                          <div
                            onClick={() => setActiveJitsiRoom(activeRoomId)}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-2xl cursor-pointer hover:scale-105 transition-transform my-1"
                          >
                            <PhoneCall className="w-4 h-4" />
                            <span className="text-xs font-bold">
                              Group Call Started by {senderDisplay} (Tap to Join)
                            </span>
                          </div>
                        ) : (
                          <>
                            {/* Sender Label */}
                            <span className="text-[10px] font-bold text-slate-500 mb-1 px-2 uppercase">
                              {senderDisplay}
                            </span>

                            {/* Bubble */}
                            <div
                              onClick={() => {
                                setSelectedMessage(m);
                                setActionSheetOpen(true);
                              }}
                              className={`b-box ${isMe ? 'bubble-me' : 'bubble-them'} max-w-[85%] sm:max-w-[480px]`}
                            >
                              {/* Quoted Reply Block */}
                              {m.replyTo && (
                                <div
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    const el = document.getElementById(`msg-${m.replyTo?.id}`);
                                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }}
                                  className="reply-box cursor-pointer"
                                >
                                  <span className="block text-[9px] font-black uppercase text-blue-400">
                                    {nicknames[m.replyTo.sender] || m.replyTo.sender}
                                  </span>
                                  <p className="line-clamp-1 text-[11px] font-medium">
                                    {m.replyTo.text}
                                  </p>
                                </div>
                              )}

                              {/* Audio voice note */}
                              {m.audio && (
                                <audio
                                  controls
                                  src={m.audio}
                                  className="mb-2 max-w-[220px] h-8"
                                />
                              )}

                              {/* Photo transmission */}
                              {m.image && (
                                <img
                                  src={m.image}
                                  alt="Media transmission"
                                  className="rounded-xl max-w-full mb-1 shadow-md"
                                />
                              )}

                              {/* Text Message */}
                              {m.text && (
                                <p className="b-text" data-raw={m.text}>
                                  {m.text}
                                </p>
                              )}

                              {/* Metadata & Blue Read Receipts */}
                              <div className="msg-meta">
                                <span className="time-text">
                                  {m.editedAt && '(edited) '}
                                  {m.createdAt?.toMillis
                                    ? new Date(m.createdAt.toMillis()).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })
                                    : 'Sending'}
                                </span>
                                {isMe && (
                                  <span className="read-receipt">
                                    <svg
                                      className="w-3 h-3 tick-blue"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="3"
                                        d="M5 13l4 4L19 7m-12 10l4 4L21 11"
                                      />
                                    </svg>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Reaction Badges */}
                            {m.reactions && Object.keys(m.reactions).length > 0 && (
                              <div
                                className={`flex flex-wrap gap-1 mt-1 ${
                                  isMe ? 'justify-end mr-1' : 'justify-start ml-1'
                                }`}
                              >
                                {Object.entries(m.reactions).map(([emoji, senders]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      handleReactToMessage(m.id, emoji);
                                    }}
                                    className={`text-[11px] px-2 py-0.5 rounded-full flex items-center space-x-1 shadow-xs border transition ${
                                      senders.includes(currentUser)
                                        ? 'bg-blue-500/20 text-blue-400 border-blue-500/40 font-bold'
                                        : 'bg-black/20 dark:bg-white/10 text-slate-300 border-white/10'
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    {senders.length > 1 && (
                                      <span className="text-[10px] opacity-80 tabular-nums">
                                        {senders.length}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom Input Area — Authentic Input-Grey Styling */}
              <div className="bg-white dark:bg-[#161b22] border-t border-black/5 dark:border-white/10 shrink-0 relative pb-[max(0.25rem,env(safe-area-inset-bottom))] w-full max-w-full overflow-hidden box-border">
                {/* Reply Preview Bar */}
                {replyTo && (
                  <div className="px-4 py-2 bg-slate-100 dark:bg-white/5 border-b border-black/5 dark:border-white/10 flex items-center justify-between">
                    <div className="border-l-3 border-blue-500 pl-2">
                      <span className="block text-[9px] font-black text-blue-500 uppercase">
                        Replying to {nicknames[replyTo.sender] || replyTo.sender}
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                        {replyTo.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="p-1 text-slate-400 hover:text-white font-black"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Quick Emoji Strip */}
                {showEmojiPicker && (
                  <div className="p-2.5 bg-slate-50 dark:bg-[#0d1117] border-b border-black/5 dark:border-white/10 grid grid-cols-10 gap-1 animate-in slide-in-from-bottom-2">
                    {COMMON_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          setTextInput((prev) => prev + emoji);
                          handleTypingBroadcast(textInput + emoji);
                        }}
                        className="text-xl p-1 hover:scale-125 transition-transform"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {/* Editing Message Indicator */}
                {editingMsgId && (
                  <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between text-xs text-amber-500 dark:text-amber-400">
                    <div className="flex items-center space-x-2 truncate">
                      <Edit2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-bold uppercase tracking-wider text-[10px]">Editing:</span>
                      <span className="truncate opacity-80">{textInput}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(null);
                        setTextInput('');
                      }}
                      className="p-1 text-slate-400 hover:text-white font-black"
                      title="Cancel Edit"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Form Input — Original .input-grey Pill */}
                <div className="p-2 sm:p-4 bg-white dark:bg-[#161b22] w-full max-w-full box-border">
                  <form
                    onSubmit={handleSendMessage}
                    className="flex items-center gap-1.5 sm:gap-2 input-grey rounded-[24px] p-1.5 sm:p-2 pl-2 sm:pl-3 pr-1.5 sm:pr-2 w-full max-w-full box-border overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((prev) => !prev)}
                      className="text-xl sm:text-2xl px-0.5 sm:px-1 hover:scale-110 transition-transform shrink-0"
                      title="Emojis"
                    >
                      😊
                    </button>

                    <div className="flex items-center gap-1 sm:gap-1.5 border-l border-white/30 pl-1.5 sm:pl-2 shrink-0">
                      <label className="cursor-pointer text-white/80 hover:text-white p-0.5" title="Attach Image">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                        <Paperclip className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </label>

                      {/* Mic Button */}
                      <button
                        type="button"
                        onClick={isRecordingAudio ? stopRecordingAudio : startRecordingAudio}
                        className={`p-0.5 transition-colors ${
                          isRecordingAudio ? 'text-red-400 animate-pulse' : 'text-white/80 hover:text-white'
                        }`}
                        title={isRecordingAudio ? 'Stop Recording' : 'Hold/Tap to Record Audio'}
                      >
                        <Mic className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => handleTypingBroadcast(e.target.value)}
                      placeholder="Type..."
                      autoComplete="off"
                      className="flex-1 min-w-0 w-0 bg-transparent border-none text-sm sm:text-[15px] font-bold outline-none text-white placeholder:text-white/60 px-1"
                    />

                    <button
                      type="submit"
                      className="text-white w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-transform shrink-0 ml-auto"
                      style={{ background: COLOR_THEMES[themeColor] || COLOR_THEMES.default }}
                      title="Send Transmission"
                    >
                      <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-0.5" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* ACTION SHEET (Sliding bottom sheet on message click / long press)          */}
          {/* ========================================================================= */}
          {actionSheetOpen && selectedMessage && (
            <div
              onClick={() => setActionSheetOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[3000] flex items-end justify-center p-0 animate-in fade-in"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg bg-white dark:bg-[#161b22] text-slate-900 dark:text-white rounded-t-3xl p-5 border-t border-white/10 shadow-2xl space-y-2 animate-in slide-in-from-bottom duration-250 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              >
                <div className="w-12 h-1 bg-slate-300 dark:bg-white/20 rounded-full mx-auto mb-4" />

                {/* Floating Reaction Bar */}
                <div className="flex items-center justify-around bg-slate-100 dark:bg-white/5 rounded-2xl p-2 mb-3">
                  {['❤️', '👍', '😂', '😮', '😢', '🔥', '🎉'].map((emoji) => {
                    const hasReacted = selectedMessage.reactions?.[emoji]?.includes(currentUser);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          handleReactToMessage(selectedMessage.id, emoji);
                          setActionSheetOpen(false);
                        }}
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-2xl hover:scale-125 active:scale-95 transition ${
                          hasReacted ? 'bg-blue-500/20 ring-2 ring-blue-500' : ''
                        }`}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1 font-bold text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo({
                        id: selectedMessage.id,
                        sender: selectedMessage.sender,
                        text: selectedMessage.text || 'Media Transmission'
                      });
                      setActionSheetOpen(false);
                    }}
                    className="w-full flex items-center gap-3 p-3.5 rounded-xl font-bold text-sm text-blue-600 dark:text-blue-400 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <CornerUpLeft className="w-4 h-4" /> Reply
                  </button>

                  {selectedMessage.text && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(selectedMessage.text || '');
                        setActionSheetOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl font-bold text-sm text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Copy className="w-4 h-4" /> Copy Text
                    </button>
                  )}

                  {selectedMessage.sender === currentUser && selectedMessage.text && (
                    <button
                      type="button"
                      onClick={() => {
                        setTextInput(selectedMessage.text || '');
                        setEditingMsgId(selectedMessage.id);
                        setActionSheetOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl font-bold text-sm text-blue-500 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Edit2 className="w-4 h-4" /> Edit Message
                    </button>
                  )}

                  {selectedMessage.sender === currentUser && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMessage(true)}
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl font-bold text-sm text-red-500 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Trash2 className="w-4 h-4" /> Delete for Everyone
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteMessage(false)}
                    className="w-full flex items-center gap-3 p-3.5 rounded-xl font-bold text-sm text-red-400 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <Trash2 className="w-4 h-4" /> Delete for Me
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* CREATE ROOM MODAL                                                         */}
          {/* ========================================================================= */}
          {createRoomModalOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[3000] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#161b22] text-slate-900 dark:text-white p-6 rounded-3xl max-w-sm w-full shadow-2xl border border-white/10 space-y-4">
                <h3 className="text-xl font-black italic tracking-wide">DEPLOY NEW ROOM</h3>
                <div>
                  <label className="text-[10px] font-black uppercase opacity-60 block mb-1">
                    Room Codename
                  </label>
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="ex: Headquarters"
                    className="w-full bg-slate-100 dark:bg-white/5 p-3 rounded-xl font-bold text-sm outline-none border border-transparent focus:border-blue-500 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center justify-between bg-slate-50 dark:bg-white/5 p-3 rounded-xl">
                  <span className="text-xs font-bold">Private Channel?</span>
                  <input
                    type="checkbox"
                    checked={newRoomIsPrivate}
                    onChange={(e) => setNewRoomIsPrivate(e.target.checked)}
                    className="w-5 h-5 accent-blue-600"
                  />
                </div>

                {newRoomIsPrivate && (
                  <div>
                    <label className="text-[10px] font-black uppercase opacity-60 block mb-1">
                      Security Key
                    </label>
                    <div className="relative">
                      <input
                        type={showNewRoomPass ? 'text' : 'password'}
                        value={newRoomPass}
                        onChange={(e) => setNewRoomPass(e.target.value)}
                        placeholder="••••"
                        className="w-full bg-slate-100 dark:bg-white/5 p-3 rounded-xl font-bold text-sm outline-none text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewRoomPass((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-blue-500 uppercase"
                      >
                        {showNewRoomPass ? 'HIDE' : 'SHOW'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateRoomModalOpen(false)}
                    className="flex-1 py-3 font-bold bg-slate-100 dark:bg-white/10 rounded-2xl text-[10px] uppercase text-slate-700 dark:text-white"
                  >
                    Abort
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    className="flex-1 py-3 font-bold bg-blue-600 rounded-2xl text-white uppercase text-[10px] hover:bg-blue-700 shadow-md"
                  >
                    Initialize
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PASSWORD UNLOCK MODAL                                                     */}
          {/* ========================================================================= */}
          {passwordModalOpen && pendingJoinRoom && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[3000] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#161b22] text-slate-900 dark:text-white p-6 rounded-3xl max-w-sm w-full text-center shadow-2xl border border-white/10">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-950/40 text-red-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-black">RESTRICTED ACCESS</h3>
                <p className="text-slate-400 text-xs font-bold mb-4">
                  Authentication Required for {pendingJoinRoom.name}
                </p>

                <div className="relative mb-5">
                  <input
                    type={showJoinPass ? 'text' : 'password'}
                    value={joinPasswordInput}
                    onChange={(e) => setJoinPasswordInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSubmitJoinPass()}
                    placeholder="Enter Security Key"
                    className="w-full bg-slate-100 dark:bg-white/5 p-3 rounded-xl font-bold text-sm outline-none text-center text-slate-900 dark:text-white"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowJoinPass((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-blue-500 uppercase"
                  >
                    {showJoinPass ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(false)}
                    className="flex-1 py-3 font-bold bg-slate-100 dark:bg-white/10 rounded-xl text-[10px] uppercase text-slate-700 dark:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitJoinPass}
                    className="flex-1 py-3 font-bold bg-black dark:bg-white text-white dark:text-black rounded-xl text-[10px] uppercase shadow-md"
                  >
                    Unlock
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* CONFIRM ACTION MODAL                                                      */}
          {/* ========================================================================= */}
          {confirmModal.open && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[3000] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#161b22] text-slate-900 dark:text-white p-6 rounded-3xl max-w-sm w-full text-center shadow-2xl border border-white/10">
                <h3 className="text-lg font-black mb-1">{confirmModal.title}</h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold leading-relaxed mb-6">
                  {confirmModal.description}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
                    className="flex-1 py-3 font-bold bg-slate-100 dark:bg-white/10 rounded-2xl text-[10px] uppercase text-slate-700 dark:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmModal.onConfirm}
                    className="flex-1 py-3 font-bold bg-red-600 rounded-2xl text-white uppercase text-[10px] hover:bg-red-700 shadow-md"
                  >
                    Proceed
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* INCOMING CALL OVERLAY                                                     */}
          {/* ========================================================================= */}
          {incomingCallData && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[4000] flex items-center justify-center p-4">
              <div className="bg-[#0d1117] p-8 rounded-3xl text-center border border-white/10 shadow-2xl max-w-sm w-full">
                <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                  <PhoneCall className="w-10 h-10 text-emerald-400" />
                </div>
                <h3 className="text-xl font-black text-white mb-2 uppercase">
                  Group Call Incoming
                </h3>
                <p className="text-slate-400 font-bold text-sm mb-8">
                  Operative: {incomingCallData.caller} in {incomingCallData.room}
                </p>
                <div className="flex gap-4 justify-center">
                  <button
                    type="button"
                    onClick={() => setIncomingCallData(null)}
                    className="w-14 h-14 bg-red-500 rounded-full flex items-center justify-center text-white hover:bg-red-600 transition-colors shadow-lg shadow-red-500/30"
                    title="Reject"
                  >
                    <X className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const r = incomingCallData.room;
                      setIncomingCallData(null);
                      setActiveJitsiRoom(r);
                    }}
                    className="w-14 h-14 bg-emerald-500 rounded-full flex items-center justify-center text-white hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/30 animate-bounce"
                    title="Accept"
                  >
                    <PhoneCall className="w-6 h-6" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* JITSI GROUP CALL EMBED OVERLAY                                            */}
          {/* ========================================================================= */}
          {activeJitsiRoom && (
            <div className="fixed inset-0 z-[5000] bg-black flex flex-col">
              <div className="bg-black text-white p-3.5 flex justify-between items-center z-10 border-b border-white/10">
                <div className="flex items-center space-x-2">
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                  <h2 className="font-bold text-xs">
                    Secure Group Call Active · Room: {activeJitsiRoom}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveJitsiRoom(null)}
                  className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-xl text-xs font-black uppercase shadow-lg text-white"
                >
                  Leave Call
                </button>
              </div>
              <div className="flex-1 w-full h-full bg-zinc-950">
                <iframe
                  title="Jitsi Group Call"
                  src={`https://meet.jit.si/irfan_global_chat_${activeJitsiRoom}#userInfo.displayName="${encodeURIComponent(
                    currentUser || 'Operative'
                  )}"`}
                  allow="camera; microphone; display-capture; autoplay"
                  className="w-full h-full border-none"
                />
              </div>
            </div>
          )}

          {/* Floating App Switcher in same place as ChatFlayer (bottom-3 left-4) */}
          {currentView !== 'chat' && (
            <div className="absolute bottom-3 left-4 pointer-events-auto z-40">
              {showAppSwitcher && (
                <>
                  {/* Invisible backdrop to dismiss on click outside */}
                  <div
                    className="fixed inset-0 z-30 pointer-events-auto"
                    onClick={() => setShowAppSwitcher(false)}
                  />

                  <div className="absolute bottom-14 left-0 flex flex-col items-start gap-2.5 z-40 origin-bottom-left">
                    {/* 1. Global Chat Button (Top of the stack) */}
                    <button
                      type="button"
                      onClick={() => setShowAppSwitcher(false)}
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-zinc-950/95 dark:bg-[#121216]/95 text-white border border-amber-500/40 shadow-2xl hover:scale-105 hover:border-amber-400 active:scale-95 transition-all duration-200 backdrop-blur-xl group animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-300 ease-out cursor-pointer"
                      title="You are in IRFAN Global Chat"
                    >
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500/20 via-zinc-800 to-amber-400/20 flex items-center justify-center p-0.5 border border-amber-400/50 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
                        <IrfanGlobalChatMedalLogo size={22} />
                      </div>
                      <div className="text-left pr-1.5 min-w-[95px]">
                        <span className="block text-xs font-bold leading-tight tracking-wide text-white group-hover:text-amber-300 transition-colors">
                          Global Chat
                        </span>
                        <span className="block text-[10px] font-mono text-amber-400/90 leading-none mt-0.5">
                          Active Frequencies
                        </span>
                      </div>
                    </button>

                    {/* 2. ChatFlayer Button (Under Global Chat, above launcher button) */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAppSwitcher(false);
                        onReturnToChatFlare();
                      }}
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-zinc-950/95 dark:bg-[#121216]/95 text-white border border-zinc-700/80 shadow-2xl hover:scale-105 hover:border-zinc-500 active:scale-95 transition-all duration-200 backdrop-blur-xl group animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200 ease-out delay-75 cursor-pointer"
                      title="Switch to ChatFlayer Chats"
                    >
                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center border border-white/20 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
                        <ChatFlayerIcon size={20} variant="white" />
                      </div>
                      <div className="text-left pr-1.5 min-w-[95px]">
                        <span className="block text-xs font-bold leading-tight tracking-wide text-white group-hover:text-zinc-200 transition-colors">
                          ChatFlayer
                        </span>
                        <span className="block text-[10px] font-mono text-zinc-400 leading-none mt-0.5">
                          Encrypted Inbox
                        </span>
                      </div>
                    </button>
                  </div>
                </>
              )}

              {/* Switcher Launcher Button */}
              <button
                type="button"
                onClick={() => setShowAppSwitcher(prev => !prev)}
                className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-xl border transition-all duration-300 ease-out active:scale-95 cursor-pointer ${
                  showAppSwitcher
                    ? 'bg-black text-white dark:bg-white dark:text-black border-zinc-800 dark:border-white ring-4 ring-black/15 dark:ring-white/20 scale-105 shadow-2xl'
                    : 'bg-white text-zinc-950 dark:bg-[#16161b] dark:text-white border-zinc-200 dark:border-zinc-700 hover:scale-105 hover:shadow-2xl'
                }`}
                title="Switch App · ChatFlayer & Global Chat"
                aria-label="Switch App"
              >
                <ArrowLeftRight
                  className={`w-5 h-5 transition-transform duration-300 ease-out ${
                    showAppSwitcher ? 'rotate-180 scale-110' : 'rotate-0 hover:rotate-12'
                  }`}
                />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
