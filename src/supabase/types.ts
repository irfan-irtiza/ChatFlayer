import { UserProfile, Chat, Message, Story, CallSession, MessageReaction } from '../types';

export interface DbUserRow {
  id: string;
  username: string;
  display_name: string;
  email?: string | null;
  photo_url?: string | null;
  phone_number?: string | null;
  status_message?: string | null;
  is_online?: boolean;
  last_seen?: string | null;
  public_key?: string | null;
  two_factor_enabled?: boolean;
  two_factor_pin?: string | null;
  privacy_settings?: any;
  created_at?: string;
  updated_at?: string;
}

export interface DbChatRow {
  id: string;
  type?: string | null;
  name?: string | null;
  custom_nickname?: string | null;
  custom_nicknames?: Record<string, string> | null;
  user_nicknames?: Record<string, Record<string, string>> | null;
  custom_ringtone?: string | null;
  wallpaper?: string | null;
  theme?: string | null;
  vanish_mode?: boolean;
  avatar_url?: string | null;
  description?: string | null;
  member_ids: string[];
  member_profiles?: Record<string, { displayName?: string; photoURL?: string; username?: string }>;
  admin_ids?: string[];
  sub_channels?: any[];
  active_sub_channel_id?: string | null;
  last_message_text?: string | null;
  last_message_sender_id?: string | null;
  last_message_timestamp?: string | null;
  last_message_read_by?: string[];
  unread_counts?: Record<string, number>;
  is_encrypted?: boolean;
  screenshot_blocked?: boolean;
  screenshot_blocked_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DbMessageRow {
  id: string;
  chat_id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar?: string | null;
  text?: string | null;
  ciphertext?: string | null;
  iv?: string | null;
  is_encrypted?: boolean;
  media_type?: string | null;
  media_url?: string | null;
  media_name?: string | null;
  media_size?: string | null;
  is_edited?: boolean;
  is_view_once?: boolean;
  viewed_by?: string[];
  poll?: any;
  split_bill?: any;
  event?: any;
  payment?: any;
  watch_party?: any;
  product?: any;
  story_reply?: any;
  reactions?: MessageReaction;
  status?: string | null;
  read_by?: string[];
  read_at?: Record<string, string>;
  created_at: string;
  updated_at?: string;
}

export interface DbStoryRow {
  id: string;
  user_id: string;
  user_name: string;
  user_avatar?: string | null;
  media_url?: string | null;
  media_type?: string | null;
  media_adjustments?: any;
  text?: string | null;
  font_style?: string | null;
  text_color?: string | null;
  text_bg_style?: string | null;
  text_align?: string | null;
  text_size?: number | null;
  text_position?: string | null;
  filter?: string | null;
  drawing_data_url?: string | null;
  music_sticker?: string | null;
  poll_question?: string | null;
  poll_options?: any;
  poll_votes?: any;
  background_gradient?: string | null;
  views_count?: number;
  viewers?: any[];
  last_reaction?: any;
  created_at: string;
  expires_at: string;
}

export interface DbCallRow {
  id: string;
  caller_id: string;
  caller_name: string;
  caller_avatar?: string | null;
  receiver_id: string;
  receiver_name: string;
  receiver_avatar?: string | null;
  status: string;
  type: string;
  offer?: any;
  answer?: any;
  caller_candidates?: any[];
  callee_candidates?: any[];
  connected_at?: number | null;
  created_at: string;
  ended_at?: string | null;
}

export interface DbGlobalChatMessageRow {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar?: string | null;
  text?: string | null;
  media_url?: string | null;
  media_type?: string | null;
  reactions?: any;
  created_at: string;
}

// ==========================================
// MAPPERS: App Models <-> Supabase DB Rows
// ==========================================

export function mapUserFromDb(row: DbUserRow): UserProfile {
  return {
    uid: row.id,
    username: row.username,
    displayName: row.display_name,
    email: row.email || '',
    photoURL: row.photo_url || undefined,
    phoneNumber: row.phone_number || undefined,
    statusMessage: row.status_message || undefined,
    isOnline: Boolean(row.is_online),
    lastSeen: row.last_seen || 'Offline',
    publicKey: row.public_key || undefined,
    twoFactorEnabled: Boolean(row.two_factor_enabled),
    twoFactorPin: row.two_factor_pin || undefined,
    privacySettings: row.privacy_settings || {
      activeStatus: 'everyone',
      readReceipts: true,
      lastSeen: 'everyone',
      biometricAppLock: false
    },
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString()
  };
}

export function mapUserToDb(u: Partial<UserProfile> & { uid: string }): Partial<DbUserRow> {
  const row: Partial<DbUserRow> = { id: u.uid };
  const fallbackUsername = u.displayName
    ? u.displayName.toLowerCase().replace(/[^a-z0-9_]/g, '_')
    : (u.email ? u.email.split('@')[0] : `user_${u.uid.slice(0, 6)}`);

  if (u.username !== undefined) {
    row.username = u.username || fallbackUsername;
  }
  if (u.displayName !== undefined) {
    row.display_name = u.displayName || u.username || 'User';
  }
  if (u.email !== undefined) row.email = u.email;
  if (u.photoURL !== undefined) row.photo_url = u.photoURL;
  if (u.phoneNumber !== undefined) row.phone_number = u.phoneNumber;
  if (u.statusMessage !== undefined) row.status_message = u.statusMessage;
  if (u.isOnline !== undefined) row.is_online = u.isOnline;
  if (u.lastSeen !== undefined) row.last_seen = u.lastSeen;
  if (u.publicKey !== undefined) row.public_key = u.publicKey;
  if (u.twoFactorEnabled !== undefined) row.two_factor_enabled = u.twoFactorEnabled;
  // Never sync plaintext 2FA PIN to public.users
  if (u.privacySettings !== undefined) row.privacy_settings = u.privacySettings;
  if (u.updatedAt !== undefined) row.updated_at = u.updatedAt;
  return row;
}

export function mapChatFromDb(row: DbChatRow): Chat {
  return {
    id: row.id,
    type: (row.type as any) || 'direct',
    name: row.name || undefined,
    customNickname: row.custom_nickname || undefined,
    customNicknames: row.custom_nicknames || undefined,
    userNicknames: row.user_nicknames || undefined,
    customRingtone: row.custom_ringtone || undefined,
    wallpaper: (row.wallpaper as any) || undefined,
    theme: (row.theme as any) || undefined,
    vanishMode: Boolean(row.vanish_mode),
    avatarUrl: row.avatar_url || undefined,
    description: row.description || undefined,
    memberIds: Array.isArray(row.member_ids) ? row.member_ids : [],
    memberProfiles: row.member_profiles || {},
    adminIds: Array.isArray(row.admin_ids) ? row.admin_ids : [],
    subChannels: Array.isArray(row.sub_channels) ? row.sub_channels : [],
    activeSubChannelId: row.active_sub_channel_id || undefined,
    lastMessageText: row.last_message_text || undefined,
    lastMessageSenderId: row.last_message_sender_id || undefined,
    lastMessageTimestamp: row.last_message_timestamp || undefined,
    lastMessageReadBy: Array.isArray(row.last_message_read_by) ? row.last_message_read_by : [],
    unreadCounts: row.unread_counts || {},
    isEncrypted: Boolean(row.is_encrypted),
    screenshotBlocked: Boolean(row.screenshot_blocked),
    screenshotBlockedBy: row.screenshot_blocked_by || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString()
  };
}

export function mapChatToDb(c: Partial<Chat> & { id: string }): Partial<DbChatRow> {
  const row: Partial<DbChatRow> = { id: c.id };
  if (c.type !== undefined) row.type = c.type;
  if (c.name !== undefined) row.name = c.name;
  if (c.customNickname !== undefined) row.custom_nickname = c.customNickname || null;
  if (c.customNicknames !== undefined) row.custom_nicknames = c.customNicknames || {};
  if (c.userNicknames !== undefined) row.user_nicknames = c.userNicknames || {};
  if (c.customRingtone !== undefined) row.custom_ringtone = c.customRingtone || null;
  if (c.wallpaper !== undefined) row.wallpaper = c.wallpaper || null;
  if (c.theme !== undefined) row.theme = c.theme || null;
  if (c.vanishMode !== undefined) row.vanish_mode = Boolean(c.vanishMode);
  if (c.screenshotBlocked !== undefined) row.screenshot_blocked = Boolean(c.screenshotBlocked);
  if (c.screenshotBlockedBy !== undefined) row.screenshot_blocked_by = c.screenshotBlockedBy || null;
  if (c.avatarUrl !== undefined) row.avatar_url = c.avatarUrl;
  if (c.description !== undefined) row.description = c.description;
  if (c.memberIds !== undefined) row.member_ids = c.memberIds;
  if (c.memberProfiles !== undefined) row.member_profiles = c.memberProfiles;
  if (c.adminIds !== undefined) row.admin_ids = c.adminIds;
  if (c.subChannels !== undefined) row.sub_channels = c.subChannels;
  if (c.activeSubChannelId !== undefined) row.active_sub_channel_id = c.activeSubChannelId;
  if (c.lastMessageText !== undefined) row.last_message_text = c.lastMessageText;
  if (c.lastMessageSenderId !== undefined) row.last_message_sender_id = c.lastMessageSenderId;
  if (c.lastMessageTimestamp !== undefined) row.last_message_timestamp = c.lastMessageTimestamp;
  if (c.lastMessageReadBy !== undefined) row.last_message_read_by = c.lastMessageReadBy;
  if (c.unreadCounts !== undefined) row.unread_counts = c.unreadCounts;
  if (c.isEncrypted !== undefined) row.is_encrypted = c.isEncrypted;
  if (c.updatedAt !== undefined) row.updated_at = c.updatedAt;
  return row;
}

export function mapMessageFromDb(row: DbMessageRow): Message {
  return {
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderAvatar: row.sender_avatar || undefined,
    text: row.text || '',
    ciphertext: row.ciphertext || undefined,
    iv: row.iv || undefined,
    isEncrypted: Boolean(row.is_encrypted),
    mediaType: (row.media_type as any) || 'none',
    mediaUrl: row.media_url || undefined,
    mediaName: row.media_name || undefined,
    mediaSize: row.media_size || undefined,
    isEdited: Boolean(row.is_edited),
    isViewOnce: Boolean(row.is_view_once),
    viewedBy: Array.isArray(row.viewed_by) ? row.viewed_by : [],
    poll: row.poll || undefined,
    splitBill: row.split_bill || undefined,
    event: row.event || undefined,
    payment: row.payment || undefined,
    watchParty: row.watch_party || undefined,
    product: row.product || undefined,
    storyReply: row.story_reply || undefined,
    reactions: row.reactions || {},
    status: (row.status as any) || 'sent',
    readBy: Array.isArray(row.read_by) ? row.read_by : [],
    readAt: row.read_at || {},
    createdAt: row.created_at
  };
}

export function mapMessageToDb(m: Partial<Message> & { id: string; chatId: string; senderId: string; senderName: string }): Partial<DbMessageRow> {
  const row: Partial<DbMessageRow> = {
    id: m.id,
    chat_id: m.chatId,
    sender_id: m.senderId,
    sender_name: m.senderName
  };
  if (m.senderAvatar !== undefined) row.sender_avatar = m.senderAvatar;
  if (m.text !== undefined) row.text = m.text;
  if (m.ciphertext !== undefined) row.ciphertext = m.ciphertext;
  if (m.iv !== undefined) row.iv = m.iv;
  if (m.isEncrypted !== undefined) row.is_encrypted = m.isEncrypted;
  if (m.mediaType !== undefined) row.media_type = m.mediaType;
  if (m.mediaUrl !== undefined) row.media_url = m.mediaUrl;
  if (m.mediaName !== undefined) row.media_name = m.mediaName;
  if (m.mediaSize !== undefined) row.media_size = m.mediaSize;
  if (m.isEdited !== undefined) row.is_edited = m.isEdited;
  if (m.isViewOnce !== undefined) row.is_view_once = m.isViewOnce;
  if (m.viewedBy !== undefined) row.viewed_by = m.viewedBy;
  if (m.poll !== undefined) row.poll = m.poll;
  if (m.splitBill !== undefined) row.split_bill = m.splitBill;
  if (m.event !== undefined) row.event = m.event;
  if (m.payment !== undefined) row.payment = m.payment;
  if (m.watchParty !== undefined) row.watch_party = m.watchParty;
  if (m.product !== undefined) row.product = m.product;
  if (m.storyReply !== undefined) row.story_reply = m.storyReply;
  if (m.reactions !== undefined) row.reactions = m.reactions;
  if (m.status !== undefined) row.status = m.status;
  if (m.readBy !== undefined) row.read_by = m.readBy;
  if (m.readAt !== undefined) row.read_at = m.readAt;
  if (m.createdAt !== undefined) row.created_at = m.createdAt;
  return row;
}

export function mapStoryFromDb(row: DbStoryRow): Story {
  const extra = (row as any).interactive_stickers || {};
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatar: row.user_avatar || undefined,
    mediaUrl: row.media_url || undefined,
    mediaType: (row.media_type as any) || 'image',
    mediaAdjustments: row.media_adjustments || undefined,
    text: row.text || '',
    fontStyle: (row.font_style as any) || 'classic',
    textColor: row.text_color || '#FFFFFF',
    textBgStyle: (row.text_bg_style as any) || 'none',
    textAlign: (row.text_align as any) || 'center',
    textSize: row.text_size || 22,
    textPosition: (row.text_position as any) || 'center',
    filter: row.filter || 'normal',
    drawingDataUrl: row.drawing_data_url || undefined,
    musicSticker: row.music_sticker || undefined,
    pollQuestion: row.poll_question || undefined,
    pollOptions: row.poll_options || undefined,
    pollVotes: row.poll_votes || undefined,
    locationSticker: extra.locationSticker || undefined,
    mentionSticker: extra.mentionSticker || undefined,
    questionPrompt: extra.questionPrompt || undefined,
    emojiSlider: extra.emojiSlider || undefined,
    countdownSticker: extra.countdownSticker || undefined,
    floatingStickers: extra.floatingStickers || undefined,
    quizSticker: extra.quizSticker || undefined,
    timeSticker: extra.timeSticker || undefined,
    temperatureSticker: extra.temperatureSticker || undefined,
    hashtagSticker: extra.hashtagSticker || undefined,
    addYoursPrompt: extra.addYoursPrompt || undefined,
    sparklesEffect: Boolean(extra.sparklesEffect),
    vignetteEffect: Boolean(extra.vignetteEffect),
    textLayers: Array.isArray(extra.textLayers) ? extra.textLayers : undefined,
    actionLink: extra.actionLink || undefined,
    audience: extra.audience || 'everyone',
    backgroundGradient: row.background_gradient || undefined,
    viewsCount: row.views_count || 0,
    viewers: Array.isArray(row.viewers) ? row.viewers : [],
    lastReaction: row.last_reaction || undefined,
    createdAt: row.created_at,
    expiresAt: row.expires_at
  };
}

