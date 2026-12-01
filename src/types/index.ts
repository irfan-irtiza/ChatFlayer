export interface PrivacySettings {
  activeStatus: 'everyone' | 'contacts' | 'nobody' | 'except';
  readReceipts: boolean;
  lastSeen: 'everyone' | 'contacts' | 'nobody';
  biometricAppLock: boolean;
}

export interface UserProfile {
  uid: string;
  username?: string;
  phoneNumber?: string;
  displayName: string;
  email: string;
  photoURL?: string;
  statusMessage?: string;
  isOnline?: boolean;
  lastSeen?: string;
  lastActiveAt?: number;
  publicKey?: string;
  twoFactorEnabled?: boolean;
  twoFactorPin?: string;
  pinnedChatIds?: string[];
  privacySettings?: PrivacySettings;
  isGuest?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FloatingNote {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string; // max 60 chars
  musicTrack?: string;
  createdAt: string;
}

export type ChatType = 'direct' | 'group' | 'community' | 'broadcast';

export type ChatTheme = 'obsidian' | 'default' | 'flare' | 'sunset' | 'midnight' | 'emerald' | 'cyber';

export type ChatWallpaper = 'dots' | 'dot-matrix' | 'aurora' | 'minimal-solid' | 'blueprint';

export type GeminiModelTier =
  | 'gc-neural-turbo'
  | 'gc-omni-reasoner'
  | 'gc-nano-instant'
  | 'gemini-3.8-flash'
  | 'gemini-4-argon'
  | 'gemini-3.1-flash-lite';

export interface GroundingCitation {
  uri: string;
  title: string;
  type: 'web' | 'maps';
}

export interface CommunitySubChannel {
  id: string;
  name: string;
  icon?: string;
  category: 'announcements' | 'general' | 'voice' | 'topic';
  unreadCount?: number;
}

export interface Chat {
  id: string;
  type: ChatType;
  name?: string;
  customNickname?: string;
  customNicknames?: Record<string, string>; // targetUid -> nickname
  userNicknames?: Record<string, Record<string, string>>; // viewerUid -> (targetUid -> nickname)
  customRingtone?: string;
  description?: string;
  avatarUrl?: string;
  memberIds: string[];
  memberProfiles?: Record<string, { displayName?: string; photoURL?: string; username?: string }>;
  adminIds?: string[];
  subscriberCount?: number;
  parentCommunityId?: string;
  subChannels?: CommunitySubChannel[];
  activeSubChannelId?: string;
  theme?: ChatTheme;
  wallpaper?: ChatWallpaper;
  lowDataMode?: boolean;
  ringtone?: 'default' | 'aurora' | 'synth' | 'silent';
  vanishMode?: boolean;
  screenshotBlocked?: boolean;
  screenshotBlockedBy?: string;
  disappearingTimer?: number; // 0 = off, 86400 = 24h, 604800 = 7d, 7776000 = 90d
  lastMessageText?: string;
  lastMessageSenderId?: string;
  lastMessageTimestamp?: string;
  lastMessageReadBy?: string[];
  lastReadTimestamp?: Record<string, number>;
  lastReadMessageId?: Record<string, string>;
  unreadCounts?: Record<string, number>;
  isEncrypted?: boolean;
  isPinned?: boolean;
  createdAt: string;
  updatedAt?: string;
  typingUserIds?: string[];
  typingUsers?: Record<string, number>;
}

export type MediaType =
  | 'none'
  | 'image'
  | 'video'
  | 'audio'
  | 'file'
  | 'sticker'
  | 'gif'
  | 'poll'
  | 'split_bill'
  | 'event'
  | 'payment'
  | 'watch_party'
  | 'product';

export interface MessageReaction {
  [emoji: string]: string[]; // array of userIds who reacted
}

export interface PollOption {
  id: string;
  text: string;
  voterIds: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
  allowMultiple?: boolean;
}

export interface SplitBillParticipant {
  uid: string;
  name: string;
  amount: number;
  hasPaid: boolean;
}

export interface SplitBillData {
  title: string;
  totalAmount: number;
  currency: string;
  participants: SplitBillParticipant[];
}

export interface EventData {
  title: string;
  dateTime: string;
  location: string;
  goingIds: string[];
  maybeIds: string[];
  declinedIds: string[];
}

export interface PaymentData {
  amount: number;
  currency: string;
  note: string;
  method: 'UPI' | 'Card' | 'Wallet';
  status: 'completed' | 'pending';
  recipientName: string;
}

export interface WatchPartyData {
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  duration: string;
  activeViewers: number;
}

export interface ProductItem {
  id: string;
  name: string;
  price: number;
  currency: string;
  category: string;
  imageUrl: string;
  description: string;
}

export interface Message {
  id: string;
  chatId: string;
  subChannelId?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  text?: string;
  ciphertext?: string;
  iv?: string;
  isEncrypted?: boolean;
  isStarred?: boolean;
  isEdited?: boolean;
  editedAt?: string;
  isViewOnce?: boolean;
  viewedBy?: string[];
  isVanish?: boolean;
  isHdMedia?: boolean;
  mediaFilter?: string;
  mediaType: MediaType;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: string;
  transcript?: string;
  aiModel?: string;
  citations?: GroundingCitation[];
  poll?: PollData;
  splitBill?: SplitBillData;
  event?: EventData;
  payment?: PaymentData;
  watchParty?: WatchPartyData;
  product?: ProductItem;
  storyReply?: StoryReplyData;
  reactions?: MessageReaction;
  status?: 'sending' | 'sent' | 'delivered' | 'read';
  readBy: string[]; // array of userIds
  readAt?: Record<string, string>; // userId -> timestamp
  createdAt: string;
}

export interface StoryReplyData {
  storyId: string;
  storyMediaUrl?: string;
  storyMediaType?: 'image' | 'video';
  storyText?: string;
  storyAuthorName?: string;
}

export type StoryFontStyle = 'classic' | 'modern' | 'neon' | 'typewriter' | 'strong' | 'serif' | 'bubble' | 'signature';
export type StoryTextBgStyle = 'none' | 'solid-black' | 'solid-white' | 'glass';

export interface StoryTextLayer {
  id: string;
  text: string;
  fontStyle?: StoryFontStyle;
  textColor?: string;
  textBgStyle?: StoryTextBgStyle;
  textAlign?: 'left' | 'center' | 'right';
  textSize?: number;
  x: number; // percentage 5..95
  y: number; // percentage 5..95
}

export interface StoryQuizSticker {
  question: string;
  options: string[];
  correctOptionIdx: number;
  votes?: Record<number, string[]>;
}

export interface StoryFloatingSticker {
  id: string;
  content: string;
  x: number; // percentage 10..90
  y: number; // percentage 15..85
  scale?: number;
  rotation?: number;
}

export interface StoryViewerInfo {
  uid: string;
  name: string;
  displayName?: string;
  avatar?: string;
  avatarUrl?: string;
  username?: string;
  viewedAt: string;
  reaction?: string;
  hasLiked?: boolean;
}

export interface StoryMediaAdjustments {
  scale?: number; // 0.5 to 3
  panX?: number; // -200 to 200 px
  panY?: number; // -300 to 300 px
  rotation?: number; // 0, 90, 180, 270 deg
  fitMode?: 'cover' | 'contain';
  isFlipped?: boolean;
}

export interface Story {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  mediaAdjustments?: StoryMediaAdjustments;
  text?: string;
  fontStyle?: StoryFontStyle;
  textColor?: string;
  textBgStyle?: StoryTextBgStyle;
  textAlign?: 'left' | 'center' | 'right';
  textSize?: number;
  textPosition?: 'top' | 'center' | 'bottom';
  filter?: string;
  drawingDataUrl?: string;
  musicSticker?: string;
  pollQuestion?: string;
  pollOptions?: [string, string];
  pollVotes?: { [optionIdx: number]: string[] };
  locationSticker?: string;
  mentionSticker?: string;
  questionPrompt?: string;
  emojiSlider?: { emoji: string; question: string; value?: number };
  countdownSticker?: { title: string; timeLabel: string };
  quizSticker?: StoryQuizSticker;
  timeSticker?: string;
  temperatureSticker?: string;
  hashtagSticker?: string;
  addYoursPrompt?: string;
  sparklesEffect?: boolean;
  vignetteEffect?: boolean;
  textLayers?: StoryTextLayer[];
  floatingStickers?: StoryFloatingSticker[];
  audience?: 'everyone' | 'close_friends';
  actionLink?: string;
  backgroundGradient?: string;
  createdAt: string;
  expiresAt: string;
  viewsCount: number;
  viewers?: StoryViewerInfo[];
  lastReaction?: {
    actorUid: string;
    actorName: string;
    actorAvatar?: string;
    emoji: string;
    timestamp: number;
  };
}

/**
 * Determines whether an 24-hour story has exceeded its 24-hour lifetime.
 * Stories expire exactly 24 hours (86,400,000 ms) after creation or at `expiresAt`.
 */
export const isStoryExpired = (story?: Story | null, now = Date.now()): boolean => {
  if (!story) return true;
  if (story.expiresAt) {
    const exp = new Date(story.expiresAt).getTime();
    if (!isNaN(exp) && exp > 0) {
      return exp <= now;
    }
  }
  if (story.createdAt) {
    const created = new Date(story.createdAt).getTime();
    if (!isNaN(created) && created > 0) {
      return created + 86400000 <= now;
    }
  }
  return false;
};

/**
 * Safely parse any timestamp value (ISO string, epoch ms, Date string) into epoch milliseconds.
 * Returns 0 if invalid or empty.
 */
export function getChatTimestampMs(chat: {
  lastMessageTimestamp?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
}): number {
  if (chat.lastMessageTimestamp) {
    const parsed = new Date(chat.lastMessageTimestamp).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (chat.updatedAt) {
    const parsed = new Date(chat.updatedAt).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (chat.createdAt) {
    const parsed = new Date(chat.createdAt).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

/**
 * Cleanly format chat timestamp for list view (compact timestamp format).
 * - "Just now" or short time string preserved if unparseable
 * - Today -> "1:18 AM"
 * - Yesterday -> "Yesterday"
 * - Past week -> "Mon", "Tue", etc.
 * - Older -> "Nov 7"
 */
export function formatChatDisplayTime(timestampStr?: string | null): string {
  if (!timestampStr) return '';
  const parsed = new Date(timestampStr);
  if (isNaN(parsed.getTime())) {
    return timestampStr; // Fallback to raw string if "Just now" or already short
  }
  const now = new Date();
  const isToday = now.toDateString() === parsed.toDateString();
  if (isToday) {
    return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (yesterday.toDateString() === parsed.toDateString()) {
    return 'Yesterday';
  }
  const diffDays = Math.floor((now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) {
    return parsed.toLocaleDateString([], { weekday: 'short' });
  }
  return parsed.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export interface AudioRoom {
  id: string;
  title: string;
  topic: string;
  hostName: string;
  hostAvatar: string;
  speakers: { uid: string; name: string; avatar: string; isSpeaking: boolean }[];
  listenersCount: number;
  isLive: boolean;
}

export type CallStatus = 'connecting' | 'ringing' | 'connected' | 'ended' | 'rejected' | 'missed';

export interface CallSession {
  id: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  status: CallStatus;
  type: 'audio' | 'video';
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  callerCandidates?: any[];
  calleeCandidates?: any[];
  createdAt: string;
  connectedAt?: number;
  endedAt?: string;
}
