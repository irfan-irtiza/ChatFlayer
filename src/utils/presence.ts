import { UserProfile } from '../types';

/**
 * Universal Presence & Activity Formatter
 * Accurately calculates real-time active status for accurate real-time active status.
 */

// Max threshold (in milliseconds) before considering an idle connection inactive
const ONLINE_THRESHOLD_MS = 75 * 1000; // 75 seconds

/**
 * Determines whether an account user is currently active and using the app.
 * Precise real-time presence.
 */
export function isUserOnline(
  user?: Partial<UserProfile> | any | null,
  onlineSet?: Set<string>
): boolean {
  if (!user) return false;

  // AI assistant is always available
  if (user.uid === 'gemini-ai' || user.username === 'ai') return true;

  // Honor user privacy settings
  if (user.privacySettings?.activeStatus === 'nobody') return false;

  // 1. Direct Supabase Realtime Presence check (live WebSocket connection)
  if (onlineSet && user.uid && onlineSet.has(user.uid)) {
    return true;
  }

  // 2. Direct client heartbeat check (numerical timestamp within last 60 seconds)
  if (typeof (user as any).lastActiveAt === 'number') {
    const diff = Date.now() - (user as any).lastActiveAt;
    if (diff >= 0 && diff < ONLINE_THRESHOLD_MS) {
      return true;
    }
  }

  return false;
}

/**
 * Formats a user's activity status string for top of inboxes for active status:
 * - "Active now" (if active)
 * - "Active 2 minutes ago", "Active 1 hour ago", "Active 1 day ago" (if inactive)
 */
export function getUserActivityStatus(
  user?: Partial<UserProfile> | any | null,
  onlineSet?: Set<string>,
  options?: { compact?: boolean }
): string {
  if (!user) return '';

  if (user.uid === 'gemini-ai' || user.username === 'ai') {
    return 'Active now · 24/7 AI Engine';
  }

  // Honor user privacy settings
  if (user.privacySettings?.activeStatus === 'nobody') {
    return '';
  }

  if (isUserOnline(user, onlineSet)) {
    return 'Active now';
  }

  // Calculate inactivity duration from legitimate lastSeen / updatedAt timestamps
  let lastSeenTimestamp: number | null = null;

  // 1. Direct client heartbeat check (numerical millisecond timestamp)
  if (typeof (user as any).lastActiveAt === 'number' && !isNaN((user as any).lastActiveAt)) {
    lastSeenTimestamp = (user as any).lastActiveAt;
  }
  // 2. Direct client lastSeen ISO timestamp
  else if (user.lastSeen && user.lastSeen !== 'Online' && user.lastSeen !== 'Offline') {
    const parsed = Date.parse(user.lastSeen);
    if (!isNaN(parsed)) {
      lastSeenTimestamp = parsed;
    }
  }

  // 3. Fallback to updatedAt / updated_at
  if (!lastSeenTimestamp) {
    const rawUpdated = user.updatedAt || (user as any).updated_at;
    if (rawUpdated) {
      const parsed = Date.parse(rawUpdated);
      if (!isNaN(parsed)) {
        lastSeenTimestamp = parsed;
      }
    }
  }

  // 4. Fallback to createdAt / created_at
  if (!lastSeenTimestamp) {
    const rawCreated = user.createdAt || (user as any).created_at;
    if (rawCreated) {
      const parsed = Date.parse(rawCreated);
      if (!isNaN(parsed)) {
        lastSeenTimestamp = parsed;
      }
    }
  }

  if (!lastSeenTimestamp || isNaN(lastSeenTimestamp)) {
    return 'Active recently';
  }

  const diffMs = Date.now() - lastSeenTimestamp;
  if (diffMs <= 0 || diffMs < ONLINE_THRESHOLD_MS) return 'Active now';

  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (options?.compact) {
    if (diffMins < 1) return 'Active just now';
    if (diffMins < 60) return `Active ${diffMins}m ago`;
    if (diffHours < 24) return `Active ${diffHours}h ago`;
    if (diffDays === 1) return 'Active 1d ago';
    if (diffDays < 7) return `Active ${diffDays}d ago`;
    const weeks = Math.floor(diffDays / 7);
    return `Active ${weeks}w ago`;
  }

  // Relative time format requested:
  // - under 1 minute: "Active just now"
  // - under 1 hour: "Active 1 minute ago", "Active 2 minutes ago", etc.
  // - after 1 hour: counts on hours ("Active 1 hour ago", "Active 2 hours ago", etc.)
  // - after 1 day: starts counting on days ("Active 1 day ago", "Active 2 days ago", etc.)
  if (diffMins < 1) {
    return 'Active just now';
  }
  if (diffMins < 60) {
    return `Active ${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diffHours < 24) {
    return `Active ${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diffDays === 1) {
    return 'Active 1 day ago';
  }
  if (diffDays < 7) {
    return `Active ${diffDays} days ago`;
  }
  const weeks = Math.floor(diffDays / 7);
  return `Active ${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
}
