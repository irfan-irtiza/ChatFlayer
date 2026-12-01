import React, { useState } from 'react';
import { Plus, Music, X, Sparkles } from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { Story, isStoryExpired } from '../types';

interface StoriesReelProps {
  onOpenAddStory: () => void;
}

const MUSIC_SNIPPETS = [
  'Midnight City — M83',
  'Starboy — The Weeknd',
  'After Hours — Synth',
  'Lo-Fi Coding Beats'
];

export const StoriesReel: React.FC<StoriesReelProps> = ({ onOpenAddStory }) => {
  const { stories, floatingNotes, postFloatingNote, setActiveStory, availableUsers } = useChat();
  const { currentUser } = useAuth();

  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const myNote = floatingNotes.find(n => n.userId === currentUser?.uid);
  const [noteInput, setNoteInput] = useState(myNote?.text || '');
  const [selectedTrack, setSelectedTrack] = useState(
    myNote?.musicTrack || MUSIC_SNIPPETS[0]
  );

  // Filter only unexpired stories (strictly within 24 hours of creation)
  const unexpiredStories = stories.filter(s => !isStoryExpired(s));

  // Group active 24h stories by userId
  const groupedStories = unexpiredStories.reduce<Record<string, Story[]>>((acc, story) => {
    if (!acc[story.userId]) {
      acc[story.userId] = [];
    }
    acc[story.userId].push(story);
    return acc;
  }, {});

  const myStories = currentUser ? groupedStories[currentUser.uid] || [] : [];
  const otherUserIds = Object.keys(groupedStories).filter(uid => uid !== currentUser?.uid);

  // Helper to determine if a story has already been seen by the current user
  const isStorySeenByMe = (story?: Story): boolean => {
    if (!story || !currentUser) return false;
    if (story.userId === currentUser.uid) return false;
    if (story.viewers && story.viewers.some(v => v.uid === currentUser.uid)) return true;
    try {
      if (localStorage.getItem(`chatflayer_viewed_story_${story.id}`) === 'true') {
        return true;
      }
    } catch {}
    return false;
  };

  // Check if all own stories have been seen
  const myStoriesUnseen = myStories.length > 0 && myStories.some(s => {
    try {
      return localStorage.getItem(`chatflayer_viewed_my_story_${s.id}`) !== 'true';
    } catch {
      return false;
    }
  });

  // Ensure peers with notes also show up even if their 24h story expired
  const allPeerUids = Array.from(
    new Set([
      ...otherUserIds,
      ...floatingNotes
        .filter(n => n.userId !== currentUser?.uid)
        .map(n => n.userId)
    ])
  );

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    postFloatingNote(noteInput.trim().slice(0, 60), selectedTrack);
    setShowNoteEditor(false);
  };

  return (
    <div className="w-full shrink-0 border-b border-zinc-100 dark:border-zinc-900/80 bg-white dark:bg-[#050505]">
      {/* 60-Char Floating Note Editor Modal / Dropdown */}
      {showNoteEditor && (
        <form
          onSubmit={handleSaveNote}
          className="mx-4 mt-2 mb-2 p-3.5 rounded-3xl bg-zinc-100 dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 space-y-2.5 animate-in fade-in shadow-xl"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-zinc-900 dark:text-white" />
              <span className="text-xs font-bold text-zinc-900 dark:text-white">
                Share a thought (ChatFlayer Note)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowNoteEditor(false)}
              className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              maxLength={60}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="What's on your mind? (max 60 chars)..."
              className="w-full px-3.5 py-2 text-xs rounded-full bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-black dark:focus:border-white"
              autoFocus
            />
            <span className="absolute right-3 top-2.5 text-[10px] text-zinc-400 font-mono">
              {60 - noteInput.length}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <Music className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              {MUSIC_SNIPPETS.map((track) => (
                <button
                  key={track}
                  type="button"
                  onClick={() => setSelectedTrack(track)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium whitespace-nowrap transition ${
                    selectedTrack === track
                      ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                      : 'bg-white dark:bg-black text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {track.split(' — ')[0]}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="px-4 py-1.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-bold shrink-0 hover:opacity-90 shadow-sm"
            >
              Share
            </button>
          </div>
        </form>
      )}

      {/* Stories Horizontal Carousel */}
      <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar py-3 px-4 select-none">
        {/* 1. "Your Story" Item */}
        <div className="flex flex-col items-center shrink-0 group">
          <div className="relative">
            {/* Floating Note Thought-Bubble */}
            {myNote ? (
              <button
                type="button"
                onClick={() => setShowNoteEditor(true)}
                className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 group/note"
                title={`Your note: "${myNote.text}"`}
              >
                <div className="relative px-2.5 py-1 rounded-2xl bg-white dark:bg-[#1a1a20] text-zinc-900 dark:text-white text-[10px] font-medium shadow-md border border-zinc-200 dark:border-zinc-700/80 max-w-[80px] truncate">
                  {myNote.text}
                </div>
                {/* Speech bubble thought circles */}
                <div className="w-1.5 h-1.5 rounded-full bg-white dark:bg-[#1a1a20] border border-zinc-300 dark:border-zinc-700 absolute -bottom-1 left-3 shadow-xs" />
                <div className="w-1 h-1 rounded-full bg-white dark:bg-[#1a1a20] border border-zinc-300 dark:border-zinc-700 absolute -bottom-2 left-2 shadow-xs" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowNoteEditor(true)}
                className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 opacity-0 group-hover:opacity-100 transition px-2 py-0.5 rounded-full bg-zinc-900/90 text-white text-[9px] font-semibold whitespace-nowrap shadow-sm pointer-events-auto"
              >
                + Note
              </button>
            )}

            {/* Avatar Circle with Story Ring if active */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (myStories.length > 0) {
                  try {
                    localStorage.setItem(`chatflayer_viewed_my_story_${myStories[0].id}`, 'true');
                  } catch {}
                  setActiveStory(myStories[0]);
                } else {
                  onOpenAddStory();
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  if (myStories.length > 0) {
                    try {
                      localStorage.setItem(`chatflayer_viewed_my_story_${myStories[0].id}`, 'true');
                    } catch {}
                    setActiveStory(myStories[0]);
                  } else {
                    onOpenAddStory();
                  }
                }
              }}
              className="block relative focus:outline-none cursor-pointer"
              title={myStories.length > 0 ? 'View Your Story' : 'Add to story'}
            >
              <div
                className={`w-[68px] h-[68px] rounded-full p-[2.5px] flex items-center justify-center transition-all duration-300 ${
                  myStories.length === 0
                    ? 'bg-zinc-200 dark:bg-zinc-800'
                    : myStoriesUnseen
                    ? myStories[0].audience === 'close_friends'
                      ? 'bg-gradient-to-tr from-[#10b981] to-[#34d399] ring-2 ring-emerald-500/20'
                      : 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] ring-2 ring-rose-500/20'
                    : 'bg-zinc-300 dark:bg-zinc-700/70 border border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-[#050505]">
                  <img
                    src={
                      currentUser?.photoURL ||
                      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
                    }
                    alt="Your story"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </div>

              {/* Blue Circular "+" Badge pinned on bottom right (authentic ChatFlayer icon) */}
              {myStories.length === 0 ? (
                <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#0095F6] text-white flex items-center justify-center border-2 border-white dark:border-[#050505] shadow-sm font-bold">
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAddStory();
                  }}
                  className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white flex items-center justify-center border-2 border-white dark:border-[#050505] shadow-sm hover:scale-110 transition"
                  title="Add another story"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>

          <span
            className={`text-[11px] tracking-tight text-center max-w-[68px] truncate mt-1.5 transition-colors ${
              myStoriesUnseen
                ? 'font-medium text-zinc-950 dark:text-white'
                : 'font-normal text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Your story
          </span>
        </div>

        {/* 2. Peer Stories */}
        {allPeerUids.map((uid) => {
          const peerStories = groupedStories[uid] || [];
          const peerUser = availableUsers.find(u => u.uid === uid);
          const peerNote = floatingNotes.find(n => n.userId === uid);

          if (peerStories.length === 0 && !peerNote) return null;

          const hasUnseen = peerStories.some(story => !isStorySeenByMe(story));
          const targetStoryToOpen = peerStories.find(s => !isStorySeenByMe(s)) || peerStories[0];
          const latestStory = peerStories[0];
          const displayName = peerUser?.displayName || latestStory?.userName || 'Friend';
          const avatarUrl =
            peerUser?.photoURL ||
            latestStory?.userAvatar ||
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
          const handle =
            peerUser?.username ? `@${peerUser.username}` : displayName.split(' ')[0].toLowerCase();
          const isCloseFriends = latestStory?.audience === 'close_friends';

          return (
            <div key={uid} className="flex flex-col items-center shrink-0 group">
              <div className="relative">
                {/* Peer ChatFlayer Note Floating Bubble */}
                {peerNote && (
                  <div
                    className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
                    title={`${displayName}'s note: "${peerNote.text}"`}
                  >
                    <div className="relative px-2.5 py-1 rounded-2xl bg-white dark:bg-[#1a1a20] text-zinc-900 dark:text-white text-[10px] font-medium shadow-md border border-zinc-200 dark:border-zinc-700/80 max-w-[80px] truncate text-center">
                      {peerNote.text}
                    </div>
                    {/* Thought bubble trail dots */}
                    <div className="w-1.5 h-1.5 rounded-full bg-white dark:bg-[#1a1a20] border border-zinc-300 dark:border-zinc-700 absolute -bottom-1 left-3 shadow-xs" />
                    <div className="w-1 h-1 rounded-full bg-white dark:bg-[#1a1a20] border border-zinc-300 dark:border-zinc-700 absolute -bottom-2 left-2 shadow-xs" />
                  </div>
                )}

                {/* Avatar with authentic ChatFlayer gradient border (Glows for Unseen, NO GLOW for Seen) */}
                <button
                  type="button"
                  onClick={() => {
                    if (targetStoryToOpen) {
                      setActiveStory(targetStoryToOpen);
                    }
                  }}
                  className="block relative focus:outline-none transition-transform group-hover:scale-[1.03] cursor-pointer"
                  title={`${displayName}'s Story ${hasUnseen ? '(New Stories)' : '(Seen)'}`}
                >
                  <div
                    className={`w-[68px] h-[68px] rounded-full p-[2.5px] flex items-center justify-center transition-all duration-300 ${
                      peerStories.length === 0
                        ? 'bg-zinc-200 dark:bg-zinc-800'
                        : hasUnseen
                        ? isCloseFriends
                          ? 'bg-gradient-to-tr from-[#10b981] to-[#34d399] ring-2 ring-emerald-500/20 shadow-xs'
                          : 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] ring-2 ring-rose-500/20 shadow-xs'
                        : 'bg-zinc-300 dark:bg-zinc-700/70 border border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-[#050505]">
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full rounded-full object-cover transition-opacity ${
                          !hasUnseen && peerStories.length > 0 ? 'opacity-90' : 'opacity-100'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Multi-story count pill (e.g. 2 or 3) */}
                  {peerStories.length > 1 && (
                    <span
                      className={`absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold font-mono shadow-xs border border-white dark:border-black pointer-events-none ${
                        hasUnseen
                          ? 'bg-[#FF3040] text-white'
                          : 'bg-zinc-400 dark:bg-zinc-600 text-white'
                      }`}
                    >
                      {peerStories.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Username Underneath */}
              <span
                className={`text-[11px] tracking-tight text-center max-w-[68px] truncate mt-1.5 transition-colors ${
                  hasUnseen
                    ? 'font-medium text-zinc-950 dark:text-white'
                    : 'font-normal text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {handle}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
