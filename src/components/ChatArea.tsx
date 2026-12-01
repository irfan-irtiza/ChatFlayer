import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Phone,
  Video as VideoIcon,
  Shield,
  Send,
  Paperclip,
  Smile,
  Sticker,
  Mic,
  Image,
  Video,
  FileText,
  X,
  Play,
  Pause,
  Download,
  Trash2,
  CheckCheck,
  ChevronLeft,
  Lock,
  Star,
  Clock,
  Sparkles,
  Globe,
  MapPin,
  ExternalLink,
  Radio,
  Wand2,
  Loader2,
  Info,
  Plus,
  Edit2,
  Eye,
  EyeOff,
  Flame,
  BarChart2,
  DollarSign,
  Calendar,
  Tv,
  ShoppingBag,
  Check,
  MessageCircle,
  Users,
  Copy,
  CameraOff,
  ShieldAlert
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { MediaType, Message, UserProfile } from '../types';
import { validateFileSize, formatFileSize, formatDuration } from '../utils/crypto';
import { ExpressionsTray } from './ExpressionsTray';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { StickerItem, GifItem } from '../data/expressionsCatalog';
import { isUserOnline, getUserActivityStatus } from '../utils/presence';

interface ChatAreaProps {
  onBackMobile?: () => void;
  onOpenSecurity: () => void;
  onToggleRightDrawer: () => void;
  onViewMedia: (url: string, type: 'image' | 'video') => void;
  onOpenBusinessHub?: () => void;
}

const EXTENDED_REACTION_EMOJIS = ['👍', '❤️', '😂', '🔥', '🎉', '😮', '😢', '👏', '🚀', '💯', '🙏', '🥰', '🤩', '🫡', '🫶', '⚡'];