export function mapStoryToDb(s: Partial<Story> & { id: string; userId: string; userName: string; expiresAt: string }): Partial<DbStoryRow> {
  const row: Partial<DbStoryRow> = {
    id: s.id,
    user_id: s.userId,
    user_name: s.userName,
    expires_at: s.expiresAt
  };
  if (s.userAvatar !== undefined) row.user_avatar = s.userAvatar;
  if (s.mediaUrl !== undefined) row.media_url = s.mediaUrl;
  if (s.mediaType !== undefined) row.media_type = s.mediaType;
  if (s.mediaAdjustments !== undefined) row.media_adjustments = s.mediaAdjustments;
  if (s.text !== undefined) row.text = s.text;
  if (s.fontStyle !== undefined) row.font_style = s.fontStyle;
  if (s.textColor !== undefined) row.text_color = s.textColor;
  if (s.textBgStyle !== undefined) row.text_bg_style = s.textBgStyle;
  if (s.textAlign !== undefined) row.text_align = s.textAlign;
  if (s.textSize !== undefined) row.text_size = s.textSize;
  if (s.textPosition !== undefined) row.text_position = s.textPosition;
  if (s.filter !== undefined) row.filter = s.filter;
  if (s.drawingDataUrl !== undefined) row.drawing_data_url = s.drawingDataUrl;
  if (s.musicSticker !== undefined) row.music_sticker = s.musicSticker;
  if (s.pollQuestion !== undefined) row.poll_question = s.pollQuestion;
  if (s.pollOptions !== undefined) row.poll_options = s.pollOptions;
  if (s.pollVotes !== undefined) row.poll_votes = s.pollVotes;
  if (s.backgroundGradient !== undefined) row.background_gradient = s.backgroundGradient;
  if (s.viewsCount !== undefined) row.views_count = s.viewsCount;
  if (s.viewers !== undefined) row.viewers = s.viewers;

  (row as any).interactive_stickers = {
    locationSticker: s.locationSticker,
    mentionSticker: s.mentionSticker,
    questionPrompt: s.questionPrompt,
    emojiSlider: s.emojiSlider,
    countdownSticker: s.countdownSticker,
    floatingStickers: s.floatingStickers,
    quizSticker: s.quizSticker,
    timeSticker: s.timeSticker,
    temperatureSticker: s.temperatureSticker,
    hashtagSticker: s.hashtagSticker,
    addYoursPrompt: s.addYoursPrompt,
    sparklesEffect: s.sparklesEffect,
    vignetteEffect: s.vignetteEffect,
    textLayers: s.textLayers,
    actionLink: s.actionLink,
    audience: s.audience
  };
  if (s.lastReaction !== undefined) row.last_reaction = s.lastReaction;
  if (s.createdAt !== undefined) row.created_at = s.createdAt;
  return row;
}

