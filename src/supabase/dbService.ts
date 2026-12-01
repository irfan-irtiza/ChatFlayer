import { supabase, isSupabaseConfigured } from './config';
import {
  DbUserRow,
  DbChatRow,
  DbMessageRow,
  DbStoryRow,
  DbCallRow,
  DbGlobalChatMessageRow,
  mapUserFromDb,
  mapUserToDb,
  mapChatFromDb,
  mapChatToDb,
  mapMessageFromDb,
  mapMessageToDb,
  mapStoryFromDb,
  mapStoryToDb,
  mapCallFromDb,
  mapCallToDb
} from './types';
import { UserProfile, Chat, Message, Story, CallSession } from '../types';
import { RealtimeChannel } from '@supabase/supabase-js';

// Cache synced profile metadata per user to avoid redundant queries and update storms
const lastSyncedProfiles = new Map<string, string>();

export const supabaseDbService = {
  // =========================================================================
  // 1. USERS & DIRECTORY
  // =========================================================================
  async fetchUsers(): Promise<UserProfile[]> {
    if (!isSupabaseConfigured()) return [];
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) {
        console.warn('Supabase fetchUsers warning:', error.message);
        return [];
      }
      return (data as DbUserRow[]).map(mapUserFromDb);
    } catch (e) {
      console.warn('fetchUsers exception:', e);
      return [];
    }
  },

  async getUser(userId: string): Promise<UserProfile | null> {
    if (!isSupabaseConfigured() || !userId) return null;
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) return null;
      return mapUserFromDb(data as DbUserRow);
    } catch {
      return null;
    }
  },

  async getUserByEmail(email: string): Promise<UserProfile | null> {
    if (!isSupabaseConfigured() || !email) return null;
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .ilike('email', cleanEmail)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;
      return mapUserFromDb(data as DbUserRow);
    } catch {
      return null;
    }
  },

  async getUserByUsername(username: string): Promise<UserProfile | null> {
    if (!isSupabaseConfigured() || !username) return null;
    try {
      const cleanUsername = username.trim().toLowerCase();
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .ilike('username', cleanUsername)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) return null;
      return mapUserFromDb(data as DbUserRow);
    } catch {
      return null;
    }
  },

  async upsertUser(user: Partial<UserProfile> & { uid: string }): Promise<void> {
    if (!isSupabaseConfigured() || !user.uid) return;
    try {
      // Lightweight presence-only update to prevent excessive disk I/O, queries, and sync storms
      const isPresenceOnly = !user.displayName && !user.username && !user.photoURL && !user.statusMessage && !user.email;
      if (isPresenceOnly) {
        const patch: Record<string, any> = { updated_at: new Date().toISOString() };
        if (user.isOnline !== undefined) patch.is_online = Boolean(user.isOnline);
        if (user.lastSeen !== undefined) {
          patch.last_seen = user.lastSeen ? new Date(user.lastSeen).toISOString() : new Date().toISOString();
        }
        await supabase.from('users').update(patch).eq('id', user.uid);
        return;
      }

      // Protect existing real avatar from being clobbered by a dicebear fallback
      const isIncomingDicebear = typeof user.photoURL === 'string' && user.photoURL.includes('api.dicebear.com');
      let finalPhotoURL = user.photoURL;

      if (isIncomingDicebear || !user.photoURL) {
        let existing = await this.getUser(user.uid);
        if (!existing && user.email) {
          existing = await this.getUserByEmail(user.email);
        }
        if (!existing && user.username) {
          existing = await this.getUserByUsername(user.username);
        }
        if (existing?.photoURL && !existing.photoURL.includes('api.dicebear.com')) {
          finalPhotoURL = existing.photoURL;
        }
      }

      const row = mapUserToDb({
        ...user,
        photoURL: finalPhotoURL !== undefined ? finalPhotoURL : user.photoURL
      });
      row.updated_at = new Date().toISOString();

      const { error } = await supabase.from('users').upsert(row, { onConflict: 'id' });
      if (error) {
        console.warn('Supabase upsertUser error:', error.message);
      } else if (user.displayName || finalPhotoURL) {
        this.syncUserAcrossChats(user.uid, {
          displayName: user.displayName,
          photoURL: finalPhotoURL,
          username: user.username
        }).catch(() => {});
      }
    } catch (e) {
      console.warn('upsertUser exception:', e);
    }
  },

  async syncUserAcrossChats(userId: string, profile: { displayName?: string; photoURL?: string; username?: string }): Promise<void> {
    if (!isSupabaseConfigured() || !userId) return;
    const cacheKey = `${profile.displayName || ''}|${profile.photoURL || ''}|${profile.username || ''}`;
    if (lastSyncedProfiles.get(userId) === cacheKey) {
      return; // Profile already synced across chats in this session
    }

    try {
      // member_ids is JSONB in Supabase Postgres, so we must pass a valid JSON array string
      const { data: chats, error } = await supabase
        .from('chats')
        .select('id, member_profiles')
        .contains('member_ids', JSON.stringify([userId]));

      if (error || !chats) return;
      lastSyncedProfiles.set(userId, cacheKey);

      for (const c of chats) {
        const existingProfiles = (c as any).member_profiles || {};
        const currentP = existingProfiles[userId] || {};
        const newDisplayName = profile.displayName || currentP.displayName || 'User';
        const newPhotoURL = profile.photoURL || currentP.photoURL || '';
        const newUsername = profile.username || currentP.username || '';

        // Avoid pointless DB write and realtime ping if profile values didn't change
        if (
          currentP.displayName === newDisplayName &&
          currentP.photoURL === newPhotoURL &&
          currentP.username === newUsername
        ) {
          continue;
        }

        const updatedProfiles = {
          ...existingProfiles,
          [userId]: {
            ...currentP,
            displayName: newDisplayName,
            photoURL: newPhotoURL,
            username: newUsername
          }
        };
        // NOTE: Profile synchronization must NEVER overwrite updated_at (which reflects real message timing)
        await supabase
          .from('chats')
          .update({ member_profiles: updatedProfiles })
          .eq('id', (c as any).id);
      }
    } catch (e) {
      console.warn('syncUserAcrossChats exception:', e);
    }
  },

  trackPresence(userId: string, onOnlineUsersChange: (onlineIds: Set<string>) => void): () => void {
    if (!isSupabaseConfigured() || !userId) return () => {};

    const channel = supabase.channel('global_presence', {
      config: {
        presence: {
          key: userId
        }
      }
    });

    const syncState = () => {
      const state = channel.presenceState();
      const onlineSet = new Set<string>();
      Object.keys(state).forEach(key => {
        if (key) onlineSet.add(key);
      });
      onOnlineUsersChange(onlineSet);
    };

    channel
      .on('presence', { event: 'sync' }, syncState)
      .on('presence', { event: 'join' }, syncState)
      .on('presence', { event: 'leave' }, syncState)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString()
          });
        }
      });

    return () => {
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
    };
  },

  sendTyping(chatId: string, userId: string, isTyping: boolean): void {
    if (!isSupabaseConfigured() || !chatId || !userId) return;
    const channel = supabase.channel(`chat_activity_${chatId}`);
    channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId, isTyping, timestamp: Date.now() }
    }).catch(() => {});
  },

  subscribeToTyping(chatId: string, onTyping: (payload: { userId: string; isTyping: boolean; timestamp: number }) => void): () => void {
    if (!isSupabaseConfigured() || !chatId) return () => {};

    const channel = supabase.channel(`chat_activity_${chatId}`);
    channel
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload) onTyping(payload);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  subscribeToUsers(onUsersChanged: (users: UserProfile[]) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    let currentUsers: UserProfile[] = [];
    this.fetchUsers().then((users) => {
      if (users.length > 0) {
        currentUsers = users;
        onUsersChanged(users);
      }
    });

    const channel: RealtimeChannel = supabase
      .channel('public:users_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        (payload) => {
          if (payload.new && (payload.new as DbUserRow).id) {
            const updated = mapUserFromDb(payload.new as DbUserRow);
            const exists = currentUsers.some((u) => u.uid === updated.uid);
            if (exists) {
              currentUsers = currentUsers.map((u) => (u.uid === updated.uid ? { ...u, ...updated } : u));
            } else {
              currentUsers = [updated, ...currentUsers];
            }
            onUsersChanged(currentUsers);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  // =========================================================================
  // 2. CHATS & CONVERSATIONS
  // =========================================================================
  async fetchChats(userId: string): Promise<Chat[]> {
    if (!isSupabaseConfigured()) return [];
    try {
      // Query chats where member_ids contains the user ID
      const { data, error } = await supabase
        .from('chats')
        .select('*')
        .contains('member_ids', JSON.stringify([userId]))
        .order('updated_at', { ascending: false });

      if (error) {
        // Fallback query if contains fails on specific column types
        const { data: allChats, error: allErr } = await supabase
          .from('chats')
          .select('*')
          .order('updated_at', { ascending: false });
        if (!allErr && allChats) {
          const filtered = (allChats as DbChatRow[])
            .filter(c => Array.isArray(c.member_ids) && c.member_ids.includes(userId))
            .map(mapChatFromDb);
          return filtered;
        }
        return [];
      }
      return (data as DbChatRow[]).map(mapChatFromDb);
    } catch (e) {
      console.warn('fetchChats exception:', e);
      return [];
    }
  },

  async updateChat(chatId: string, updates: Partial<Chat>): Promise<void> {
    if (!isSupabaseConfigured() || !chatId) return;
    try {
      const row = mapChatToDb({ ...updates, id: chatId });
      delete (row as any).id;
      // Only set updated_at if explicitly requested or if actual message activity occurred
      if (updates.updatedAt) {
        row.updated_at = updates.updatedAt;
      } else if (updates.lastMessageTimestamp) {
        row.updated_at = updates.lastMessageTimestamp;
      } else {
        delete (row as any).updated_at;
      }
      const { error } = await supabase.from('chats').update(row).eq('id', chatId);
      if (error) console.warn('Supabase updateChat error:', error.message);
    } catch (e) {
      console.warn('updateChat exception:', e);
    }
  },

  async upsertChat(chat: Partial<Chat> & { id: string }): Promise<void> {
    if (!isSupabaseConfigured() || !chat.id) return;
    try {
      const row = mapChatToDb(chat);
      // Preserve explicit updated_at or message timestamp if supplied
      if (chat.updatedAt) {
        row.updated_at = chat.updatedAt;
      } else if (chat.lastMessageTimestamp) {
        row.updated_at = chat.lastMessageTimestamp;
      }

      // If member_ids is missing, perform an in-place update to prevent violating NOT NULL constraint
      if (!row.member_ids) {
        delete (row as any).id;
        const { error } = await supabase.from('chats').update(row).eq('id', chat.id);
        if (error) console.warn('Supabase updateChat partial error:', error.message);
        return;
      }

      row.created_at = row.created_at || new Date().toISOString();
      row.updated_at = row.updated_at || row.created_at;
      const { error } = await supabase.from('chats').upsert(row, { onConflict: 'id' });
      if (error) console.warn('Supabase upsertChat error:', error.message);
    } catch (e) {
      console.warn('upsertChat exception:', e);
    }
  },

  async deleteChat(chatId: string): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      await supabase.from('chats').delete().eq('id', chatId);
    } catch (e) {
      console.warn('deleteChat exception:', e);
    }
  },

  subscribeToChats(userId: string, onChatsChanged: (chats: Chat[]) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    let currentChats: Chat[] = [];
    this.fetchChats(userId).then((chats) => {
      currentChats = chats;
      onChatsChanged(chats);
    });

    const channel: RealtimeChannel = supabase
      .channel(`public:chats_user_${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chats' },
        (payload) => {
          if (payload.new && (payload.new as DbChatRow).id) {
            const row = payload.new as DbChatRow;
            const isMember = Array.isArray(row.member_ids) && row.member_ids.includes(userId);
            if (isMember) {
              const updatedChat = mapChatFromDb(row);
              const exists = currentChats.some((c) => c.id === updatedChat.id);
              if (exists) {
                currentChats = currentChats.map((c) => (c.id === updatedChat.id ? { ...c, ...updatedChat } : c));
              } else {
                currentChats = [updatedChat, ...currentChats];
              }
              onChatsChanged(currentChats);
            } else {
              currentChats = currentChats.filter((c) => c.id !== row.id);
              onChatsChanged(currentChats);
            }
          } else if (payload.eventType === 'DELETE' && payload.old) {
            currentChats = currentChats.filter((c) => c.id !== (payload.old as any).id);
            onChatsChanged(currentChats);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  // =========================================================================
  // 3. MESSAGES (Realtime Instant Messaging)
  // =========================================================================
  async fetchMessages(chatId: string): Promise<Message[]> {
    if (!isSupabaseConfigured()) return [];
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('chat_id', chatId)
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('Supabase fetchMessages error:', error.message);
        return [];
      }
      return (data as DbMessageRow[]).map(mapMessageFromDb);
    } catch (e) {
      console.warn('fetchMessages exception:', e);
      return [];
    }
  },

  async insertMessage(message: Partial<Message> & { id: string; chatId: string; senderId: string; senderName: string }): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const row = mapMessageToDb(message);
      row.created_at = row.created_at || new Date().toISOString();
      row.updated_at = row.created_at;

      const { error } = await supabase.from('messages').upsert(row, { onConflict: 'id' });
      if (error) console.warn('Supabase insertMessage error:', error.message);
    } catch (e) {
      console.warn('insertMessage exception:', e);
    }
  },

  async updateMessage(messageId: string, updates: Partial<Message>): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const patch: Record<string, any> = {};
      if (updates.text !== undefined) patch.text = updates.text;
      if (updates.reactions !== undefined) patch.reactions = updates.reactions;
      if (updates.readBy !== undefined) patch.read_by = updates.readBy;
      if (updates.readAt !== undefined) patch.read_at = updates.readAt;
      if (updates.status !== undefined) patch.status = updates.status;
      if (updates.isEdited !== undefined) patch.is_edited = updates.isEdited;
      if (updates.viewedBy !== undefined) patch.viewed_by = updates.viewedBy;
      if (updates.poll !== undefined) patch.poll = updates.poll;
      if (updates.splitBill !== undefined) patch.split_bill = updates.splitBill;

      const { error } = await supabase.from('messages').update(patch).eq('id', messageId);
      if (error) console.warn('Supabase updateMessage error:', error.message);
    } catch (e) {
      console.warn('updateMessage exception:', e);
    }
  },

  async deleteMessage(messageId: string): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      await supabase.from('messages').delete().eq('id', messageId);
    } catch (e) {
      console.warn('deleteMessage exception:', e);
    }
  },

  subscribeToMessages(chatId: string, onMessagesChanged: (messages: Message[]) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    let currentMessages: Message[] = [];
    this.fetchMessages(chatId).then((msgs) => {
      currentMessages = msgs;
      onMessagesChanged(msgs);
    });

    const channel: RealtimeChannel = supabase
      .channel(`public:messages_chat_${chatId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `chat_id=eq.${chatId}`
        },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newMsg = mapMessageFromDb(payload.new as DbMessageRow);
            if (!currentMessages.some((m) => m.id === newMsg.id)) {
              currentMessages = [...currentMessages, newMsg];
              onMessagesChanged(currentMessages);
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = mapMessageFromDb(payload.new as DbMessageRow);
            currentMessages = currentMessages.map((m) => (m.id === updated.id ? { ...m, ...updated } : m));
            onMessagesChanged(currentMessages);
          } else if (payload.eventType === 'DELETE' && payload.old) {
            currentMessages = currentMessages.filter((m) => m.id !== (payload.old as any).id);
            onMessagesChanged(currentMessages);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  subscribeToAllMessages(onNewMessage: (msg: Message) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    const channel: RealtimeChannel = supabase
      .channel('public:global_messages_listener')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages'
        },
        (payload) => {
          if (payload.new) {
            try {
              const msg = mapMessageFromDb(payload.new as DbMessageRow);
              onNewMessage(msg);
            } catch (err) {
              console.warn('subscribeToAllMessages map error:', err);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  // =========================================================================
  // 4. STORIES (24h Ephemeral Status Updates)
  // =========================================================================
  async fetchStories(): Promise<Story[]> {
    if (!isSupabaseConfigured()) return [];
    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('stories')
        .select('*')
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Supabase fetchStories error:', error.message);
        return [];
      }
      return (data as DbStoryRow[]).map(mapStoryFromDb);
    } catch (e) {
      console.warn('fetchStories exception:', e);
      return [];
    }
  },

  async insertStory(story: Partial<Story> & { id: string; userId: string; userName: string; mediaUrl: string; expiresAt: string }): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const row = mapStoryToDb(story);
      row.created_at = row.created_at || new Date().toISOString();
      const { error } = await supabase.from('stories').upsert(row, { onConflict: 'id' });
      if (error) console.warn('Supabase insertStory error:', error.message);
    } catch (e) {
      console.warn('insertStory exception:', e);
    }
  },

  async deleteStory(storyId: string): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      await supabase.from('stories').delete().eq('id', storyId);
    } catch (e) {
      console.warn('deleteStory exception:', e);
    }
  },

  async updateStory(storyId: string, updates: Partial<Story>): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const patch: Record<string, any> = {};
      if (updates.viewers !== undefined) patch.viewers = updates.viewers;
      if (updates.lastReaction !== undefined) patch.last_reaction = updates.lastReaction;

      await supabase.from('stories').update(patch).eq('id', storyId);
    } catch (e) {
      console.warn('updateStory exception:', e);
    }
  },

  subscribeToStories(onStoriesChanged: (stories: Story[]) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    let currentStories: Story[] = [];
    this.fetchStories().then((stories) => {
      currentStories = stories;
      onStoriesChanged(stories);
    });

    const channel: RealtimeChannel = supabase
      .channel('public:stories_feed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stories' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const newStory = mapStoryFromDb(payload.new as DbStoryRow);
            currentStories = [newStory, ...currentStories.filter((s) => s.id !== newStory.id)];
            onStoriesChanged(currentStories);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const updated = mapStoryFromDb(payload.new as DbStoryRow);
            currentStories = currentStories.map((s) => (s.id === updated.id ? { ...s, ...updated } : s));
            onStoriesChanged(currentStories);
          } else if (payload.eventType === 'DELETE' && payload.old) {
            currentStories = currentStories.filter((s) => s.id !== (payload.old as any).id);
            onStoriesChanged(currentStories);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  // =========================================================================
  // 5. CALLS & SIGNALING (Audio / Video Sessions)
  // =========================================================================
  async fetchCall(callId: string): Promise<CallSession | null> {
    if (!isSupabaseConfigured()) return null;
    try {
      const { data, error } = await supabase
        .from('calls')
        .select('*')
        .eq('id', callId)
        .maybeSingle();

      if (error || !data) return null;
      return mapCallFromDb(data as DbCallRow);
    } catch {
      return null;
    }
  },

  async insertCall(call: Partial<CallSession> & { id: string }): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const row = mapCallToDb(call);
      row.created_at = row.created_at || new Date().toISOString();
      const { error } = await supabase.from('calls').upsert(row, { onConflict: 'id' });
      if (error) {
        console.error('Supabase insertCall error:', error.message, error.details);
      }
    } catch (e) {
      console.warn('insertCall exception:', e);
    }
  },

  async updateCall(callId: string, updates: Partial<CallSession>): Promise<void> {
    if (!isSupabaseConfigured() || !callId) return;
    try {
      const patch = mapCallToDb({ ...updates, id: callId });
      delete patch.id;
      const { error } = await supabase.from('calls').update(patch).eq('id', callId);
      if (error) {
        console.error('Supabase updateCall error:', error.message, error.details);
      }
    } catch (e) {
      console.warn('updateCall exception:', e);
    }
  },

  async addCallCandidate(callId: string, role: 'caller' | 'callee', candidate: any): Promise<void> {
    if (!isSupabaseConfigured() || !callId || !candidate) return;
    try {
      const colName = role === 'caller' ? 'caller_candidates' : 'callee_candidates';
      const { data } = await supabase.from('calls').select(colName).eq('id', callId).maybeSingle();
      const currentList: any[] = (data && (data as any)[colName]) || [];
      const exists = currentList.some((c: any) => c.candidate === candidate.candidate);
      if (!exists) {
        currentList.push(candidate);
        await supabase.from('calls').update({ [colName]: currentList }).eq('id', callId);
      }
    } catch (e) {
      console.warn('addCallCandidate exception:', e);
    }
  },

  subscribeToIncomingCalls(userId: string, onCallChanged: (call: CallSession | null) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    // Initial check for active ringing/connecting calls
    supabase
      .from('calls')
      .select('*')
      .eq('receiver_id', userId)
      .in('status', ['connecting', 'ringing'])
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) {
          onCallChanged(mapCallFromDb(data[0] as DbCallRow));
        }
      });

    const channel: RealtimeChannel = supabase
      .channel(`public:calls_receiver_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'calls',
          filter: `receiver_id=eq.${userId}`
        },
        (payload) => {
          if (payload.new && (payload.new as DbCallRow).status) {
            const call = mapCallFromDb(payload.new as DbCallRow);
            if (['connecting', 'ringing'].includes(call.status)) {
              onCallChanged(call);
            } else {
              onCallChanged(null);
            }
          } else {
            onCallChanged(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  subscribeToCall(callId: string, onCallChanged: (call: CallSession | null) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    // Initial fetch
    supabase
      .from('calls')
      .select('*')
      .eq('id', callId)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (data) {
            onCallChanged(mapCallFromDb(data as DbCallRow));
          }
        },
        () => {}
      );

    const channel: RealtimeChannel = supabase
      .channel(`public:calls_session_${callId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'calls',
          filter: `id=eq.${callId}`
        },
        (payload) => {
          if (payload.new && (payload.new as DbCallRow).id) {
            onCallChanged(mapCallFromDb(payload.new as DbCallRow));
          } else if (payload.eventType === 'DELETE') {
            onCallChanged(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  createCallSignalingChannel(
    callId: string,
    onSignal: (event: string, payload: any) => void
  ): { sendSignal: (event: string, payload?: any) => Promise<void>; close: () => void } {
    if (!isSupabaseConfigured()) {
      return { sendSignal: async () => {}, close: () => {} };
    }
    const channel: RealtimeChannel = supabase.channel(`call_signaling_${callId}`, {
      config: { broadcast: { ack: false, self: false } }
    });

    channel
      .on('broadcast', { event: '*' }, (message) => {
        if (message.event) {
          onSignal(message.event, message.payload);
        }
      })
      .subscribe();

    return {
      sendSignal: async (event: string, payload: any = {}) => {
        try {
          await channel.send({
            type: 'broadcast',
            event,
            payload
          });
        } catch (e) {
          console.warn('sendSignal exception:', e);
        }
      },
      close: () => {
        try {
          supabase.removeChannel(channel);
        } catch {}
      }
    };
  },

  // =========================================================================
  // 6. GLOBAL CHAT ROOMS & MESSAGES
  // =========================================================================
  async fetchGlobalMessages(roomId: string = 'global'): Promise<any[]> {
    if (!isSupabaseConfigured()) return [];
    try {
      const { data, error } = await supabase
        .from('global_chat_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) return [];
      return data || [];
    } catch {
      return [];
    }
  },

  async insertGlobalMessage(msg: {
    id: string;
    roomId: string;
    senderId: string;
    senderName: string;
    senderAvatar?: string;
    text: string;
    mediaUrl?: string;
    mediaType?: string;
  }): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      await supabase.from('global_chat_messages').upsert({
        id: msg.id,
        room_id: msg.roomId,
        sender_id: msg.senderId,
        sender_name: msg.senderName,
        sender_avatar: msg.senderAvatar || null,
        text: msg.text,
        media_url: msg.mediaUrl || null,
        media_type: msg.mediaType || null,
        created_at: new Date().toISOString()
      });
    } catch (e) {
      console.warn('insertGlobalMessage exception:', e);
    }
  },

  subscribeToGlobalMessages(roomId: string, onNewMessage: (msg: any) => void): () => void {
    if (!isSupabaseConfigured()) return () => {};

    const channel: RealtimeChannel = supabase
      .channel(`public:global_messages_${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'global_chat_messages',
          filter: `room_id=eq.${roomId}`
        },
        (payload) => {
          if (payload.new) {
            onNewMessage(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }
};