export const ChatArea: React.FC<ChatAreaProps> = ({
  onBackMobile,
  onOpenSecurity,
  onToggleRightDrawer,
  onViewMedia,
  onOpenBusinessHub
}) => {
  const {
    activeChat,
    messages,
    sendMessage,
    markChatMessagesAsRead,
    editMessage,
    markViewOnceOpened,
    toggleVanishMode,
    toggleScreenshotBlock,
    selectSubChannel,
    votePoll,
    paySplitBillShare,
    rsvpEvent,
    reactToMessage,
    toggleStarMessage,
    deleteMessage,
    startVoiceCall,
    startVideoCall,
    availableUsers,
    onlineUserIds,
    isPeerTypingInActiveChat,
    transcribingMessageIds,
    transcribeMessageAudio,
    transcribeAudioDataUrl,
    setTyping
  } = useChat();
  const { currentUser } = useAuth();

  const isIrfan = useMemo(() => {
    const email = currentUser?.email?.toLowerCase().trim() || '';
    const username = currentUser?.username?.toLowerCase().trim() || '';
    return email === 'admin@chatflayer.app' || username === 'irfan';
  }, [currentUser?.email, currentUser?.username]);

  const [inputText, setInputText] = useState('');
  const [showExpressionsTray, setShowExpressionsTray] = useState(false);
  const [expressionsTab, setExpressionsTab] = useState<'emojis' | 'gifs' | 'stickers'>('emojis');
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDictatingToText, setIsDictatingToText] = useState(false);
  const [showHeroBanner, setShowHeroBanner] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );

  // Message Editing (15-min window)
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [revealedDateMsgId, setRevealedDateMsgId] = useState<string | null>(null);

  // Read Receipts: Find the latest message sent by currentUser in the active thread
  const lastSentMsgId = useMemo(() => {
    if (!currentUser?.uid || !messages || messages.length === 0) return null;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].senderId === currentUser.uid) {
        return messages[i].id;
      }
    }
    return null;
  }, [messages, currentUser?.uid]);

  // Read Receipts: Mark incoming unread messages as read ONLY when the user is actively viewing this chat
  useEffect(() => {
    if (!activeChat?.id || !currentUser?.uid || !messages || messages.length === 0) return;

    const markIncomingAsRead = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const unreadIncoming = messages.filter(
          (m) => m.senderId !== currentUser.uid && (!m.readBy || !m.readBy.includes(currentUser.uid))
        );
        if (unreadIncoming.length > 0) {
          markChatMessagesAsRead(activeChat.id, messages);
        }
      }
    };

    // Small delay ensures recipient actually viewed the thread after entering
    const timer = setTimeout(markIncomingAsRead, 300);

    const handleVisibility = () => {
      markIncomingAsRead();
    };

    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeChat?.id, currentUser?.uid, messages, markChatMessagesAsRead]);

  // Screenshot Blocking & Anti-Capture State
  const isScreenshotBlocked = Boolean(activeChat?.screenshotBlocked);
  const [screenshotShieldActive, setScreenshotShieldActive] = useState(false);
  const [screenshotAlertMsg, setScreenshotAlertMsg] = useState<string | null>(null);

  useEffect(() => {
    // Enforce anti-screenshot protection if screenshot is blocked
    if (!isScreenshotBlocked) {
      setScreenshotShieldActive(false);
      return;
    }

    const triggerShield = (reason: string) => {
      setScreenshotShieldActive(true);
      setScreenshotAlertMsg(reason);
      try {
        navigator.clipboard?.writeText?.('');
      } catch {}
      setTimeout(() => {
        setScreenshotAlertMsg(null);
      }, 3500);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. PrintScreen key
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || (e as any).keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('⚠️ Screenshots are blocked in this private chat.');
        return false;
      }
      // 2. Windows Snipping Tool (Win+Shift+S) or Ctrl+Shift+S
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS')) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('⚠️ Snipping and screenshots are blocked in this chat.');
        return false;
      }
      // 3. Mac screen captures (Cmd+Shift+3, Cmd+Shift+4, Cmd+Shift+5)
      if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('⚠️ Screen capture is blocked in this chat.');
        return false;
      }
      // 4. Ctrl+P (Print to PDF / screenshot)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('⚠️ Printing and PDF exports are blocked in this chat.');
        return false;
      }
      // 5. Ctrl+S (Save webpage / html / assets)
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        triggerShield('⚠️ Saving webpage is blocked in this protected chat.');
        return false;
      }
    };

    let blurTimer: NodeJS.Timeout | null = null;
    const handleBlur = () => {
      // When window loses focus (e.g. Snipping Tool overlay, multitasking, screenshot gesture)
      setScreenshotShieldActive(true);
    };

    const handleFocus = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        setScreenshotShieldActive(false);
      }, 700);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        setScreenshotShieldActive(true);
      } else {
        if (blurTimer) clearTimeout(blurTimer);
        blurTimer = setTimeout(() => {
          setScreenshotShieldActive(false);
        }, 700);
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      triggerShield('⚠️ Right-click and copying are disabled to protect chat privacy.');
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      triggerShield('⚠️ Copying messages is disabled in this protected chat.');
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyDown, true);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('copy', handleCopy);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyDown, true);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('copy', handleCopy);
    };
  }, [isScreenshotBlocked]);

  // Mobile Long-Press / Contextual Message Action Menu
  const [activeActionMenuMsg, setActiveActionMenuMsg] = useState<Message | null>(null);
  const [showExpandedReactions, setShowExpandedReactions] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; time: number; msgId: string } | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleTouchStartMessage = (msg: Message, e: React.TouchEvent) => {
    if (editingMsgId) return;
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      msgId: msg.id
    };

    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }

    longPressTimerRef.current = setTimeout(() => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(40);
        } catch {}
      }
      setActiveActionMenuMsg(msg);
      setShowExpandedReactions(false);
      longPressTimerRef.current = null;
    }, 420);
  };

  const handleTouchMoveMessage = (e: React.TouchEvent) => {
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

  const handleTouchEndMessage = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  };

  const handleContextMenuMessage = (msg: Message, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveActionMenuMsg(msg);
    setShowExpandedReactions(false);
  };

  // Mobile Back Button Handling for in-chat overlays
  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (showExpandedReactions) {
        setShowExpandedReactions(false);
        e.preventDefault();
      } else if (activeActionMenuMsg) {
        setActiveActionMenuMsg(null);
        e.preventDefault();
      } else if (showExpressionsTray) {
        setShowExpressionsTray(false);
        e.preventDefault();
      } else if (showAttachMenu) {
        setShowAttachMenu(false);
        e.preventDefault();
      } else if (activeReactionMsgId) {
        setActiveReactionMsgId(null);
        e.preventDefault();
      } else if (editingMsgId) {
        setEditingMsgId(null);
        setEditingText('');
        e.preventDefault();
      }
    };
    window.addEventListener('chatflayer:hardware-back', handleHardwareBack);
    return () => window.removeEventListener('chatflayer:hardware-back', handleHardwareBack);
  }, [
    showExpandedReactions,
    activeActionMenuMsg,
    showExpressionsTray,
    showAttachMenu,
    activeReactionMsgId,
    editingMsgId
  ]);

  // Double-tap heart burst animation state
  const [heartBurstMsgId, setHeartBurstMsgId] = useState<string | null>(null);

  // Media Privacy & Quality Controls
  const [isViewOnceMode, setIsViewOnceMode] = useState(false);
  const [isHdQuality, setIsHdQuality] = useState(true);
  const [mediaFilter, setMediaFilter] = useState<'none' | 'vivid' | 'noir' | 'cyber'>('noir');

  // Secure View Once Modal & Destruct Timer
  const [viewingViewOnceMsg, setViewingViewOnceMsg] = useState<Message | null>(null);
  const [viewOnceSecondsLeft, setViewOnceSecondsLeft] = useState(15);

  const handleCloseViewOnce = useCallback(() => {
    if (viewingViewOnceMsg) {
      markViewOnceOpened(viewingViewOnceMsg.id);
      setViewingViewOnceMsg(null);
    }
  }, [viewingViewOnceMsg, markViewOnceOpened]);

  useEffect(() => {
    if (!viewingViewOnceMsg) {
      setViewOnceSecondsLeft(15);
      return;
    }
    setViewOnceSecondsLeft(15);
    const interval = setInterval(() => {
      setViewOnceSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          handleCloseViewOnce();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [viewingViewOnceMsg, handleCloseViewOnce]);

  // Interactive Super-Tool Modals (Poll, Split Bill, Event, Payment)
  const [activeSuperToolModal, setActiveSuperToolModal] = useState<
    null | 'poll' | 'splitbill' | 'event' | 'payment'
  >(null);

  // Poll form state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  // Split Bill form state
  const [billTitle, setBillTitle] = useState('');
  const [billTotal, setBillTotal] = useState('120');

  // Event RSVP form state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('Tomorrow · 7:00 PM');
  const [eventLocation, setEventLocation] = useState('GlobalChat Watch Room / Soho');

  // P2P Payment form state
  const [payAmount, setPayAmount] = useState('25');
  const [payNote, setPayNote] = useState('Coffee & Lunch ⚡');
  const [payMethod, setPayMethod] = useState<'UPI' | 'Card' | 'Wallet'>('UPI');

  // Voice Note Recording Engine
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'note' | 'dictate'>('note');

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachmentType, setAttachmentType] = useState<MediaType>('none');

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const targetDirectUser = useMemo<UserProfile | null>(() => {
    if (!activeChat || !currentUser) return null;
    if (activeChat.type && activeChat.type !== 'direct') return null;

    // Resilient member discovery: inspect memberIds, snake_case member_ids, or parse direct chat ID
    const memberIdsList: string[] =
      (Array.isArray(activeChat.memberIds) && activeChat.memberIds.length > 0
        ? activeChat.memberIds
        : (activeChat as any).member_ids) || [];

    let otherId = memberIdsList.find((id) => id && id !== currentUser.uid);

    if (!otherId && activeChat.id && activeChat.id.startsWith('chat_')) {
      const parts = activeChat.id.replace('chat_', '').split('_');
      otherId = parts.find((id) => id && id !== currentUser.uid);
    }

    if (!otherId) return null;

    const fromAvailable = availableUsers.find((u) => u && u.uid === otherId);
    if (fromAvailable) return fromAvailable;

    const fromProfiles =
      activeChat.memberProfiles &&
      (activeChat.memberProfiles[otherId] as UserProfile);
    if (fromProfiles) return fromProfiles;

    // Resilient fallback: build complete UserProfile so direct calling and presence always succeed
    return {
      uid: otherId,
      email: '',
      displayName: activeChat.name || 'Chat Contact',
      username: (activeChat.name || 'user').toLowerCase().replace(/\s+/g, ''),
      photoURL: activeChat.avatarUrl || undefined,
      isOnline: false,
      lastSeen: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }, [activeChat, currentUser, availableUsers]);

  // Periodic 30-second tick to update "Active X minutes ago" in real time in real time
  const [presenceTick, setPresenceTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setPresenceTick(p => p + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const isTargetUserOnline = useMemo(() => {
    return targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  }, [targetDirectUser, onlineUserIds, presenceTick]);

  const userActivityText = useMemo(() => {
    return targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';
  }, [targetDirectUser, onlineUserIds, presenceTick]);

  const isPeerTyping = useMemo(() => {
    if (isPeerTypingInActiveChat) return true;
    if (!activeChat || !currentUser) return false;
    const typingMap = activeChat.typingUsers || {};
    const now = Date.now();
    return Object.entries(typingMap).some(([uid, ts]) => uid !== currentUser.uid && (now - ts) < 3500);
  }, [activeChat, currentUser, isPeerTypingInActiveChat]);

  const chatDisplayName = useMemo(() => {
    if (!activeChat) return '';
    if (activeChat.type === 'direct' && targetDirectUser && currentUser) {
      const peerId = targetDirectUser.uid;
      const peerNick =
        activeChat.userNicknames?.[currentUser.uid]?.[peerId] ||
        activeChat.customNicknames?.[peerId];
      if (peerNick) return peerNick;
      return targetDirectUser.displayName || targetDirectUser.username || activeChat.name || 'Chat Contact';
    }
    if (activeChat.customNickname) return activeChat.customNickname;
    return activeChat.name || 'Chat';
  }, [activeChat, targetDirectUser, currentUser]);

  const chatDisplayAvatar = useMemo(() => {
    if (!activeChat) return '';
    if (activeChat.type === 'direct' && targetDirectUser?.photoURL) {
      return targetDirectUser.photoURL;
    }
    return (
      activeChat.avatarUrl ||
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
    );
  }, [activeChat, targetDirectUser]);

  const isCommunity = activeChat?.type === 'community';
  const isBroadcast = activeChat?.type === 'broadcast';

  // High-Contrast Monochrome Outgoing Bubble (Pure White on Dark / Pure Black on Light)
  const getOutgoingBubbleClasses = () => {
    if (activeChat?.vanishMode) {
      return 'bg-zinc-900 text-white border border-white/30';
    }
    return 'bg-black text-white dark:bg-white dark:text-black font-medium shadow-md';
  };

  // Monochrome Canvas Background
  const getCanvasBackgroundClass = () => {
    if (activeChat?.vanishMode) {
      return 'bg-black';
    }
    if (activeChat?.wallpaper === 'minimal-solid') {
      return 'bg-zinc-100 dark:bg-[#050505]';
    }
    return 'chatflare-canvas-light dark:chatflare-canvas-dark';
  };

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText('');
    setTyping(false);
    setShowExpressionsTray(false);
    await sendMessage({
      text,
      isEncrypted: true,
      isViewOnce: isViewOnceMode
    });
    if (isViewOnceMode) setIsViewOnceMode(false);
  };

  const handleDoubleTapMessage = (msgId: string) => {
    reactToMessage(msgId, '❤️');
    setHeartBurstMsgId(msgId);
    setTimeout(() => setHeartBurstMsgId(null), 900);
  };

  const handleSaveEdit = async (msgId: string) => {
    if (!editingText.trim()) return;
    await editMessage(msgId, editingText);
    setEditingMsgId(null);
    setEditingText('');
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || !pollOpt1.trim() || !pollOpt2.trim()) return;
    const options = [
      { id: `opt-${Date.now()}-1`, text: pollOpt1.trim(), voterIds: [] },
      { id: `opt-${Date.now()}-2`, text: pollOpt2.trim(), voterIds: [] }
    ];
    if (pollOpt3.trim()) {
      options.push({ id: `opt-${Date.now()}-3`, text: pollOpt3.trim(), voterIds: [] });
    }
    await sendMessage({
      text: `📊 Poll: ${pollQuestion.trim()}`,
      poll: {
        question: pollQuestion.trim(),
        options,
        allowMultiple: false
      }
    });
    setPollQuestion('');
    setPollOpt1('');
    setPollOpt2('');
    setPollOpt3('');
    setActiveSuperToolModal(null);
  };

  const handleCreateSplitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseFloat(billTotal) || 100;
    const members = activeChat?.memberIds?.length
      ? activeChat.memberIds
      : currentUser?.uid ? [currentUser.uid] : [];
    const perShare = members.length > 0 ? Math.round((total / members.length) * 100) / 100 : total;
    await sendMessage({
      text: `💸 Split Bill: ${billTitle.trim() || 'Group Expense'} ($${total})`,
      splitBill: {
        title: billTitle.trim() || 'Group Expense',
        totalAmount: total,
        currency: 'USD',
        participants: members.map(uid => ({
          uid,
          name:
            uid === currentUser?.uid
              ? (currentUser?.displayName || 'You')
              : availableUsers.find(u => u.uid === uid)?.displayName || 'Member',
          amount: perShare,
          hasPaid: uid === currentUser?.uid
        }))
      }
    });
    setBillTitle('');
    setActiveSuperToolModal(null);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    await sendMessage({
      text: `📅 Event: ${eventTitle.trim()} — ${eventDate}`,
      event: {
        title: eventTitle.trim(),
        dateTime: eventDate,
        location: eventLocation,
        goingIds: currentUser?.uid ? [currentUser.uid] : [],
        maybeIds: [],
        declinedIds: []
      }
    });
    setEventTitle('');
    setActiveSuperToolModal(null);
  };

  const handleSendPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(payAmount) || 25;
    await sendMessage({
      text: `💳 Sent $${amount.toFixed(2)} via ${payMethod} — "${payNote}"`,
      payment: {
        amount,
        currency: 'USD',
        note: payNote,
        status: 'completed',
        method: payMethod,
        recipientName: activeChat?.name || 'Peer'
      }
    });
    setActiveSuperToolModal(null);
  };

  const handleStartWatchParty = async () => {
    setShowAttachMenu(false);
    await sendMessage({
      text: '🍿 Started a Live Watch Together Party — Tap to co-watch in real time!',
      watchParty: {
        title: 'Noir Cinema & Monochrome Visual Reel',
        videoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&auto=format&fit=crop&q=80',
        duration: '03:45',
        activeViewers: activeChat?.memberIds.length || 2
      }
    });
  };

  const handleSelectSticker = async (sticker: StickerItem) => {
    setShowExpressionsTray(false);
    await sendMessage({
      mediaType: 'sticker',
      mediaUrl: sticker.url,
      mediaName: sticker.title,
      text: sticker.title,
      isEncrypted: true
    });
  };

  const handleSelectGif = async (gif: GifItem) => {
    setShowExpressionsTray(false);
    await sendMessage({
      mediaType: 'gif',
      mediaUrl: gif.url,
      mediaName: gif.title,
      text: gif.title,
      isEncrypted: true
    });
  };

  const openExpressionsAtTab = (tab: 'emojis' | 'gifs' | 'stickers') => {
    if (showExpressionsTray && expressionsTab === tab) {
      setShowExpressionsTray(false);
    } else {
      setExpressionsTab(tab);
      setShowExpressionsTray(true);
      setShowAttachMenu(false);
    }
  };

  const handleSelectFile = (type: MediaType) => {
    setAttachmentType(type);
    setShowAttachMenu(false);
    if (fileInputRef.current) {
      if (type === 'image') fileInputRef.current.accept = 'image/*';
      else if (type === 'video') fileInputRef.current.accept = 'video/*';
      else if (type === 'audio') fileInputRef.current.accept = 'audio/*';
      else fileInputRef.current.accept = '*/*';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFileSize(file.size, 2048);
    if (!validation.valid) {
      setFileError(validation.error || 'File exceeds 2 GB limit');
      e.target.value = '';
      return;
    }
    setFileError(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      await sendMessage({
        text: `${isHdQuality ? '[HD] ' : ''}${file.name}`,
        mediaType: attachmentType,
        mediaUrl: dataUrl,
        mediaName: file.name,
        mediaSize: formatFileSize(file.size),
        isHdMedia: isHdQuality,
        mediaFilter,
        isViewOnce: isViewOnceMode,
        isEncrypted: true
      });
      if (isViewOnceMode) setIsViewOnceMode(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsDataURL(file);
  };

  if (!activeChat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-zinc-50 dark:bg-[#050505] text-center">
        <div className="w-16 h-16 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center mb-4">
          <Shield className="w-8 h-8" />
        </div>
        <h3 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
          ChatFlayer Platform
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mt-2 leading-relaxed">
          Featuring ChatFlayer 256-Bit E2EE & Communities, Live Polls, Split-Bills & Watch Parties, and 24h Notes, Broadcast Channels & Reactions.
        </p>
      </div>
    );
  }

  const outgoingClasses = getOutgoingBubbleClasses();

  const getMediaFilterClass = (filter?: string) => {
    if (filter === 'vivid') return 'saturate-150 contrast-110';
    if (filter === 'noir') return 'grayscale contrast-125';
    if (filter === 'cyber') return 'hue-rotate-15 saturate-150 contrast-115';
    return '';
  };

  const topicTag = isCommunity
    ? '#architecture'
    : isBroadcast
    ? '#art'
    : '#encrypted';

  const topicHeadline = isBroadcast
    ? 'Official Broadcast & Announcement Channel'
    : activeChat.description || 'Signal 256-Bit E2EE Encrypted Messaging';

  return (
    <div className={`flex-1 flex flex-col h-full ${getCanvasBackgroundClass()} overflow-hidden relative`}>
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Reference-Style Center Panel Editorial Topic Banner + Controls */}
      <div className="relative bg-zinc-950 text-white border-b border-zinc-800/90 shrink-0 z-20 overflow-hidden">
        {/* Full-Color Cinematic Topic Backdrop over Monochrome UI */}
        <img
          src={
            chatDisplayAvatar ||
            'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=900&auto=format&fit=crop&q=80'
          }
          alt={chatDisplayName}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/55 to-black/90 pointer-events-none" />

        {/* Top Navigation & Action Bar */}
        <div className="relative z-10 h-14 px-3 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            {onBackMobile && (
              <button
                type="button"
                onClick={onBackMobile}
                className="md:hidden w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
                aria-label="Back to chat list"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
            )}

            {/* Reference Topic Pill + Metrics (`#art  💬 517  👤 78`) */}
            <button
              type="button"
              onClick={() => setShowHeroBanner(prev => !prev)}
              className="hidden sm:inline-flex px-3 py-1 rounded-full bg-black/80 border border-white/20 text-xs font-bold text-white tracking-tight shrink-0"
              title="Toggle Editorial Topic Banner"
            >
              {topicTag}
            </button>

            <div
              className="hidden md:flex items-center space-x-2.5 text-xs font-mono text-zinc-200 tabular-nums shrink-0"
              title={`Real-time count: ${messages.length} messages · ${activeChat.memberIds?.length || 1} members`}
            >
              <span className="flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5 text-white" />
                <span>{messages.length}</span>
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-white" />
                <span>{activeChat.memberIds?.length || 1}</span>
              </span>
            </div>

            {/* Active Contact Pill */}
            <button
              type="button"
              onClick={onToggleRightDrawer}
              className="flex items-center space-x-2 pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 backdrop-blur-md min-w-0 transition max-w-[200px] sm:max-w-xs text-left"
              title="Open Editorial Profile & AI Inspector"
            >
              <div className="relative shrink-0">
                <img
                  src={
                    chatDisplayAvatar ||
                    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
                  }
                  alt={chatDisplayName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover"
                />
                {/* Green light beside profile pic ONLY if that account user is actively using the app */}
                {activeChat.type === 'direct' && isTargetUserOnline && (
                  <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-black" />
                )}
              </div>
              <div className="flex flex-col min-w-0 leading-tight">
                <div className="flex items-center space-x-1 min-w-0">
                  <span className="text-xs font-semibold text-white truncate max-w-[90px] sm:max-w-[140px]">
                    {chatDisplayName}
                  </span>
                  {activeChat.disappearingTimer && activeChat.disappearingTimer > 0 ? (
                    <span className="text-[10px] font-mono text-zinc-300 flex items-center gap-0.5 shrink-0">
                      <Clock className="w-2.5 h-2.5" />
                      {activeChat.disappearingTimer >= 7776000
                        ? '90d'
                        : activeChat.disappearingTimer >= 604800
                        ? '7d'
                        : '24h'}
                    </span>
                  ) : null}
                </div>
                {/* On the top of the inbox it shows active or inactive status */}
                {activeChat.type === 'direct' && (
                  <span className="text-[10px] font-medium truncate">
                    {isPeerTyping ? (
                      <span className="text-emerald-400 font-bold animate-pulse">typing...</span>
                    ) : isTargetUserOnline ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Active now
                      </span>
                    ) : (
                      <span className="text-zinc-400">{userActivityText || 'Active recently'}</span>
                    )}
                  </span>
                )}
              </div>
            </button>
          </div>

          {/* Right Super-App Action Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Screenshot Blocking Button (Only visible and toggleable for admin@chatflayer.app) */}
            {isIrfan && activeChat && (
              <button
                type="button"
                onClick={() => toggleScreenshotBlock(activeChat.id)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  isScreenshotBlocked
                    ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-400/50 scale-105'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
                title={
                  isScreenshotBlocked
                    ? 'Screenshots BLOCKED for other participants (Tap to unblock)'
                    : 'Block screenshots for other participants'
                }
                aria-label="Toggle Block Screenshots"
              >
                <CameraOff className="w-4 h-4" />
              </button>
            )}

            {/* Screenshot Protection Indicator Badge for Non-Irfan Participants */}
            {!isIrfan && isScreenshotBlocked && (
              <div
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-bold tracking-wide"
                title="Screenshots & screen recordings are blocked by Irfan in this chat."
              >
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="hidden sm:inline">No Screenshots</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => toggleVanishMode(activeChat.id)}
              className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center transition ${
                activeChat.vanishMode
                  ? 'bg-white text-black shadow-sm'
                  : 'text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
              title={
                activeChat.vanishMode
                  ? 'Exit Vanish Mode'
                  : 'Turn On Vanish Mode (Messages vanish after viewing)'
              }
              aria-label="Toggle Vanish Mode"
            >
              <Flame className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const target =
                  targetDirectUser ||
                  availableUsers.find(
                    (u) =>
                      u &&
                      u.uid !== currentUser?.uid &&
                      (activeChat?.memberIds?.includes(u.uid) ||
                        (activeChat as any)?.member_ids?.includes(u.uid) ||
                        activeChat?.id.includes(u.uid))
                  );
                if (target && target.uid && target.uid !== currentUser?.uid) {
                  startVideoCall(target);
                } else if (targetDirectUser) {
                  startVideoCall(targetDirectUser);
                }
              }}
              className="w-8 h-8 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
              title="Start HD Video Call"
              aria-label="Start Video Call"
            >
              <VideoIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const target =
                  targetDirectUser ||
                  availableUsers.find(
                    (u) =>
                      u &&
                      u.uid !== currentUser?.uid &&
                      (activeChat?.memberIds?.includes(u.uid) ||
                        (activeChat as any)?.member_ids?.includes(u.uid) ||
                        activeChat?.id.includes(u.uid))
                  );
                if (target && target.uid && target.uid !== currentUser?.uid) {
                  startVoiceCall(target);
                } else if (targetDirectUser) {
                  startVoiceCall(targetDirectUser);
                }
              }}
              className="w-8 h-8 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
              title="Start Voice Call"
              aria-label="Start Voice Call"
            >
              <Phone className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSecurity}
              className="hidden sm:flex w-8 h-8 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 items-center justify-center"
              title="Verify Signal / 256-Bit Encryption Safety Code"
              aria-label="View E2EE Security Keys"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleRightDrawer}
              className="w-8 h-8 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
              title="Contact Info, Nicknames, Wallpapers & Custom AI Settings"
              aria-label="Toggle Contact Info & AI Drawer"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Editorial Topic Headline (Matches Center Screen of Reference Image) */}
        {showHeroBanner && (
          <div className="relative z-10 px-5 pt-1 pb-3">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white max-w-xl leading-snug text-balance">
              {topicHeadline}
            </h2>
            <button
              type="button"
              onClick={() => setShowHeroBanner(false)}
              className="mt-2 mx-auto block w-8 h-1 rounded-full bg-white/35 hover:bg-white/70 transition"
              title="Collapse Topic Header"
              aria-label="Collapse Topic Header"
            />
          </div>
        )}
      </div>

      {/* ChatFlare Parent Community Multi-Tier Sub-Channels Bar */}
      {isCommunity && activeChat.subChannels && (
        <div className="px-3 sm:px-5 py-2 bg-zinc-100 dark:bg-[#0D0D10] border-b border-zinc-200 dark:border-zinc-800/80 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 z-10">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 shrink-0">
            Channels:
          </span>
          <div className="segmented-track">
            {activeChat.subChannels.map((ch) => {
              const isActive = (activeChat.activeSubChannelId || activeChat.subChannels![0].id) === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectSubChannel(activeChat.id, ch.id)}
                  className={`segmented-tab ${isActive ? 'segmented-tab-active' : ''}`}
                >
                  <span>{ch.icon}</span>
                  <span>{ch.name}</span>
                  {ch.unreadCount ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-black/15 dark:bg-white/20 text-[10px] font-mono">
                      {ch.unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Vanish Mode Active Banner */}
      {activeChat.vanishMode && (
        <div className="bg-zinc-900 border-b border-zinc-700 px-4 py-1.5 flex items-center justify-between text-xs text-zinc-200 z-10">
          <div className="flex items-center space-x-2">
            <Flame className="w-3.5 h-3.5 text-white" />
            <span>
              <strong>Vanish Mode Active</strong> — Messages self-destruct when you leave the chat. Screenshots are notified.
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleVanishMode(activeChat.id)}
            className="px-3 py-1 rounded-full bg-white text-black text-[11px] font-bold"
          >
            Turn Off
          </button>
        </div>
      )}

      {/* Screenshot Protection Active Banner */}
      {isScreenshotBlocked && (
        <div className="bg-rose-950/80 border-b border-rose-500/30 px-3.5 py-1.5 flex items-center justify-between text-xs text-rose-100 z-10 backdrop-blur-sm animate-in fade-in">
          <div className="flex items-center space-x-2 min-w-0">
            <CameraOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="truncate text-[11px]">
              {isIrfan ? (
                <>
                  <strong className="text-white">Screenshot Block Active:</strong> You blocked screenshots for this conversation.
                </>
              ) : (
                <>
                  <strong className="text-white">Screenshot Protection:</strong> Screenshots & screen recording are blocked by Irfan.
                </>
              )}
            </span>
          </div>
          {isIrfan && (
            <button
              type="button"
              onClick={() => toggleScreenshotBlock(activeChat.id)}
              className="px-2.5 py-0.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[10px] font-bold shrink-0 ml-2 shadow-xs transition cursor-pointer"
            >
              Unblock
            </button>
          )}
        </div>
      )}

      {/* File / Mic Error Banner */}
      {fileError && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 px-4 py-2 flex items-center justify-between text-xs text-rose-600 dark:text-rose-300 z-10">
          <span>{fileError}</span>
          <button type="button" onClick={() => setFileError(null)} className="btn-icon-sm !w-6 !h-6" aria-label="Dismiss error">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Messages Stream (Reference Center Panel Rounded Sheet Feel) */}
      <div
        ref={messagesContainerRef}
        className={`flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-7 md:px-10 py-4 space-y-3.5 relative ${
          isScreenshotBlocked && !isIrfan ? 'screenshot-protected-area select-none' : ''
        }`}
        onContextMenu={(e) => {
          if (isScreenshotBlocked && !isIrfan) {
            e.preventDefault();
            setScreenshotAlertMsg('⚠️ Right-click and copying are disabled to protect chat privacy.');
          }
        }}
      >
        {/* Full Privacy Shield Curtain (Triggered on Screenshot attempt, Window Blur, or Snipping overlay) */}
        {screenshotShieldActive && isScreenshotBlocked && (
          <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in duration-100">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mb-4 shadow-2xl">
              <CameraOff className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1.5">Screenshots Blocked</h3>
            <p className="text-xs text-zinc-300 max-w-xs leading-relaxed">
              Screenshotting, screen capture, and recording are disabled in this protected chat.
            </p>
            <div className="mt-4 px-3 py-1 rounded-full bg-white/10 text-[10px] font-mono text-zinc-400">
              Return to chat window to resume view
            </div>
          </div>
        )}

        {/* Dynamic Watermark Layer when screenshot blocking is active */}
        {isScreenshotBlocked && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-[0.035] select-none flex flex-wrap gap-16 p-6 justify-around items-center rotate-[-15deg]">
            {Array.from({ length: 20 }).map((_, i) => (
              <span key={i} className="text-xs font-mono font-bold tracking-widest text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                {currentUser?.displayName || currentUser?.username || 'ChatFlayer'} • PROTECTED CHAT • NO CAPTURE
              </span>
            ))}
          </div>
        )}

        {/* Floating Screen Capture Blocked Warning Banner */}
        {screenshotAlertMsg && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] px-4 py-2.5 rounded-2xl bg-rose-600 text-white text-xs font-bold shadow-2xl flex items-center gap-2 animate-in slide-in-from-top-3 max-w-sm text-center">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{screenshotAlertMsg}</span>
          </div>
        )}
        {/* Authentic E2EE / Security Notice */}
        <div className="flex justify-center px-3 py-1.5 w-full">
          <button
            type="button"
            onClick={onOpenSecurity}
            className="max-w-[95%] mx-auto bg-zinc-200/80 dark:bg-[#141418] border border-zinc-300/80 dark:border-zinc-800 rounded-full px-3.5 py-1 text-center text-[10.5px] sm:text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center justify-center gap-1.5 hover:border-black dark:hover:border-white transition-all duration-200 leading-normal cursor-pointer select-none shadow-sm"
            title="Tap to verify Signal 256-Bit AES-GCM encryption & safety keys"
          >
            <Lock className="w-3 h-3 shrink-0 text-zinc-900 dark:text-white" />
            <span className="font-medium whitespace-nowrap">
              Signal 256-Bit E2EE
            </span>
            <span className="text-zinc-400 dark:text-zinc-600">·</span>
            <span className="whitespace-nowrap text-zinc-500 dark:text-zinc-400">
              Double-tap to ❤️
            </span>
          </button>
        </div>

        {messages.map((msg) => {
          const isMe = msg.senderId === currentUser?.uid;
          const isTranscribing = transcribingMessageIds.includes(msg.id);
          const isSticker = msg.mediaType === 'sticker' && msg.mediaUrl;
          const isGif = msg.mediaType === 'gif' && msg.mediaUrl;
          const isAudio = Boolean(
            (msg.mediaType === 'audio' ||
             (msg.mediaType as string) === 'voice' ||
             (msg.mediaType && (msg.mediaType as string).startsWith('audio/')) ||
             (msg.mediaUrl && (msg.mediaUrl.startsWith('data:audio/') || /\.(webm|ogg|wav|mp3|m4a|aac)(\?.*)?$/i.test(msg.mediaUrl)))) &&
            Boolean(msg.mediaUrl)
          );
          const isEditingThis = editingMsgId === msg.id;
          const formattedTime = new Date(msg.createdAt).toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit'
          });

          return (
            <div
              key={msg.id}
              onDoubleClick={() => handleDoubleTapMessage(msg.id)}
              onTouchStart={(e) => handleTouchStartMessage(msg, e)}
              onTouchMove={handleTouchMoveMessage}
              onTouchEnd={handleTouchEndMessage}
              onTouchCancel={handleTouchEndMessage}
              onContextMenu={(e) => handleContextMenuMessage(msg, e)}
              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group select-text touch-manipulation`}
            >
              <div className="relative max-w-[88%] sm:max-w-[75%] lg:max-w-[62ch]">
                {/* Double-Tap Heart Burst Animation */}
                {heartBurstMsgId === msg.id && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-ping">
                    <span className="text-4xl drop-shadow-lg">❤️</span>
                  </div>
                )}

                {/* Standalone Transparent Sticker Presentation */}
                {isSticker ? (
                  <div className="relative inline-flex flex-col items-end p-1">
                    <img
                      src={msg.mediaUrl}
                      alt={msg.mediaName || 'Sticker'}
                      className="w-36 h-36 object-contain drop-shadow-md hover:scale-105 transition cursor-pointer"
                      onClick={() => onViewMedia(msg.mediaUrl!, 'image')}
                    />
                  </div>
                ) : (
                  <div
                    className={
                      isAudio
                        ? `rounded-[22px] ${
                            isMe
                              ? 'rounded-br-[6px] bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/20'
                              : 'rounded-bl-[6px] bg-zinc-200 dark:bg-[#262626] text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-white/10 shadow-sm'
                          } p-1 relative`
                        : `rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed relative ${
                            isMe
                              ? `${outgoingClasses} rounded-br-xs`
                              : 'bg-white dark:bg-[#1A1A1E] text-zinc-900 dark:text-zinc-100 border border-zinc-200/90 dark:border-white/10 rounded-bl-xs shadow-sm'
                          }`
                    }
                  >
                    {msg.isStarred && (
                      <div className="flex items-center space-x-1 text-xs mb-1 font-semibold opacity-80">
                        <Star className="w-3 h-3 fill-current" />
                        <span>Starred</span>
                      </div>
                    )}

                    {/* View Once Self-Destructing Capsule */}
                    {msg.isViewOnce ? (
                      <div className="my-0.5 min-w-[180px] max-w-full">
                        {isMe ? (
                          <div className="flex items-center justify-between gap-2.5 py-1.5 px-3 rounded-full bg-black/10 dark:bg-white/10 text-xs font-medium">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <Shield className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">
                                1️⃣ View Once {msg.mediaType !== 'none' ? 'Media' : 'Message'}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono opacity-80 px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 shrink-0">
                              {msg.viewedBy && msg.viewedBy.length > 0 ? 'Opened' : 'Sent'}
                            </span>
                          </div>
                        ) : msg.viewedBy?.includes(currentUser?.uid || '') ? (
                          <div className="flex items-center gap-2 py-1.5 px-3 rounded-full bg-black/5 dark:bg-white/5 text-xs text-zinc-500 italic">
                            <EyeOff className="w-3.5 h-3.5 shrink-0 opacity-60" />
                            <span className="truncate">Opened · Expired</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setViewingViewOnceMsg(msg);
                            }}
                            className="w-full flex items-center justify-between gap-2.5 py-1.5 px-3 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-950 dark:text-emerald-100 transition-all cursor-pointer group active:scale-[0.98] shadow-xs box-border overflow-hidden"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                <Eye className="w-3.5 h-3.5 animate-pulse" />
                              </div>
                              <span className="font-semibold text-xs truncate">
                                {msg.mediaType !== 'none' ? 'View Once Media' : 'Secret Message'}
                              </span>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-zinc-950 text-[10px] font-bold shrink-0 tracking-wide shadow-xs whitespace-nowrap">
                              Reveal
                            </span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        {/* Animated GIF Attachment */}
                        {isGif && (
                          <div className="mb-1.5 -mx-1 -mt-0.5 rounded-xl overflow-hidden relative cursor-pointer">
                            <img
                              src={msg.mediaUrl}
                              alt={msg.mediaName || 'Animated GIF'}
                              onClick={() => onViewMedia(msg.mediaUrl!, 'image')}
                              className="max-h-64 w-full object-cover rounded-xl"
                            />
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/80 text-white text-[9px] font-mono font-bold uppercase tracking-wider">
                              GIF
                            </span>
                          </div>
                        )}

                        {/* Image Attachment with B&W Editorial Filter */}
                        {msg.mediaType === 'image' && msg.mediaUrl && (
                          <div className="mb-2 -mx-1 -mt-0.5 rounded-xl overflow-hidden relative cursor-pointer">
                            <img
                              src={msg.mediaUrl}
                              alt={msg.mediaName || 'Photo'}
                              referrerPolicy="no-referrer"
                              onClick={() => onViewMedia(msg.mediaUrl!, 'image')}
                              className={`max-h-72 w-full object-cover rounded-xl hover:opacity-95 transition ${getMediaFilterClass(msg.mediaFilter)}`}
                            />
                            {msg.isHdMedia && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/80 text-white text-[9px] font-mono font-bold">
                                HD
                              </span>
                            )}
                          </div>
                        )}

                        {/* Video Attachment */}
                        {msg.mediaType === 'video' && msg.mediaUrl && (
                          <div className="mb-1.5 rounded-xl overflow-hidden">
                            <video
                              src={msg.mediaUrl}
                              controls
                              className="max-h-64 w-full rounded-xl bg-black"
                            />
                          </div>
                        )}

                        {/* Studio Voice Note Player */}
                        {isAudio && (
                          <VoiceNotePlayer
                            id={msg.id}
                            mediaUrl={msg.mediaUrl!}
                            mediaSize={msg.mediaSize}
                            text={msg.text}
                            isMe={isMe}
                            transcript={msg.transcript}
                            isTranscribing={isTranscribing}
                            onTranscribe={() => transcribeMessageAudio(msg.id, msg.mediaUrl!)}
                          />
                        )}

                        {/* Uncompressed File Attachment (up to 2 GB) */}
                        {msg.mediaType === 'file' && (
                          <div className="mb-1.5 flex items-center space-x-2.5 bg-black/5 dark:bg-white/10 p-2.5 rounded-xl">
                            <FileText className="w-5 h-5 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-xs truncate">{msg.mediaName || 'Document'}</p>
                              <p className="text-[10px] font-mono opacity-75">
                                {msg.mediaSize} · Raw Lossless
                              </p>
                            </div>
                            {msg.mediaUrl && (
                              <a
                                href={msg.mediaUrl}
                                download={msg.mediaName || 'download'}
                                className="btn-icon-sm shrink-0"
                                title="Download File"
                                aria-label="Download attachment"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Interactive Group Poll Widget */}
                        {msg.poll && (
                          <div className="my-1.5 p-3.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/15 space-y-2 min-w-[250px]">
                            <div className="flex items-center space-x-1.5 text-xs font-bold">
                              <BarChart2 className="w-4 h-4" />
                              <span>{msg.poll.question}</span>
                            </div>
                            <div className="space-y-1.5">
                              {msg.poll.options.map((opt) => {
                                const totalVotes = msg.poll!.options.reduce(
                                  (acc, o) => acc + o.voterIds.length,
                                  0
                                );
                                const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                                const voted = currentUser?.uid ? opt.voterIds.includes(currentUser.uid) : false;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => votePoll(msg.id, opt.id)}
                                    className={`w-full text-left p-2.5 rounded-xl border text-xs relative overflow-hidden ${
                                      voted
                                        ? 'border-current font-bold shadow-2xs'
                                        : 'border-zinc-300/60 dark:border-white/15 hover:bg-black/5'
                                    }`}
                                  >
                                    <div
                                      className="absolute inset-y-0 left-0 bg-current opacity-15 transition-all"
                                      style={{ width: `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between">
                                      <span className="flex items-center space-x-1.5">
                                        {voted && <Check className="w-3.5 h-3.5 shrink-0" />}
                                        <span>{opt.text}</span>
                                      </span>
                                      <span className="font-mono text-[10px] tabular-nums">
                                        {opt.voterIds.length} ({pct}%)
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Interactive Split-Bill Expense Tracker Widget */}
                        {msg.splitBill && (
                          <div className="my-1.5 p-3.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/15 space-y-2.5 min-w-[250px]">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold flex items-center space-x-1.5">
                                <DollarSign className="w-4 h-4" />
                                <span>{msg.splitBill.title}</span>
                              </span>
                              <span className="font-mono text-sm font-bold tabular-nums">
                                ${msg.splitBill.totalAmount.toFixed(2)}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {msg.splitBill.participants.map((sp) => (
                                <div key={sp.uid} className="flex items-center justify-between text-xs">
                                  <span className="truncate">{sp.name}</span>
                                  <div className="flex items-center space-x-2">
                                    <span className="font-mono tabular-nums">${sp.amount.toFixed(2)}</span>
                                    {sp.hasPaid ? (
                                      <span className="px-2 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-[10px] font-bold">
                                        Paid ✓
                                      </span>
                                    ) : (currentUser?.uid && sp.uid === currentUser.uid) ? (
                                      <button
                                        type="button"
                                        onClick={() => paySplitBillShare(msg.id, sp.uid)}
                                        className="px-2.5 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-[10px] font-bold"
                                      >
                                        Pay Now
                                      </button>
                                    ) : (
                                      <span className="text-[10px] opacity-60 font-medium">Pending</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Interactive Shared Event & RSVP Widget */}
                        {msg.event && (
                          <div className="my-1.5 p-3.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/15 space-y-2 min-w-[250px]">
                            <div className="flex items-center space-x-2">
                              <Calendar className="w-4 h-4 shrink-0" />
                              <div>
                                <p className="text-xs font-bold">{msg.event.title}</p>
                                <p className="text-[11px] opacity-75">
                                  {msg.event.dateTime} · {msg.event.location}
                                </p>
                              </div>
                            </div>
                            <div className="segmented-track">
                              {(['going', 'maybe', 'declined'] as const).map((status) => {
                                const myUid = currentUser?.uid || '';
                                const isGoing = Boolean(myUid && msg.event!.goingIds.includes(myUid));
                                const isMaybe = Boolean(myUid && msg.event!.maybeIds.includes(myUid));
                                const isDeclined = Boolean(myUid && msg.event!.declinedIds.includes(myUid));
                                const isSelected =
                                  (status === 'going' && isGoing) ||
                                  (status === 'maybe' && isMaybe) ||
                                  (status === 'declined' && isDeclined);
                                const count =
                                  status === 'going'
                                    ? msg.event!.goingIds.length
                                    : status === 'maybe'
                                    ? msg.event!.maybeIds.length
                                    : msg.event!.declinedIds.length;
                                return (
                                  <button
                                    key={status}
                                    type="button"
                                    onClick={() => rsvpEvent(msg.id, status)}
                                    className={`segmented-tab flex-1 capitalize ${
                                      isSelected ? 'segmented-tab-active' : ''
                                    }`}
                                  >
                                    {status === 'declined' ? "Can't" : status} ({count})
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Unified P2P Payment Receipt Card */}
                        {msg.payment && (
                          <div className="my-1.5 p-3.5 rounded-2xl bg-black/8 dark:bg-white/10 border border-black/15 dark:border-white/20 space-y-1.5 min-w-[230px]">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono uppercase tracking-wider font-bold">
                                {msg.payment.method} Instant Transfer
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-[9px] font-bold uppercase">
                                {msg.payment.status}
                              </span>
                            </div>
                            <p className="text-xl font-display font-bold tabular-nums">
                              ${msg.payment.amount.toFixed(2)} {msg.payment.currency}
                            </p>
                            <p className="text-xs opacity-85">&ldquo;{msg.payment.note}&rdquo;</p>
                          </div>
                        )}

                        {/* Watch Together Party Card */}
                        {msg.watchParty && (
                          <div className="my-1.5 p-3.5 rounded-2xl bg-black/8 dark:bg-white/10 border border-black/15 dark:border-white/20 space-y-2 min-w-[240px]">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold flex items-center space-x-1.5">
                                <Tv className="w-4 h-4" />
                                <span>Watch Together · {msg.watchParty.duration}</span>
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-[9px] font-bold">
                                LIVE
                              </span>
                            </div>
                            <p className="text-xs font-medium">{msg.watchParty.title}</p>
                            <button
                              type="button"
                              onClick={() => {
                                if (targetDirectUser && targetDirectUser.uid && targetDirectUser.uid !== currentUser?.uid) {
                                  startVideoCall(targetDirectUser);
                                }
                              }}
                              className="w-full py-2 px-3 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-bold shadow-sm"
                            >
                              Join Watch Party in Call
                            </button>
                          </div>
                        )}

                        {/* Business Storefront Product Card */}
                        {msg.product && (
                          <div className="my-1.5 p-2.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/15 flex items-center space-x-3 min-w-[240px]">
                            <img
                              src={msg.product.imageUrl}
                              alt={msg.product.name}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold truncate">{msg.product.name}</p>
                              <p className="text-xs font-mono font-bold tabular-nums">
                                ${msg.product.price}
                              </p>
                              {onOpenBusinessHub && (
                                <button
                                  type="button"
                                  onClick={onOpenBusinessHub}
                                  className="mt-1 px-3 py-1 rounded-full bg-black text-white dark:bg-white dark:text-black text-[10px] font-bold"
                                >
                                  View Catalog
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Story Reply Preview Card */}
                        {msg.storyReply && (
                          <div className="mb-2 -mt-0.5 p-2 rounded-xl bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/15 overflow-hidden flex items-start space-x-2.5 min-w-[210px] max-w-xs select-none">
                            {msg.storyReply.storyMediaUrl ? (
                              <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 bg-black/20 border border-white/15 relative">
                                {msg.storyReply.storyMediaType === 'video' ? (
                                  <video
                                    src={msg.storyReply.storyMediaUrl}
                                    className="w-full h-full object-cover"
                                    muted
                                    playsInline
                                  />
                                ) : (
                                  <img
                                    src={msg.storyReply.storyMediaUrl}
                                    alt="Story preview"
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                            ) : (
                              <div className="w-12 h-16 rounded-lg bg-gradient-to-tr from-purple-600 via-pink-600 to-amber-500 shrink-0 flex items-center justify-center p-1 text-[9px] font-bold text-white text-center leading-tight shadow-xs">
                                📖 Story
                              </div>
                            )}
                            <div className="flex-1 min-w-0 py-0.5">
                              <span className="text-[10px] font-semibold opacity-75 block truncate">
                                {isMe
                                  ? `Replied to ${msg.storyReply.storyAuthorName || 'story'}`
                                  : `Replied to your story`}
                              </span>
                              {msg.storyReply.storyText && (
                                <p className="text-xs font-medium italic opacity-90 line-clamp-2 mt-0.5">
                                  &ldquo;{msg.storyReply.storyText}&rdquo;
                                </p>
                              )}
                              <span className="text-[9px] font-mono opacity-60 block mt-1">
                                Story Reply
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Inline Message Edit Form OR Message Text */}
                        {isEditingThis ? (
                          <div className="space-y-2 min-w-[240px] max-w-full">
                            <textarea
                              rows={Math.min(Math.max((editingText || '').split('\n').length, 2), 6)}
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              className="w-full px-3 py-2 text-xs rounded-xl bg-black/10 dark:bg-black/40 text-inherit focus:outline-none border border-current resize-none"
                              autoFocus
                              placeholder="Edit message..."
                            />
                            <div className="flex justify-end space-x-2">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="px-3 py-1 text-xs font-semibold rounded-lg bg-black/10 dark:bg-white/10 hover:bg-black/20"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(msg.id)}
                                className="px-3.5 py-1 text-xs font-bold rounded-lg bg-black text-white dark:bg-white dark:text-black flex items-center gap-1 shadow-sm active:scale-95"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          msg.text &&
                          !isGif &&
                          !isAudio && (
                            <p className="break-words whitespace-pre-wrap">{msg.text}</p>
                          )
                        )}
                      </>
                    )}

                    {/* Grounding Citations */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-zinc-200/60 dark:border-zinc-800 space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-70 flex items-center space-x-1">
                          <Globe className="w-3 h-3" />
                          <span>Verified Sources</span>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((cit, idx) => (
                            <a
                              key={idx}
                              href={cit.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-black/8 dark:bg-white/10 hover:opacity-80 text-[11px] font-medium transition max-w-[240px]"
                            >
                              {cit.type === 'maps' ? (
                                <MapPin className="w-3 h-3 shrink-0" />
                              ) : (
                                <Globe className="w-3 h-3 shrink-0" />
                              )}
                              <span className="truncate">{cit.title}</span>
                              <ExternalLink className="w-2.5 h-2.5 opacity-70 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Reference-Style External Sender Attribution & Timestamp Below Bubble */}
                <div
                  className={`flex items-center gap-2 mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 ${
                    isMe ? 'justify-end pr-1' : 'justify-start pl-0.5'
                  }`}
                >
                  {!isMe && (() => {
                    const senderProfile =
                      availableUsers.find(u => u && u.uid === msg.senderId) ||
                      (activeChat.memberProfiles && activeChat.memberProfiles[msg.senderId]);
                    const senderNick =
                      (currentUser && activeChat.userNicknames?.[currentUser.uid]?.[msg.senderId]) ||
                      activeChat.customNicknames?.[msg.senderId];
                    const bubbleSenderName = senderNick || senderProfile?.displayName || senderProfile?.username || msg.senderName || 'Member';
                    const bubbleSenderAvatar = senderProfile?.photoURL || msg.senderAvatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80';
                    return (
                      <>
                        <img
                          src={bubbleSenderAvatar}
                          alt={bubbleSenderName}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {bubbleSenderName?.split(' (')[0]}
                        </span>
                      </>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setRevealedDateMsgId(prev => prev === msg.id ? null : msg.id)}
                    className="font-mono text-[10.5px] tabular-nums opacity-80 hover:opacity-100 transition cursor-pointer"
                    title={new Date(msg.createdAt).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    }) + ' · ' + formattedTime}
                  >
                    {msg.editedAt && '(edited) '}
                    {revealedDateMsgId === msg.id ? (
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {new Date(msg.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric'
                        })} · {formattedTime}
                      </span>
                    ) : (
                      formattedTime
                    )}
                  </button>
                  {isMe && msg.id === lastSentMsgId && (() => {
                    const peerId = activeChat.type === 'direct'
                      ? activeChat.memberIds?.find(id => id !== currentUser?.uid)
                      : null;
                    const isReadByPeer = peerId
                      ? Boolean(msg.readBy?.includes(peerId) || msg.status === 'read')
                      : Boolean(msg.status === 'read' || (msg.readBy && msg.readBy.some(id => id !== currentUser?.uid)));

                    if (activeChat.type === 'direct') {
                      return (
                        <span className={`text-[10px] font-medium tracking-tight ${isReadByPeer ? 'text-zinc-600 dark:text-zinc-300' : 'text-zinc-400 dark:text-zinc-500'}`}>
                          · {isReadByPeer ? 'Seen' : 'Sent'}
                        </span>
                      );
                    }

                    // Group / Community receipt
                    const readers = (msg.readBy || []).filter(id => id !== currentUser?.uid);
                    if (readers.length > 0) {
                      const firstReader = availableUsers.find(u => u.uid === readers[0]);
                      const readerName = firstReader?.displayName || firstReader?.username || 'Member';
                      const label = readers.length === 1 ? `Seen by ${readerName.split(' ')[0]}` : `Seen by ${readers.length}`;
                      return (
                        <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                          · {label}
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
                        · Sent
                      </span>
                    );
                  })()}
                </div>

                {/* Reaction Counters */}
                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                  <div className={`flex flex-wrap gap-1 mt-1 relative z-10 ${isMe ? 'justify-end mr-1' : 'justify-start ml-1'}`}>
                    {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => reactToMessage(msg.id, emoji)}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-zinc-800 flex items-center space-x-1 shadow-xs"
                      >
                        <span>{emoji}</span>
                        {userIds.length > 1 && (
                          <span className="font-mono text-[10px] text-zinc-600 dark:text-zinc-400 tabular-nums">
                            {userIds.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* Hover Quick Actions + Edit + Delete for Everyone */}
                <div
                  className={`absolute -top-3.5 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition flex items-center space-x-0.5 bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-zinc-800 rounded-full px-2 py-0.5 shadow-lg z-20 ${
                    isMe ? 'right-1' : 'left-1'
                  }`}
                >
                  {['👍', '❤️', '😂', '🔥', '🎉'].map(emoji => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => reactToMessage(msg.id, emoji)}
                      className="p-1 hover:scale-125 text-xs"
                      aria-label={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveReactionMsgId(activeReactionMsgId === msg.id ? null : msg.id)
                    }
                    className="btn-icon-sm !w-6 !h-6"
                    title="More reactions"
                    aria-label="More reactions"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStarMessage(msg.id)}
                    className="btn-icon-sm !w-6 !h-6"
                    title={msg.isStarred ? 'Unstar' : 'Star message'}
                    aria-label={msg.isStarred ? 'Unstar message' : 'Star message'}
                  >
                    <Star className={`w-3.5 h-3.5 ${msg.isStarred ? 'fill-current' : ''}`} />
                  </button>
                  {isMe && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(msg.id);
                          setEditingText(msg.text || '');
                        }}
                        className="btn-icon-sm !w-6 !h-6"
                        title="Edit Message (15-min window)"
                        aria-label="Edit message"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMessage(msg.id)}
                        className="btn-icon-sm !w-6 !h-6 hover:!text-rose-500"
                        title="Delete for Everyone"
                        aria-label="Delete message for everyone"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Expanded Reaction Palette Popover for Message */}
                {activeReactionMsgId === msg.id && (
                  <div
                    className={`absolute top-8 z-30 p-2 rounded-2xl bg-white dark:bg-[#18181C] border border-zinc-200 dark:border-zinc-800 shadow-xl grid grid-cols-8 gap-1 w-64 ${
                      isMe ? 'right-0' : 'left-0'
                    }`}
                  >
                    {EXTENDED_REACTION_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          reactToMessage(msg.id, em);
                          setActiveReactionMsgId(null);
                        }}
                        className="p-1 text-base hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-lg hover:scale-125"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Animated Peer Typing Indicator Bubble (Signature 3-Dot Wave) */}
        {isPeerTyping && (
          <div className="flex items-end space-x-2 animate-in fade-in slide-in-from-bottom-2 duration-200 my-1.5">
            <img
              src={
                chatDisplayAvatar ||
                'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80'
              }
              alt={chatDisplayName}
              className="w-7 h-7 rounded-full object-cover shrink-0 mb-0.5 ring-1 ring-zinc-200 dark:ring-zinc-800"
            />
            <div className="bg-zinc-100 dark:bg-[#1E1E22] border border-zinc-200/70 dark:border-zinc-800/80 rounded-2xl rounded-bl-xs px-3.5 py-2.5 shadow-xs flex items-center space-x-1.5 h-8">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 dark:bg-zinc-300 typing-dot-1" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 dark:bg-zinc-300 typing-dot-2" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 dark:bg-zinc-300 typing-dot-3" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Multi-Tab Expressions Tray (Emojis, GIFs & All Sticker Packs) */}
      {showExpressionsTray && (
        <div className="absolute bottom-20 left-3 sm:left-5 z-40">
          <ExpressionsTray
            initialTab={expressionsTab}
            onSelectEmoji={(emoji) => setInputText((prev) => prev + emoji)}
            onSelectSticker={handleSelectSticker}
            onSelectGif={handleSelectGif}
            onClose={() => setShowExpressionsTray(false)}
          />
        </div>
      )}

      {/* Super-App Attachment & Group Tools Menu */}
      {showAttachMenu && (
        <div className="absolute bottom-20 left-4 sm:left-8 bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-2.5 shadow-2xl z-30 space-y-1.5 w-64 animate-in zoom-in-95">
          {/* HD & Filter toggles for media */}
          <div className="px-3 py-2 rounded-2xl bg-zinc-100 dark:bg-black space-y-2 border border-zinc-200/70 dark:border-zinc-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-800 dark:text-white">Media Controls</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsHdQuality(!isHdQuality)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    isHdQuality
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                  }`}
                >
                  HD
                </button>
                <button
                  type="button"
                  onClick={() => setIsViewOnceMode(!isViewOnceMode)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    isViewOnceMode
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                  }`}
                  title="Self-destruct after 1 view"
                >
                  1️⃣ View Once
                </button>
              </div>
            </div>
            <div className="segmented-track !p-0.5">
              {(['none', 'vivid', 'noir', 'cyber'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setMediaFilter(f)}
                  className={`segmented-tab flex-1 !px-1.5 !py-0.5 !text-[10px] capitalize ${
                    mediaFilter === f ? 'segmented-tab-active' : ''
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectFile('image')}
            className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
          >
            <Image className="w-4 h-4 shrink-0" />
            <span>Photos & Noir Filters</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectFile('video')}
            className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
          >
            <Video className="w-4 h-4 shrink-0" />
            <span>Videos & Reels</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectFile('file')}
            className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Raw Document (Up to 2 GB)</span>
          </button>

          <div className="border-t border-zinc-100 dark:border-zinc-800 my-1 pt-1 space-y-1">
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(false);
                setActiveSuperToolModal('poll');
              }}
              className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
            >
              <BarChart2 className="w-4 h-4 shrink-0" />
              <span>Interactive Poll</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(false);
                setActiveSuperToolModal('splitbill');
              }}
              className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
            >
              <DollarSign className="w-4 h-4 shrink-0" />
              <span>Split Bill Expense</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(false);
                setActiveSuperToolModal('event');
              }}
              className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Schedule Event & RSVP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(false);
                setActiveSuperToolModal('payment');
              }}
              className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
            >
              <DollarSign className="w-4 h-4 shrink-0" />
              <span>Send P2P Money (UPI / Card)</span>
            </button>
            <button
              type="button"
              onClick={handleStartWatchParty}
              className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
            >
              <Tv className="w-4 h-4 shrink-0" />
              <span>Watch Together Party</span>
            </button>
            {onOpenBusinessHub && (
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false);
                  onOpenBusinessHub();
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-2.5 text-zinc-800 dark:text-zinc-200"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Business Storefront Catalog</span>
              </button>
            )}
          </div>
        </div>
      )}



      {/* Reference-Style Floating Frosted Glass Bottom Composer Bar */}
      <div className="px-3 sm:px-5 pb-3 pt-1 shrink-0 z-20">
        {isRecordingVoice ? (
          <VoiceNoteRecorder
            mode={recordingMode}
            onCancel={() => setIsRecordingVoice(false)}
            onError={(err) => setFileError(err)}
            onSend={async (audioBlob, base64Audio, durationSeconds) => {
              setIsRecordingVoice(false);
              if (recordingMode === 'dictate') {
                setIsDictatingToText(true);
                try {
                  const transcript = await transcribeAudioDataUrl(base64Audio);
                  if (transcript) {
                    setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
                  }
                } catch {
                  setFileError('Could not transcribe dictation audio.');
                } finally {
                  setIsDictatingToText(false);
                }
              } else {
                await sendMessage({
                  text: `Voice Note (${formatDuration(durationSeconds)})`,
                  mediaType: 'audio',
                  mediaUrl: base64Audio,
                  mediaName: `voice-note-${Date.now()}.webm`,
                  mediaSize: formatDuration(durationSeconds),
                  isViewOnce: isViewOnceMode,
                  isEncrypted: true
                });
                if (isViewOnceMode) setIsViewOnceMode(false);
              }
            }}
          />
        ) : (
          <form
            onSubmit={handleSendText}
            className="flex items-center gap-1 sm:gap-1.5 bg-white/90 dark:bg-[#1C1C21]/90 backdrop-blur-xl border border-zinc-200 dark:border-white/12 rounded-2xl px-2.5 py-1.5 shadow-xl"
          >
            {/* Attach File / Super-Tools Paperclip (Left side matching reference screenshot) */}
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(!showAttachMenu);
                setShowExpressionsTray(false);
              }}
              className={`btn-icon !w-8 !h-8 ${
                showAttachMenu ? '!bg-black !text-white dark:!bg-white dark:!text-black' : ''
              }`}
              title="Attach Media, Polls, Split Bills, Events, Payments & Watch Party"
              aria-label="Attach file or open super tools"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              type="text"
              placeholder={
                isDictatingToText
                  ? 'Listening...'
                  : 'Message...'
              }
              value={inputText}
              onChange={(e) => {
                const val = e.target.value;
                setInputText(val);
                setTyping(val.length > 0);
              }}
              className="flex-1 text-sm bg-transparent text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-400 focus:outline-none min-w-0 px-2"
            />

            {/* Emoji / Expressions Button (Opens unified Emojis, GIFs & Stickers Tray) */}
            <button
              type="button"
              onClick={() => openExpressionsAtTab('emojis')}
              className={`btn-icon !w-8 !h-8 shrink-0 ${
                showExpressionsTray && expressionsTab === 'emojis'
                  ? '!bg-black !text-white dark:!bg-white dark:!text-black'
                  : ''
              }`}
              title="Emojis, GIFs & Stickers"
              aria-label="Emoji picker"
            >
              <Smile className="w-4 h-4" />
            </button>

            {/* GIF Picker Button (Always visible on mobile & desktop) */}
            <button
              type="button"
              onClick={() => openExpressionsAtTab('gifs')}
              className={`inline-flex items-center justify-center h-7 px-2 sm:px-2.5 rounded-full font-mono text-[10px] font-bold border shrink-0 transition-all cursor-pointer ${
                showExpressionsTray && expressionsTab === 'gifs'
                  ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-xs scale-105'
                  : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-black dark:hover:border-white hover:text-black dark:hover:text-white'
              }`}
              title="Animated Reaction GIFs"
              aria-label="GIF picker"
            >
              GIF
            </button>

            {/* Sticker Packs Button (Visible on md+ screens) */}
            <button
              type="button"
              onClick={() => openExpressionsAtTab('stickers')}
              className={`hidden md:inline-flex btn-icon !w-8 !h-8 shrink-0 ${
                showExpressionsTray && expressionsTab === 'stickers'
                  ? '!bg-black !text-white dark:!bg-white dark:!text-black'
                  : ''
              }`}
              title="All Sticker Packs & Custom Sticker Maker"
              aria-label="Sticker packs"
            >
              <Sticker className="w-4 h-4" />
            </button>

            {/* View Once Quick Toggle Button (Always visible if enabled, otherwise visible on sm+ screens) */}
            <button
              type="button"
              onClick={() => setIsViewOnceMode(!isViewOnceMode)}
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                isViewOnceMode
                  ? 'bg-black text-white dark:bg-white dark:text-black'
                  : 'hidden sm:inline-flex text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Toggle View-Once Self-Destruct Mode"
            >
              1️⃣
            </button>

            {/* Voice-to-Text Dictation (Visible on md+ screens) */}
            <button
              type="button"
              onClick={() => {
                setRecordingMode('dictate');
                setIsRecordingVoice(true);
              }}
              disabled={isDictatingToText}
              className="hidden md:inline-flex btn-icon-sm !w-7 !h-7 shrink-0 cursor-pointer"
              title="Dictate speech to text"
              aria-label="Dictate speech to text"
            >
              {isDictatingToText ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
            </button>

            {inputText.trim() ? (
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0 shadow-sm"
                aria-label="Send message"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setRecordingMode('note');
                  setIsRecordingVoice(true);
                }}
                className="w-9 h-9 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0 shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer"
                title="Record Voice Note"
                aria-label="Record voice note"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
          </form>
        )}
      </div>

      {/* Super-Tool Modal (Poll / Split Bill / Event RSVP / P2P Payment) */}
      {activeSuperToolModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111114] rounded-3xl max-w-sm w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800 mb-3">
              <h4 className="font-display font-bold text-sm text-zinc-950 dark:text-white capitalize">
                {activeSuperToolModal === 'poll' && '📊 Create Group Poll'}
                {activeSuperToolModal === 'splitbill' && '💸 Split Bill Expense'}
                {activeSuperToolModal === 'event' && '📅 Schedule Event & RSVP'}
                {activeSuperToolModal === 'payment' && '💳 Instant P2P Payment'}
              </h4>
              <button
                type="button"
                onClick={() => setActiveSuperToolModal(null)}
                className="btn-icon-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSuperToolModal === 'poll' && (
              <form onSubmit={handleCreatePoll} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Poll Question..."
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Option 1"
                  value={pollOpt1}
                  onChange={(e) => setPollOpt1(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Option 2"
                  value={pollOpt2}
                  onChange={(e) => setPollOpt2(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  placeholder="Option 3 (Optional)"
                  value={pollOpt3}
                  onChange={(e) => setPollOpt3(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="submit"
                  className="w-full btn-primary"
                >
                  Post Interactive Poll
                </button>
              </form>
            )}

            {activeSuperToolModal === 'splitbill' && (
              <form onSubmit={handleCreateSplitBill} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Expense Title (e.g., Team Dinner & Drinks)"
                  value={billTitle}
                  onChange={(e) => setBillTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="number"
                  required
                  placeholder="Total Amount ($ USD)"
                  value={billTotal}
                  onChange={(e) => setBillTotal(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="submit"
                  className="w-full btn-primary"
                >
                  Split Equally with Chat
                </button>
              </form>
            )}

            {activeSuperToolModal === 'event' && (
              <form onSubmit={handleCreateEvent} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Event Name..."
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Date & Time"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Location or Call Link"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="submit"
                  className="w-full btn-primary"
                >
                  Share Event with RSVP
                </button>
              </form>
            )}

            {activeSuperToolModal === 'payment' && (
              <form onSubmit={handleSendPayment} className="space-y-3">
                <div className="segmented-track">
                  {(['UPI', 'Card', 'Wallet'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`segmented-tab flex-1 ${
                        payMethod === m ? 'segmented-tab-active' : ''
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  required
                  placeholder="Amount ($ USD)"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <input
                  type="text"
                  placeholder="Note"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="submit"
                  className="w-full btn-primary"
                >
                  Send Encrypted Payment
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Secure View-Once Reveal Modal with Anti-Screenshot Badge & Countdown */}
      {viewingViewOnceMsg && (
        <div
          onClick={handleCloseViewOnce}
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 animate-in fade-in select-none"
        >
          {/* Top Bar with Security Badge and Countdown */}
          <div className="w-full max-w-lg flex items-center justify-between z-10 pt-2">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-800 text-xs text-white">
              <Shield className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="font-semibold">ChatFlayer Secure View-Once</span>
              <span className="text-[10px] text-zinc-400 hidden sm:inline">· Screenshot Protected</span>
            </div>

            <div className="flex items-center space-x-3">
              <div className="px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-mono font-bold flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{viewOnceSecondsLeft}s</span>
              </div>
              <button
                type="button"
                onClick={handleCloseViewOnce}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition"
                title="Close and Destroy"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Central Reveal Container */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 w-full max-w-lg flex flex-col items-center justify-center py-6"
          >
            {/* If it has media */}
            {viewingViewOnceMsg.mediaUrl ? (
              <div className="w-full flex flex-col items-center space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 max-h-[60vh] max-w-full flex items-center justify-center shadow-2xl">
                  {viewingViewOnceMsg.mediaType === 'video' ? (
                    <video
                      src={viewingViewOnceMsg.mediaUrl}
                      controls
                      autoPlay
                      className="max-h-[60vh] w-auto rounded-2xl"
                    />
                  ) : (
                    <img
                      src={viewingViewOnceMsg.mediaUrl}
                      alt="View once media"
                      className="max-h-[60vh] w-auto object-contain rounded-2xl"
                    />
                  )}
                  {/* Watermark overlay */}
                  <div className="absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full bg-black/75 backdrop-blur-xs text-[10px] text-white/80 font-mono">
                    ChatFlare 1️⃣
                  </div>
                </div>

                {viewingViewOnceMsg.text && (
                  <p className="text-sm text-zinc-200 text-center px-4 max-w-md bg-zinc-900/90 p-3 rounded-2xl border border-zinc-800">
                    {viewingViewOnceMsg.text}
                  </p>
                )}
              </div>
            ) : (
              // Secret text capsule
              <div className="w-full bg-[#121216] border border-zinc-800 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-2xl relative overflow-hidden">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/20">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                    Confidential Message
                  </span>
                  <h4 className="text-xs text-zinc-400 mt-2">
                    Sent by {viewingViewOnceMsg.senderName || 'Contact'}
                  </h4>
                </div>
                <div className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-zinc-100 text-base font-medium leading-relaxed select-none">
                  {viewingViewOnceMsg.text || 'Encrypted secret message'}
                </div>
                <p className="text-[11px] text-zinc-500">
                  This message cannot be forwarded or screenshotted, and will be destroyed upon closing.
                </p>
              </div>
            )}
          </div>

          {/* Bottom Action */}
          <div className="w-full max-w-lg pb-4 flex flex-col items-center space-y-2 z-10">
            <button
              type="button"
              onClick={handleCloseViewOnce}
              className="px-8 py-3 rounded-full bg-white text-black hover:bg-zinc-200 font-bold text-xs tracking-wide transition shadow-lg flex items-center space-x-2"
            >
              <EyeOff className="w-4 h-4" />
              <span>Done & Self-Destruct ({viewOnceSecondsLeft}s)</span>
            </button>
            <span className="text-[10px] text-zinc-500">
              Message will be permanently wiped once dismissed
            </span>
          </div>
        </div>
      )}

      {/* Mobile Long-Press / Contextual Message Action Menu */}
      {activeActionMenuMsg && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center items-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none"
          onClick={() => {
            setActiveActionMenuMsg(null);
            setShowExpandedReactions(false);
          }}
        >
          <div
            className="w-full max-w-sm flex flex-col items-center gap-3 animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Floating Reaction Bar */}
            <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 overflow-x-auto max-w-full">
              {['❤️', '👍', '😂', '😮', '😢', '🔥', '🎉'].map((emoji) => {
                const hasReacted = activeActionMenuMsg.reactions?.[emoji]?.includes(
                  currentUser?.uid || ''
                );
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      reactToMessage(activeActionMenuMsg.id, emoji);
                      setActiveActionMenuMsg(null);
                      setShowExpandedReactions(false);
                    }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xl hover:scale-125 active:scale-95 transition ${
                      hasReacted ? 'bg-zinc-200 dark:bg-zinc-800 ring-2 ring-emerald-500' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowExpandedReactions(!showExpandedReactions)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300 transition shrink-0"
                title="More reactions"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Expanded 16-Emoji Palette if '+' clicked */}
            {showExpandedReactions && (
              <div className="bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-2.5 shadow-2xl grid grid-cols-8 gap-1 w-full max-w-xs animate-in zoom-in-90">
                {EXTENDED_REACTION_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      reactToMessage(activeActionMenuMsg.id, em);
                      setShowExpandedReactions(false);
                      setActiveActionMenuMsg(null);
                    }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-base hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:scale-125 transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {/* Message Details & Full Timestamp (Shown when holding a message) */}
            <div className="w-full bg-zinc-100/95 dark:bg-[#16161A]/95 backdrop-blur-md rounded-2xl p-3 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 text-left space-y-1.5 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-zinc-900 dark:text-white uppercase tracking-wider text-[10px]">
                    {activeActionMenuMsg.senderId === currentUser?.uid ? 'You' : (activeActionMenuMsg.senderName || 'Message')}
                  </span>
                  {activeActionMenuMsg.editedAt && (
                    <span className="text-[9.5px] font-mono text-zinc-400 dark:text-zinc-500">(edited)</span>
                  )}
                </div>
                <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1 shrink-0">
                  <Calendar className="w-3 h-3 text-zinc-400" />
                  <span>
                    {new Date(activeActionMenuMsg.createdAt).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })} · {new Date(activeActionMenuMsg.createdAt).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit'
                    })}
                  </span>
                </span>
              </div>
              {activeActionMenuMsg.text && (
                <p className="line-clamp-3 text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-100 break-words pt-0.5">
                  {activeActionMenuMsg.text}
                </p>
              )}
            </div>

            {/* Action Options List Sheet */}
            <div className="w-full bg-white dark:bg-[#16161A] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs font-semibold">
              {/* Copy Text */}
              {activeActionMenuMsg.text && (
                <button
                  type="button"
                  onClick={() => {
                    if (activeActionMenuMsg.text) {
                      navigator.clipboard.writeText(activeActionMenuMsg.text);
                    }
                    setActiveActionMenuMsg(null);
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition active:bg-zinc-100"
                >
                  <span>Copy Text</span>
                  <Copy className="w-4 h-4 text-zinc-400" />
                </button>
              )}

              {/* Star / Unstar */}
              <button
                type="button"
                onClick={() => {
                  toggleStarMessage(activeActionMenuMsg.id);
                  setActiveActionMenuMsg(null);
                }}
                className="w-full px-4 py-3 flex items-center justify-between text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition active:bg-zinc-100"
              >
                <span>{activeActionMenuMsg.isStarred ? 'Unstar Message' : 'Star Message'}</span>
                <Star
                  className={`w-4 h-4 ${
                    activeActionMenuMsg.isStarred
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-zinc-400'
                  }`}
                />
              </button>

              {/* Edit Message (if sender is current user) */}
              {activeActionMenuMsg.senderId === currentUser?.uid && (
                <button
                  type="button"
                  onClick={() => {
                    const msgToEdit = activeActionMenuMsg;
                    setActiveActionMenuMsg(null);
                    setEditingMsgId(msgToEdit.id);
                    setEditingText(msgToEdit.text || '');
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition active:bg-zinc-100"
                >
                  <span>Edit Message</span>
                  <Edit2 className="w-4 h-4 text-zinc-400" />
                </button>
              )}

              {/* Delete Message (if sender is current user) */}
              {activeActionMenuMsg.senderId === currentUser?.uid && (
                <button
                  type="button"
                  onClick={() => {
                    const idToDelete = activeActionMenuMsg.id;
                    setActiveActionMenuMsg(null);
                    deleteMessage(idToDelete);
                  }}
                  className="w-full px-4 py-3 flex items-center justify-between text-rose-500 hover:bg-rose-500/10 transition active:bg-rose-500/20"
                >
                  <span>Delete for Everyone</span>
                  <Trash2 className="w-4 h-4 text-rose-500" />
                </button>
              )}
            </div>

            {/* Dismiss Cancel button */}
            <button
              type="button"
              onClick={() => {
                setActiveActionMenuMsg(null);
                setShowExpandedReactions(false);
              }}
              className="w-full py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 text-xs font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
