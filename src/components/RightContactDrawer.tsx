import React, { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Palette,
  Clock,
  Image as ImageIcon,
  Phone,
  Video,
  Copy,
  Check,
  Users,
  Edit3,
  Bell,
  AtSign,
  MessageCircle,
  CameraOff,
  ShieldAlert
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { ChatTheme, ChatWallpaper, UserProfile } from '../types';
import { isUserOnline, getUserActivityStatus } from '../utils/presence';

interface RightContactDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSecurity: () => void;
  onViewMedia: (url: string, type: 'image' | 'video') => void;
}

const THEME_OPTIONS: { id: ChatTheme; name: string; swatch: string }[] = [
  { id: 'obsidian', name: 'Pure Monochrome (Default)', swatch: 'bg-white border border-zinc-400' },
  { id: 'flare', name: 'Noir Studio Contrast', swatch: 'bg-zinc-800' },
  { id: 'sunset', name: 'Graphite Slate', swatch: 'bg-zinc-600' },
  { id: 'cyber', name: 'Carbon Matte', swatch: 'bg-zinc-900' },
  { id: 'midnight', name: 'Silver Frost', swatch: 'bg-zinc-300' }
];

const WALLPAPER_OPTIONS: { id: ChatWallpaper; label: string }[] = [
  { id: 'dot-matrix', label: 'Dot Grid' },
  { id: 'aurora', label: 'Noir Grain' },
  { id: 'minimal-solid', label: 'Pitch Solid' }
];

const RINGTONE_OPTIONS = ['Monochrome Pulse (Default)', 'Signal Chime', 'Analog Click', 'Minimalist Bell'];