export function mapCallFromDb(row: DbCallRow): CallSession {
  return {
    id: row.id,
    callerId: row.caller_id,
    callerName: row.caller_name,
    callerAvatar: row.caller_avatar || undefined,
    receiverId: row.receiver_id,
    receiverName: row.receiver_name,
    receiverAvatar: row.receiver_avatar || undefined,
    status: row.status as any,
    type: row.type as any,
    offer: row.offer || undefined,
    answer: row.answer || undefined,
    callerCandidates: Array.isArray(row.caller_candidates) ? row.caller_candidates : undefined,
    calleeCandidates: Array.isArray(row.callee_candidates) ? row.callee_candidates : undefined,
    createdAt: row.created_at,
    connectedAt: row.connected_at ? Number(row.connected_at) : undefined,
    endedAt: row.ended_at || undefined
  };
}

export function mapCallToDb(c: Partial<CallSession> & { id: string }): Partial<DbCallRow> {
  const row: Partial<DbCallRow> = { id: c.id };
  if (c.callerId !== undefined) row.caller_id = c.callerId;
  if (c.callerName !== undefined) row.caller_name = c.callerName;
  if (c.callerAvatar !== undefined) row.caller_avatar = c.callerAvatar;
  if (c.receiverId !== undefined) row.receiver_id = c.receiverId;
  if (c.receiverName !== undefined) row.receiver_name = c.receiverName;
  if (c.receiverAvatar !== undefined) row.receiver_avatar = c.receiverAvatar;
  if (c.status !== undefined) row.status = c.status;
  if (c.type !== undefined) row.type = c.type;
  if (c.offer !== undefined) row.offer = c.offer;
  if (c.answer !== undefined) row.answer = c.answer;
  if (c.callerCandidates !== undefined) row.caller_candidates = c.callerCandidates;
  if (c.calleeCandidates !== undefined) row.callee_candidates = c.calleeCandidates;
  if (c.connectedAt !== undefined) row.connected_at = Number(c.connectedAt);
  if (c.createdAt !== undefined) row.created_at = c.createdAt;
  if (c.endedAt !== undefined) row.ended_at = c.endedAt;
  return row;
}
