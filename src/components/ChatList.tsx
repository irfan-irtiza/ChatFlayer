import React, { useState, useMemo } from 'react';
import {
  Search,
  MessageSquarePlus,
  Users,
  Check,
  CheckCheck,
  X,
  UserPlus,
  Pin,
  Sparkles,
  Megaphone,
  Layers,
  Plus,
  Home,
  MessageCircle,
  User,
  Gamepad2,
  Palette,
  Cpu,
  Smile,
  FileText,
  Trash2,
  LogOut,
  Moon,
  Sun,
  Settings,
  Shield,
  Lock,
  ArrowLeftRight,
  Bell
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { UserProfile, Chat, getChatTimestampMs, formatChatDisplayTime } from '../types';
import { StoriesReel } from './StoriesReel';
import { isUserOnline } from '../utils/presence';
import { ChatFlayerIcon } from './ChatFlayerLogo';
import { IrfanGlobalChatMedalLogo } from './GlobalChatLogos';
import { NotificationHelpModal } from './NotificationHelpModal';

interface ChatListProps {
  onSelectChatMobile?: () => void;
  onOpenAddStory: () => void;
  onOpenConnect: () => void;
  onOpenProfile?: (tab?: 'profile' | 'privacy') => void;
  onOpenGlobalChat?: () => void;
}

export const ChatList: React.FC<ChatListProps> = ({
  onSelectChatMobile,
  onOpenAddStory,
  onOpenConnect,
  onOpenProfile,
  onOpenGlobalChat
}) => {
  const {
    chats,
    activeChat,
    selectChat,
    availableUsers,
    createDirectChat,
    createGroupChat,
    createCommunityChat,
    pinnedChatIds,
    togglePinChat,
    deleteChat,
    onlineUserIds
  } = useChat();
  const {
    currentUser,
    logout,
    theme,
    toggleTheme,
    setAppLocked,
    notificationPermission,
    requestNotificationPermission
  } = useAuth();

  const [promptDismissed, setPromptDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('chatflayer_notif_prompt_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [showNotifHelpModal, setShowNotifHelpModal] = useState(false);

  const showNotificationPrompt =
    notificationPermission !== 'granted' && !promptDismissed;

  const handleEnableNotifications = async () => {
    if (notificationPermission === 'denied') {
      setShowNotifHelpModal(true);
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      setPromptDismissed(true);
    } else if (perm === 'denied') {
      setShowNotifHelpModal(true);
    }
  };

  const [showBottomProfileMenu, setShowBottomProfileMenu] = useState(false);
  const [showAppSwitcher, setShowAppSwitcher] = useState(false);

  const [longPressChat, setLongPressChat] = useState<{ chat: Chat; displayName: string; avatar: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const longPressTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const handleChatTouchStart = (chat: Chat, displayName: string, avatar: string, e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate(40); } catch {}
      }
      setLongPressChat({ chat, displayName, avatar });
      longPressTimerRef.current = null;
    }, 450);
  };

  const handleChatTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchStartPosRef.current = null;
    }
  };

  const handleChatTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  const handleChatContextMenu = (chat: Chat, displayName: string, avatar: string, e: React.MouseEvent) => {
    e.preventDefault();
    setLongPressChat({ chat, displayName, avatar });
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'all' | 'personal' | 'group' | 'communities' | 'channels'
  >('all');
  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [showNewCommunityModal, setShowNewCommunityModal] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);

  // Community Creator state
  const [communityName, setCommunityName] = useState('');
  const [communityDesc, setCommunityDesc] = useState('');
  const [communityChannels, setCommunityChannels] = useState<string[]>([
    '📢 Announcements',
    '💬 General Discussion',
    '🚀 Projects & Showcase',
    '🎧 Voice & Watch Lounge'
  ]);
  const [newChannelInput, setNewChannelInput] = useState('');
  const [selectedCommunityMemberIds, setSelectedCommunityMemberIds] = useState<string[]>([]);

  const filteredChats = useMemo(() => {
    const list = chats.filter(chat => {
      if ((chat.type as string) === 'ai') return false;
      if (activeTab === 'personal' && chat.type !== 'direct') return false;
      if (activeTab === 'communities' && chat.type !== 'community') return false;
      if (activeTab === 'channels' && chat.type !== 'broadcast') return false;
      if (activeTab === 'group' && chat.type !== 'group') return false;

      if (!searchQuery.trim()) return true;
      const queryLower = searchQuery.toLowerCase();
      const isDirectChat = chat.type === 'direct';
      const pId = isDirectChat ? chat.memberIds?.find(id => id !== currentUser?.uid) : null;
      const peerNick = (pId && currentUser) ? (chat.userNicknames?.[currentUser.uid]?.[pId] || chat.customNicknames?.[pId]) : null;
      const nameToMatch = peerNick || chat.customNickname || chat.name || '';
      const matchName = nameToMatch.toLowerCase().includes(queryLower);
      const matchLastMsg = chat.lastMessageText?.toLowerCase().includes(queryLower);
      return matchName || matchLastMsg;
    });

    return list.sort((a, b) => {
      const aPinned = pinnedChatIds.includes(a.id);
      const bPinned = pinnedChatIds.includes(b.id);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      return getChatTimestampMs(b) - getChatTimestampMs(a);
    });
  }, [chats, activeTab, searchQuery, pinnedChatIds]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    await createGroupChat(groupName, groupDesc, selectedGroupMemberIds);
    setGroupName('');
    setGroupDesc('');
    setSelectedGroupMemberIds([]);
    setShowNewGroupModal(false);
    onSelectChatMobile?.();
  };

  const handleStartDirectChat = async (user: UserProfile) => {
    await createDirectChat(user);
    setShowNewDirectModal(false);
    onSelectChatMobile?.();
  };

  const toggleGroupMember = (uid: string) => {
    setSelectedGroupMemberIds(prev =>
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const toggleCommunityMember = (uid: string) => {
    setSelectedCommunityMemberIds(prev =>
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  const handleAddSubChannel = () => {
    if (!newChannelInput.trim()) return;
    setCommunityChannels(prev => [...prev, newChannelInput.trim()]);
    setNewChannelInput('');
  };

  const handleRemoveSubChannel = (idx: number) => {
    setCommunityChannels(prev => prev.filter((_, i) => i !== idx));
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!communityName.trim()) return;
    await createCommunityChat(
      communityName,
      communityDesc,
      communityChannels,
      selectedCommunityMemberIds
    );
    setCommunityName('');
    setCommunityDesc('');
    setSelectedCommunityMemberIds([]);
    setShowNewCommunityModal(false);
    onSelectChatMobile?.();
  };

  const communityRoomCards = [
    {
      id: 'games',
      name: 'Games',
      icon: Gamepad2,
      avatars: [
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&auto=format&fit=crop&q=80'
      ]
    },
    {
      id: 'art',
      name: 'Art',
      icon: Palette,
      avatars: [
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
      ]
    },
    {
      id: 'tech',
      name: 'Technology',
      icon: Cpu,
      avatars: [
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80'
      ]
    },
    {
      id: 'humor',
      name: 'Humor',
      icon: Smile,
      avatars: [
        'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80'
      ]
    }
  ];

  return (
    <div className="w-full md:w-[350px] lg:w-[375px] flex flex-col h-full bg-white dark:bg-[#050505] border-r border-zinc-200 dark:border-zinc-900 shrink-0 relative overflow-hidden">
      {/* Reference-Style "Chats" Editorial Header (Desktop only; merged into top bar on mobile) */}
      <div className="hidden md:flex pt-2 pb-2 px-4 items-center justify-between shrink-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Chats
        </h1>
        <div className="flex items-center gap-1">
          {/* Add People / Discovery button only */}
          <button
            type="button"
            onClick={onOpenConnect}
            className="btn-icon"
            title="Add People & Universal Discovery"
            aria-label="Add People"
          >
            <UserPlus className="w-4.5 h-4.5 text-zinc-950 dark:text-white" />
          </button>
        </div>
      </div>

      {/* Horizontal Filter Tabs + Circular White '+' Action Button (Exact Reference Match) */}
      <div className="px-4 pt-2 md:pt-0 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar py-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'personal', label: 'Personal' },
              { id: 'group', label: 'Groups' },
              { id: 'communities', label: 'Communities' },
              { id: 'channels', label: 'Channels' }
            ] as const
          ).map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`text-xs whitespace-nowrap transition-colors ${
                  active
                    ? 'font-bold text-zinc-950 dark:text-white'
                    : 'font-medium text-zinc-400 dark:text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeTab === 'communities') {
              setShowNewCommunityModal(true);
            } else if (activeTab === 'group') {
              setShowNewGroupModal(true);
            } else {
              setShowNewDirectModal(true);
            }
          }}
          className="w-7 h-7 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0 shadow-sm hover:opacity-90"
          title="Create New Chat, Group, or Community"
          aria-label="Create New Chat, Group, or Community"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
        </button>
      </div>

      {/* Collapsible Search Input */}
      {(showSearchInput || searchQuery) && (
        <div className="px-4 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5 text-zinc-400" />
            <input
              type="text"
              placeholder="Search chats, @handles, communities or channels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-zinc-100 dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 focus:border-black dark:focus:border-white rounded-full text-zinc-900 dark:text-white placeholder-zinc-500 focus:outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Dual-Avatar Story Capsules & 60-Char Floating Notes Bar */}
      <StoriesReel onOpenAddStory={onOpenAddStory} />

      {/* System Push Notification Opt-in Card */}
      {showNotificationPrompt && (
        <div className="mx-4 my-2 p-3 rounded-2xl bg-zinc-100 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              notificationPermission === 'denied'
                ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                : 'bg-black text-white dark:bg-white dark:text-black'
            }`}>
              {notificationPermission === 'denied' ? (
                <Bell className="w-4 h-4 text-amber-500" />
              ) : (
                <Bell className="w-4 h-4 animate-bounce" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                {notificationPermission === 'denied' ? 'Notifications Blocked' : 'Turn On Notifications'}
              </p>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                {notificationPermission === 'denied'
                  ? 'Tap unblock to enable in browser settings'
                  : 'Get instant message & encrypted call alerts on your device'}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={handleEnableNotifications}
              className={`${
                notificationPermission === 'denied'
                  ? 'px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-full text-[11px] shadow-sm transition active:scale-95 cursor-pointer'
                  : 'btn-primary !px-3 !py-1 !text-[11px]'
              }`}
            >
              {notificationPermission === 'denied' ? 'Unblock' : 'Enable'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPromptDismissed(true);
                try {
                  sessionStorage.setItem('chatflayer_notif_prompt_dismissed', 'true');
                } catch {}
              }}
              className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-white transition cursor-pointer"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Feed: Conversations + "People" Recommendations + "Communities" Popular Rooms */}
      <div className="flex-1 overflow-y-auto pb-24 space-y-5">
        {/* Quick Create Community Banner when on Communities Tab */}
        {activeTab === 'communities' && (
          <div className="px-4 pt-2">
            <button
              type="button"
              onClick={() => setShowNewCommunityModal(true)}
              className="w-full p-3 rounded-2xl bg-zinc-100 dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 hover:border-black dark:hover:border-white flex items-center justify-between transition"
            >
              <div className="flex items-center space-x-2.5 text-left">
                <div className="w-9 h-9 rounded-xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-950 dark:text-white">
                    Create New Community Hub
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    Organize topic channels & announcements under one roof
                  </p>
                </div>
              </div>
              <Plus className="w-4 h-4 text-zinc-900 dark:text-white shrink-0" />
            </button>
          </div>
        )}

        {/* Conversation List */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-900/80">
          {filteredChats.length === 0 ? (
            <div className="p-6 text-center text-zinc-400">
              <p className="text-xs font-medium">No conversations matching filter</p>
              <div className="mt-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onOpenConnect}
                  className="btn-primary !py-1.5 !px-3.5 !text-xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Discover People</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewCommunityModal(true)}
                  className="btn-secondary !py-1.5 !px-3.5 !text-xs"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>New Community</span>
                </button>
              </div>
            </div>
          ) : (
            filteredChats.map((chat) => {
              const isSelected = activeChat?.id === chat.id;
              const isPinned = pinnedChatIds.includes(chat.id);
              const isCommunity = chat.type === 'community';
              const isBroadcast = chat.type === 'broadcast';
              const isDirect = chat.type === 'direct';
              const peerId = isDirect ? chat.memberIds?.find(id => id !== currentUser?.uid) : null;
              const peerUser = peerId
                ? availableUsers.find(u => u && u.uid === peerId) || (chat.memberProfiles && (chat.memberProfiles[peerId] as any))
                : null;
              const peerNickname = (peerId && currentUser)
                ? (chat.userNicknames?.[currentUser.uid]?.[peerId] || chat.customNicknames?.[peerId])
                : (isDirect ? undefined : chat.customNickname);
              const chatItemDisplayName = peerNickname || (isDirect && peerUser ? (peerUser.displayName || peerUser.username) : chat.name) || 'Conversation';
              const chatItemDisplayAvatar = (isDirect && peerUser?.photoURL) ? peerUser.photoURL : (chat.avatarUrl || 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=150&auto=format&fit=crop&q=80');

              return (
                <div
                  key={chat.id}
                  onTouchStart={(e) => handleChatTouchStart(chat, chatItemDisplayName, chatItemDisplayAvatar, e)}
                  onTouchMove={handleChatTouchMove}
                  onTouchEnd={handleChatTouchEnd}
                  onContextMenu={(e) => handleChatContextMenu(chat, chatItemDisplayName, chatItemDisplayAvatar, e)}
                  className={`w-full group relative flex items-center transition select-none ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-[#141418]'
                      : 'hover:bg-zinc-50 dark:hover:bg-[#0D0D10]'
                  }`}
                  role="group"
                >
                  <button
                    type="button"
                    onClick={() => {
                      selectChat(chat);
                      onSelectChatMobile?.();
                    }}
                    className="flex-1 text-left px-4 py-2.5 flex items-center space-x-3 min-w-0 active:scale-[0.995]"
                  >
                    {/* Monochrome Avatar */}
                    <div className="relative shrink-0">
                      <img
                        src={chatItemDisplayAvatar}
                        alt={chatItemDisplayName}
                        referrerPolicy="no-referrer"
                        className={`w-11 h-11 object-cover ${
                          isCommunity ? 'rounded-2xl' : 'rounded-full'
                        }`}
                      />

                      {/* Green light beside profile pic ONLY if that account user is actively using the app */}
                      {chat.type === 'direct' && peerUser && isUserOnline(peerUser, onlineUserIds) && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#050505]" />
                      )}
                      {isCommunity && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-md bg-black text-white dark:bg-white dark:text-black flex items-center justify-center ring-2 ring-white dark:ring-[#050505]">
                          <Layers className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {isBroadcast && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-md bg-black text-white dark:bg-white dark:text-black flex items-center justify-center ring-2 ring-white dark:ring-[#050505]">
                          <Megaphone className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>

                    {/* Name, Timestamp & Last Message */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between">
                        <div className="flex items-center space-x-1.5 min-w-0">
                          {(() => {
                            const isIncoming = chat.lastMessageSenderId && chat.lastMessageSenderId !== currentUser?.uid;
                            const isUnread = Boolean(
                              isIncoming &&
                              currentUser?.uid &&
                              (!chat.lastMessageReadBy?.includes(currentUser.uid) ||
                                (chat.unreadCounts?.[currentUser.uid] ?? 0) > 0)
                            );
                            return (
                              <span className={`text-[14px] truncate ${isUnread ? 'font-bold text-zinc-950 dark:text-white' : 'font-semibold text-zinc-900 dark:text-zinc-100'}`}>
                                {chatItemDisplayName}
                              </span>
                            );
                          })()}
                          {isCommunity && (
                            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                              · Hub
                            </span>
                          )}
                          {isBroadcast && (
                            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                              · 14.8K
                            </span>
                          )}
                        </div>
                        <span className="text-[10.5px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500 shrink-0 ml-2">
                          {formatChatDisplayTime(chat.lastMessageTimestamp || chat.updatedAt || chat.createdAt) || 'Recent'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between mt-0.5">
                        {(() => {
                          const isSentByMe = chat.lastMessageSenderId === currentUser?.uid;
                          const isSeenByPeer = Boolean(
                            isSentByMe &&
                            chat.lastMessageReadBy &&
                            chat.lastMessageReadBy.some(id => id !== currentUser?.uid)
                          );
                          const isIncoming = chat.lastMessageSenderId && chat.lastMessageSenderId !== currentUser?.uid;
                          const isUnread = Boolean(
                            isIncoming &&
                            currentUser?.uid &&
                            (!chat.lastMessageReadBy?.includes(currentUser.uid) ||
                              (chat.unreadCounts?.[currentUser.uid] ?? 0) > 0)
                          );

                          let previewLabel = chat.lastMessageText || 'Tap to start chatting';
                          if (isSentByMe && chat.lastMessageText) {
                            previewLabel = `You: ${chat.lastMessageText} · ${isSeenByPeer ? 'Seen' : 'Sent'}`;
                          }

                          return (
                            <span className={`text-xs truncate flex items-center pr-2 ${
                              isUnread
                                ? 'font-semibold text-zinc-950 dark:text-white'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}>
                              <span className="truncate">{previewLabel}</span>
                            </span>
                          );
                        })()}

                        <div className="flex items-center gap-1.5 shrink-0">
                          {(() => {
                            const isIncoming = chat.lastMessageSenderId && chat.lastMessageSenderId !== currentUser?.uid;
                            const isUnread = Boolean(
                              isIncoming &&
                              currentUser?.uid &&
                              (!chat.lastMessageReadBy?.includes(currentUser.uid) ||
                                (chat.unreadCounts?.[currentUser.uid] ?? 0) > 0)
                            );
                            if (isUnread) {
                              return (
                                <span
                                  className="w-2.5 h-2.5 rounded-full bg-[#0095F6] shrink-0 shadow-xs"
                                  title="Unread message"
                                />
                              );
                            }
                            return null;
                          })()}

                          {isPinned && (
                            <Pin className="w-3 h-3 text-zinc-400 dark:text-zinc-500 shrink-0 rotate-45" />
                          )}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Hover Pin Action */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePinChat(chat.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 btn-icon-sm mr-1.5"
                    title={isPinned ? 'Unpin chat' : 'Pin chat'}
                    aria-label={isPinned ? 'Unpin chat' : 'Pin chat'}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Reference Section: "Communities — Popular chat rooms" 4-Tile Collage Grid + Create Button (Communities Tab Only) */}
        {activeTab === 'communities' && (
          <div className="px-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white leading-tight">
                  Communities
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Popular chat rooms & multi-channel hubs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCommunityModal(true)}
                className="btn-primary !px-3 !py-1.5 !text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Community</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {communityRoomCards.map((room) => {
                const Icon = room.icon;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      const commChat = chats.find(c => c.type === 'community') || chats[0];
                      if (commChat) {
                        selectChat(commChat);
                        onSelectChatMobile?.();
                      }
                    }}
                    className="flex flex-col items-center group"
                  >
                    <div className="w-full aspect-square rounded-2xl bg-zinc-100 dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800/90 p-1.5 grid grid-cols-2 gap-1 group-hover:border-black dark:group-hover:border-white transition">
                      <div className="rounded-full bg-black text-white dark:bg-zinc-800 dark:text-white flex items-center justify-center">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      {room.avatars.map((av, i) => (
                        <img
                          key={i}
                          src={av}
                          alt={room.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400 mt-1.5 group-hover:text-black dark:group-hover:text-white">
                      {room.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Reference-Style Floating Bottom Monochrome Pill Dock */}
      <div className="absolute bottom-3 inset-x-4 pointer-events-none flex items-center justify-between z-20">
        <div className="relative pointer-events-auto">
          {/* Stacked speed-dial menu that appears vertically on top of the button */}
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
                  onClick={() => {
                    setShowAppSwitcher(false);
                    onOpenGlobalChat?.();
                  }}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-zinc-950/95 dark:bg-[#121216]/95 text-white border border-amber-500/40 shadow-2xl hover:scale-105 hover:border-amber-400 active:scale-95 transition-all duration-200 backdrop-blur-xl group animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-300 ease-out"
                  title="Open IRFAN Global Chat"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500/20 via-zinc-800 to-amber-400/20 flex items-center justify-center p-0.5 border border-amber-400/50 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
                    <IrfanGlobalChatMedalLogo size={22} />
                  </div>
                  <div className="text-left pr-1.5 min-w-[95px]">
                    <span className="block text-xs font-bold leading-tight tracking-wide text-white group-hover:text-amber-300 transition-colors">
                      Global Chat
                    </span>
                    <span className="block text-[10px] font-mono text-amber-400/90 leading-none mt-0.5">
                      IRFAN Network
                    </span>
                  </div>
                </button>

                {/* 2. ChatFlayer Button (Under Global Chat, above launcher button) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAppSwitcher(false);
                    setActiveTab('all');
                  }}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-zinc-950/95 dark:bg-[#121216]/95 text-white border border-zinc-700/80 shadow-2xl hover:scale-105 hover:border-zinc-500 active:scale-95 transition-all duration-200 backdrop-blur-xl group animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200 ease-out delay-75"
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

        <div className="pointer-events-auto flex items-center bg-zinc-900/90 dark:bg-[#16161A]/95 backdrop-blur-md border border-zinc-700/80 rounded-full p-1 shadow-xl">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <MessageCircle className="w-3.5 h-3.5 fill-current" />
            <span>Chats</span>
          </button>
          <button
            type="button"
            onClick={onOpenConnect}
            className="px-2.5 py-1.5 rounded-full text-white hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 transition"
            title="Add People & Universal Discovery"
            aria-label="Add People"
          >
            <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Add People</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewDirectModal(true)}
            className="w-7 h-7 rounded-full text-white hover:bg-white/10 flex items-center justify-center ml-0.5"
            title="Start New Chat"
            aria-label="Start New Chat"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowBottomProfileMenu(true)}
          className="pointer-events-auto w-10 h-10 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center shadow-lg border border-zinc-800 dark:border-white overflow-hidden cursor-pointer active:scale-95 transition"
          title="Profile Options & Sign Out"
          aria-label="Your Profile"
        >
          {currentUser?.photoURL ? (
            <img src={currentUser.photoURL} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <User className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* New Direct Chat Modal */}
      {showNewDirectModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#111114] rounded-3xl max-w-sm w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                Create or Start Conversation
              </h3>
              <button
                type="button"
                onClick={() => setShowNewDirectModal(false)}
                className="btn-icon-sm"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Switch to New Group or New Community */}
            <div className="grid grid-cols-2 gap-2 my-3">
              <button
                type="button"
                onClick={() => {
                  setShowNewDirectModal(false);
                  setShowNewGroupModal(true);
                }}
                className="btn-secondary !py-2 !text-xs"
              >
                <Users className="w-3.5 h-3.5" />
                <span>New Group</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewDirectModal(false);
                  setShowNewCommunityModal(true);
                }}
                className="btn-primary !py-2 !text-xs"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>New Community</span>
              </button>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
              Or start a direct chat by @handle or phone number:
            </p>

            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {availableUsers
                .filter(u => Boolean(u && u.uid && u.uid !== currentUser?.uid))
                .map(user => (
                  <button
                    key={user.uid}
                    type="button"
                    onClick={() => handleStartDirectChat(user)}
                    className="w-full text-left p-2.5 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center space-x-3 border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700"
                  >
                    <img
                      src={user?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                      alt={user?.displayName || user?.username || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                          {user?.displayName || user?.username || 'User'}
                        </p>
                        {user?.username && (
                          <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                            @{user.username}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {user?.phoneNumber || user?.statusMessage}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* New Group Chat Modal */}
      {showNewGroupModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <form
            onSubmit={handleCreateGroup}
            className="bg-white dark:bg-[#111114] rounded-3xl max-w-md w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white flex items-center space-x-2">
                <Users className="w-4 h-4" />
                <span>New Group Chat</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewGroupModal(false)}
                className="btn-icon-sm"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Group Subject
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Monochrome Design Systems"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-full text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Group Description
              </label>
              <input
                type="text"
                placeholder="Optional group topic"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-full text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Add Participants ({selectedGroupMemberIds.length} selected)
              </label>
              <div className="space-y-1 max-h-40 overflow-y-auto p-1">
                {availableUsers
                  .filter(u => Boolean(u && u.uid && u.uid !== currentUser?.uid))
                  .map(user => {
                    const isSelected = selectedGroupMemberIds.includes(user.uid);
                    return (
                      <button
                        key={user.uid}
                        type="button"
                        onClick={() => toggleGroupMember(user.uid)}
                        className={`w-full text-left p-2 rounded-2xl flex items-center justify-between text-xs border ${
                          isSelected
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-semibold'
                            : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 truncate">
                          <img
                            src={user?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                            alt={user?.displayName || user?.username || 'User'}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <span className="truncate">{user?.displayName || user?.username || 'User'}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4" />}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewGroupModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!groupName.trim()}
                className="btn-primary"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Community Hub Modal */}
      {showNewCommunityModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
          <form
            onSubmit={handleCreateCommunity}
            className="bg-white dark:bg-[#111114] rounded-3xl max-w-md w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white flex items-center space-x-2">
                <Layers className="w-4 h-4" />
                <span>Create New Community Hub</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewCommunityModal(false)}
                className="btn-icon-sm"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Community Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. GlobalChat Designers & Creators"
                value={communityName}
                onChange={(e) => setCommunityName(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-full text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Community Description
              </label>
              <input
                type="text"
                placeholder="Topic, rules, or announcement overview..."
                value={communityDesc}
                onChange={(e) => setCommunityDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-full text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
              />
            </div>

            {/* Multi-Tier Topic Sub-Channels */}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Topic Sub-Channels ({communityChannels.length})
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {communityChannels.map((ch, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <span>{ch}</span>
                    {communityChannels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSubChannel(idx)}
                        className="text-zinc-400 hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Add channel (e.g. 🎨 Showcase)"
                  value={newChannelInput}
                  onChange={(e) => setNewChannelInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-full text-zinc-950 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubChannel}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  + Add
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Invite Members ({selectedCommunityMemberIds.length} selected)
              </label>
              <div className="space-y-1 max-h-32 overflow-y-auto p-1">
                {availableUsers
                  .filter(u => Boolean(u && u.uid && u.uid !== currentUser?.uid))
                  .map(user => {
                    const isSelected = selectedCommunityMemberIds.includes(user.uid);
                    return (
                      <button
                        key={user.uid}
                        type="button"
                        onClick={() => toggleCommunityMember(user.uid)}
                        className={`w-full text-left p-2 rounded-2xl flex items-center justify-between text-xs border ${
                          isSelected
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-semibold'
                            : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 truncate">
                          <img
                            src={user?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                            alt={user?.displayName || user?.username || 'User'}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <span className="truncate">{user?.displayName || user?.username || 'User'}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4" />}
                      </button>
                    );
                  })}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCommunityModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!communityName.trim()}
                className="btn-primary"
              >
                Launch Community
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tap & Hold Quick Actions Sheet for Inbox Conversation */}
      {longPressChat && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => {
              setLongPressChat(null);
              setShowDeleteConfirm(false);
            }}
          />
          <div className="relative w-full sm:max-w-sm bg-white dark:bg-[#121216] border-t sm:border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 animate-in slide-in-from-bottom duration-200">
            {/* Grab handle for mobile */}
            <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto my-2.5 sm:hidden" />

            <div className="px-5 pt-3 pb-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-3">
              <img
                src={longPressChat.avatar}
                alt={longPressChat.displayName}
                className="w-12 h-12 rounded-full object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-sm text-zinc-950 dark:text-white truncate">
                  {longPressChat.displayName}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                  {longPressChat.chat.type} chat · {longPressChat.chat.lastMessageText || 'No messages'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLongPressChat(null);
                  setShowDeleteConfirm(false);
                }}
                className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  togglePinChat(longPressChat.chat.id);
                  setLongPressChat(null);
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                <Pin className="w-4 h-4 text-zinc-500" />
                <span>{pinnedChatIds.includes(longPressChat.chat.id) ? 'Unpin Conversation' : 'Pin to Top'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(true);
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left flex items-center space-x-3 text-sm text-rose-600 dark:text-rose-400 transition font-semibold"
              >
                <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Delete Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Deleting Conversation */}
      {showDeleteConfirm && longPressChat && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xs bg-white dark:bg-[#18181D] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl text-center space-y-3 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-base text-zinc-950 dark:text-white">Delete Chat?</h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Deleting will permanently remove this entire chat and its message history from your inbox. This cannot be undone.
            </p>
            <div className="pt-2 flex flex-col space-y-2">
              <button
                type="button"
                onClick={async () => {
                  const idToDelete = longPressChat.chat.id;
                  setLongPressChat(null);
                  setShowDeleteConfirm(false);
                  await deleteChat(idToDelete);
                }}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition shadow-md active:scale-98"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-semibold text-xs transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile & Account Options Menu Popover Sheet */}
      {showBottomProfileMenu && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => setShowBottomProfileMenu(false)}
          />
          <div className="relative w-full sm:max-w-sm bg-white dark:bg-[#121216] border-t sm:border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 animate-in slide-in-from-bottom duration-200">
            {/* Grab handle for mobile */}
            <div className="w-10 h-1 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto my-2.5 sm:hidden" />

            <div className="px-5 pt-3 pb-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-3">
              <img
                src={
                  currentUser?.photoURL ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUser?.uid || 'user'}`
                }
                alt={currentUser?.displayName || 'User'}
                className="w-12 h-12 rounded-full object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm text-zinc-950 dark:text-white truncate">
                  {currentUser?.displayName || 'Signed In User'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {currentUser?.username ? `@${currentUser.username}` : currentUser?.email}
                </p>
                {currentUser?.phoneNumber && (
                  <p className="text-[10px] text-zinc-400 font-mono">
                    {currentUser.phoneNumber}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowBottomProfileMenu(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setShowBottomProfileMenu(false);
                  onOpenProfile?.('profile');
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                <User className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <span>Profile & Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowBottomProfileMenu(false);
                  onOpenProfile?.('privacy');
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                <Shield className="w-4 h-4 text-emerald-500" />
                <span>Privacy & Presence</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowBottomProfileMenu(false);
                  setAppLocked(true);
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                <Lock className="w-4 h-4 text-amber-500" />
                <span>Lock App Now</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowBottomProfileMenu(false);
                  onOpenConnect();
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                <UserPlus className="w-4 h-4 text-zinc-500" />
                <span>Add People & QR Code</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                }}
                className="w-full px-4 py-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-left flex items-center space-x-3 text-sm text-zinc-800 dark:text-zinc-200 transition font-medium"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-zinc-700" />
                )}
                <span>{theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}</span>
              </button>

              <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={async () => {
                    setShowBottomProfileMenu(false);
                    await logout();
                  }}
                  className="w-full px-4 py-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left flex items-center space-x-3 text-sm text-rose-600 dark:text-rose-400 transition font-semibold"
                >
                  <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Sign Out / Log Out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Browser Notification Unblock Guide Modal */}
      <NotificationHelpModal
        isOpen={showNotifHelpModal}
        onClose={() => setShowNotifHelpModal(false)}
        onGranted={() => setPromptDismissed(true)}
      />
    </div>
  );
};