export const RightContactDrawer: React.FC<RightContactDrawerProps> = ({
  isOpen,
  onClose,
  onOpenSecurity,
  onViewMedia
}) => {
  const {
    activeChat,
    messages,
    chats,
    selectChat,
    availableUsers,
    setChatTheme,
    setChatCustomization,
    setDisappearingMessages,
    toggleScreenshotBlock,
    startVoiceCall,
    startVideoCall,
    sendMessage,
    onlineUserIds
  } = useChat();
  const { currentUser } = useAuth();

  const [copiedHandle, setCopiedHandle] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [isFollowing, setIsFollowing] = useState(false);

  if (!isOpen || !activeChat) return null;

  const targetDirectUser: UserProfile | null = (() => {
    if (activeChat.type !== 'direct' || !currentUser) return null;
    const otherId = activeChat.memberIds?.find(id => id && id !== currentUser.uid);
    if (!otherId) return null;
    const fromAvailable = availableUsers.find(u => u && u.uid === otherId);
    if (fromAvailable) return fromAvailable;
    const fromProfiles = activeChat.memberProfiles && (activeChat.memberProfiles[otherId] as UserProfile);
    if (fromProfiles) return fromProfiles;
    return {
      uid: otherId,
      email: '',
      displayName: activeChat.name || 'Contact',
      username: (activeChat.name || 'user').toLowerCase().replace(/\s+/g, ''),
      photoURL: activeChat.avatarUrl || undefined,
      isOnline: false,
      lastSeen: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  })();

  const peerId =
    activeChat.type === 'direct'
      ? (targetDirectUser?.uid || activeChat.memberIds?.find(id => id !== currentUser?.uid))
      : null;

  const currentNickname =
    peerId && currentUser
      ? (activeChat.userNicknames?.[currentUser.uid]?.[peerId] || activeChat.customNicknames?.[peerId])
      : (activeChat.type !== 'direct' ? activeChat.customNickname : undefined);

  const displayName =
    currentNickname ||
    (activeChat.type === 'direct' && targetDirectUser
      ? targetDirectUser.displayName || targetDirectUser.username
      : activeChat.name) ||
    'Contact';

  const displayAvatar =
    (activeChat.type === 'direct' && targetDirectUser?.photoURL) ||
    activeChat.avatarUrl ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop&q=80';

  const sharedMedia = messages.filter(
    m => (m.mediaType === 'image' || m.mediaType === 'video') && m.mediaUrl
  );

  const handleCopyUsername = (handle: string) => {
    navigator.clipboard.writeText(`@${handle}`);
    setCopiedHandle(true);
    setTimeout(() => setCopiedHandle(false), 1800);
  };

  const handleClearNickname = () => {
    if (!currentUser) return;
    if (activeChat.type === 'direct' && peerId) {
      const nextUserNicknames = { ...(activeChat.userNicknames || {}) };
      if (nextUserNicknames[currentUser.uid]) {
        const userMap = { ...nextUserNicknames[currentUser.uid] };
        delete userMap[peerId];
        nextUserNicknames[currentUser.uid] = userMap;
      }
      const nextCustomNicknames = { ...(activeChat.customNicknames || {}) };
      delete nextCustomNicknames[peerId];

      setChatCustomization(activeChat.id, {
        userNicknames: nextUserNicknames,
        customNicknames: nextCustomNicknames,
        customNickname: ''
      });
    } else {
      setChatCustomization(activeChat.id, { customNickname: '' });
    }
    setNicknameInput('');
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const trimmed = nicknameInput.trim();

    if (activeChat.type === 'direct' && peerId) {
      if (trimmed) {
        const nextUserNicknames = {
          ...(activeChat.userNicknames || {}),
          [currentUser.uid]: {
            ...((activeChat.userNicknames || {})[currentUser.uid] || {}),
            [peerId]: trimmed
          }
        };
        const nextCustomNicknames = {
          ...(activeChat.customNicknames || {}),
          [peerId]: trimmed
        };

        setChatCustomization(activeChat.id, {
          userNicknames: nextUserNicknames,
          customNicknames: nextCustomNicknames,
          customNickname: '' // clear global to avoid leaking to other user
        });
      } else {
        handleClearNickname();
      }
    } else {
      setChatCustomization(activeChat.id, { customNickname: trimmed });
    }
    setNicknameInput('');
  };

  const handleString =
    targetDirectUser?.username ||
    (targetDirectUser?.displayName || activeChat.name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '');

  const isTargetOnline = targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  const targetActivityStatus = targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';

  return (
    <aside className="w-full sm:w-80 lg:w-[355px] h-full border-l border-zinc-200 dark:border-zinc-900 bg-white dark:bg-[#050505] flex flex-col shrink-0 z-20 animate-in slide-in-from-right duration-200">
      {/* Scrollable Editorial Profile & Settings Container */}
      <div className="flex-1 overflow-y-auto pb-6">
        {/* Reference Screen 3: Dramatic B&W Portrait Hero Header ("Annette Black") */}
        <div className="relative h-56 w-full bg-zinc-950 overflow-hidden">
          <img
            src={displayAvatar}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-black/50 dark:from-[#050505] dark:via-[#050505]/30 dark:to-black/50" />

          {/* Top Overlay Controls: Back Arrow + Online Indicator */}
          <div className="absolute top-3 inset-x-4 flex items-center justify-between z-10">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center border border-white/15"
              title="Close Profile Drawer"
              aria-label="Close Profile Drawer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center gap-1.5 text-[11px] font-medium text-white">
              <span>{isTargetOnline ? 'Active now' : (targetActivityStatus || 'Active recently')}</span>
              <span className={`w-2 h-2 rounded-full ${isTargetOnline ? 'bg-emerald-500 shadow-[0_0_8px_rgba(34,197,94,0.85)]' : 'bg-zinc-400'}`} />
            </div>
          </div>

          {/* Bottom Name & @Handle Overlay */}
          <div className="absolute bottom-2 inset-x-4 flex items-end justify-between z-10">
            <div className="min-w-0 pr-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-white truncate">
                {displayName}
              </h2>
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                @{handleString}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopyUsername(handleString)}
              className="w-9 h-9 rounded-full bg-zinc-900/80 dark:bg-white/15 hover:bg-black dark:hover:bg-white dark:hover:text-black text-white backdrop-blur-md flex items-center justify-center border border-white/20 shrink-0"
              title="Copy @handle"
              aria-label="Copy @handle"
            >
              {copiedHandle ? <Check className="w-4 h-4" /> : <AtSign className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="px-4 pt-3 space-y-5">
          {/* Contact Bio & Security Summary */}
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-zinc-100 dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    {targetDirectUser ? 'About / Status' : 'Description'}
                  </p>
                  <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {targetDirectUser?.statusMessage || activeChat.description || 'No status message set.'}
                  </p>
                  {targetDirectUser?.phoneNumber && (
                    <p className="text-[11px] text-zinc-500 font-mono flex items-center gap-1.5 pt-1">
                      <Phone className="w-3 h-3" />
                      <span>{targetDirectUser.phoneNumber}</span>
                    </p>
                  )}
                  {targetDirectUser?.email && (
                    <p className="text-[11px] text-zinc-500 font-mono flex items-center gap-1.5">
                      <AtSign className="w-3 h-3" />
                      <span>{targetDirectUser.email}</span>
                    </p>
                  )}
                </div>

                {/* E2EE Cryptographic Safety Badge */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                    <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 truncate">
                        256-Bit Signal E2EE Verified
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                        Hardware-enclave private key verified
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSecurity}
                    className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                  >
                    View Keys
                  </button>
                </div>
              </div>

              {/* Direct Call / Action Bar */}
              <div className="space-y-2">

                {targetDirectUser && targetDirectUser.uid !== currentUser?.uid && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => startVoiceCall(targetDirectUser)}
                      className="btn-secondary"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Audio Call</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startVideoCall(targetDirectUser)}
                      className="btn-secondary"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Video Call</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Per-Chat Custom Nickname & Ringtone Identity */}
              <div className="p-3.5 rounded-3xl bg-zinc-100 dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Custom Chat Identity & Nickname</span>
                </div>
                <form onSubmit={handleSaveNickname} className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder={currentNickname || 'Set custom nickname...'}
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs rounded-full bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                  <button
                    type="submit"
                    className="btn-primary !px-3.5 !py-1.5 !text-xs shrink-0"
                  >
                    Save
                  </button>
                  {currentNickname && (
                    <button
                      type="button"
                      onClick={handleClearNickname}
                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded-full bg-zinc-200 dark:bg-zinc-800 hover:bg-rose-500 hover:text-white text-zinc-600 dark:text-zinc-300 transition shrink-0"
                      title="Remove nickname"
                    >
                      Clear
                    </button>
                  )}
                </form>

                <div className="pt-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400 flex items-center space-x-1 mb-1">
                    <Bell className="w-3 h-3" />
                    <span>Custom Ringtone & Vibration</span>
                  </label>
                  <select
                    value={activeChat.customRingtone || RINGTONE_OPTIONS[0]}
                    onChange={(e) =>
                      setChatCustomization(activeChat.id, { customRingtone: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-full bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-white"
                  >
                    {RINGTONE_OPTIONS.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Theme & Canvas Styler */}
              <div className="space-y-2">
                <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Monochrome Surface & Canvas Styler</span>
                </div>
                <div className="space-y-1.5">
                  {THEME_OPTIONS.map((t) => {
                    const isCurrent = (activeChat.theme || 'obsidian') === t.id;
                    const isTargetOnline = targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  const targetActivityStatus = targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';

  return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setChatTheme(activeChat.id, t.id)}
                        className={`w-full px-3.5 py-2 rounded-full text-xs flex items-center justify-between border ${
                          isCurrent
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-semibold'
                            : 'bg-zinc-100 dark:bg-[#111114] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span>{t.name}</span>
                        <span className={`w-3.5 h-3.5 rounded-full ${t.swatch}`} />
                      </button>
                    );
                  })}
                </div>

                <div className="segmented-track pt-1">
                  {WALLPAPER_OPTIONS.map((wp) => {
                    const isCurrent = (activeChat.wallpaper || 'dot-matrix') === wp.id;
                    const isTargetOnline = targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  const targetActivityStatus = targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';

  return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => setChatCustomization(activeChat.id, { wallpaper: wp.id })}
                        className={`segmented-tab flex-1 !px-2 !text-[10px] ${
                          isCurrent ? 'segmented-tab-active' : ''
                        }`}
                      >
                        {wp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Disappearing Messages Timer */}
              <div className="space-y-2">
                <div className="flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Disappearing Chats Timer</span>
                </div>
                <div className="segmented-track">
                  {[
                    { label: 'Off', seconds: 0 },
                    { label: '24h', seconds: 86400 },
                    { label: '7d', seconds: 604800 },
                    { label: '90d', seconds: 7776000 }
                  ].map((opt) => {
                    const active = (activeChat.disappearingTimer || 0) === opt.seconds;
                    const isTargetOnline = targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  const targetActivityStatus = targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';

  return (
                      <button
                        key={opt.seconds}
                        type="button"
                        onClick={() => setDisappearingMessages(activeChat.id, opt.seconds)}
                        className={`segmented-tab flex-1 ${
                          active ? 'segmented-tab-active' : ''
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Anti-Screenshot Privacy Shield Control */}
              {(() => {
                const isIrfan = currentUser?.email?.toLowerCase().trim() === 'admin@chatflayer.app';
                const isBlocked = Boolean(activeChat.screenshotBlocked);
                const isTargetOnline = targetDirectUser ? isUserOnline(targetDirectUser, onlineUserIds) : false;
  const targetActivityStatus = targetDirectUser ? getUserActivityStatus(targetDirectUser, onlineUserIds) : '';

  return (
                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            isBlocked
                              ? 'bg-rose-500/20 text-rose-400'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          <CameraOff className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-zinc-950 dark:text-white">
                            Block Screenshots
                          </p>
                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                            {isBlocked
                              ? 'Other participants cannot take screenshots'
                              : 'Screenshots allowed for participants'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleScreenshotBlock(activeChat.id)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                          isBlocked ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                        role="switch"
                        aria-checked={isBlocked}
                        title="Toggle screenshot blocking"
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                            isBlocked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                    {isBlocked && (
                      <p className="text-[10px] text-rose-400 bg-rose-500/10 p-2 rounded-xl border border-rose-500/20">
                        🔒 Screenshots and screen captures are blocked in this chat for all participants.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Shared Media */}
              {sharedMedia.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <span className="flex items-center space-x-1.5">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Shared Media</span>
                    </span>
                    <span className="font-mono">{sharedMedia.length}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {sharedMedia.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onViewMedia(
                            item.mediaUrl!,
                            item.mediaType === 'video' ? 'video' : 'image'
                          )
                        }
                        className="aspect-square rounded-xl overflow-hidden hover:opacity-90 border border-zinc-200 dark:border-zinc-800"
                      >
                        <img
                          src={item.mediaUrl}
                          alt={item.mediaName || 'Media'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Encryption Verification Card */}
              <button
                type="button"
                onClick={onOpenSecurity}
                className="w-full text-left p-3.5 rounded-3xl bg-zinc-100 dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 hover:border-black dark:hover:border-white flex items-start space-x-3 transition"
              >
                <Lock className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-zinc-950 dark:text-white">
                    Signal Protocol & 256-Bit E2EE
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Messages, calls, and cloud backups are end-to-end encrypted. Tap to verify safety code.
                  </p>
                </div>
              </button>
        </div>
      </div>
    </aside>
  );
};
