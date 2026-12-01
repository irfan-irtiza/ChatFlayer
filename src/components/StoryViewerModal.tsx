import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Heart,
  Send,
  Eye,
  ChevronLeft,
  ChevronRight,
  Music,
  MapPin,
  AtSign,
  Link2,
  Star,
  Clock,
  Trash2,
  Users,
  MessageSquare,
  Search,
  Sparkles,
  Smile,
  Volume2,
  VolumeX,
  Hash,
  HelpCircle,
  Check
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import { Story, StoryViewerInfo, isStoryExpired } from '../types';
import { storyAudio } from '../utils/storyAudio';

const FILTER_CSS_MAP: Record<string, string> = {
  normal: '',
  clarendon: 'contrast-125 saturate-125',
  gingham: 'brightness-105 contrast-95 sepia-[.15]',
  moon: 'grayscale contrast-125 brightness-105',
  lark: 'brightness-110 saturate-115 contrast-95',
  cyber: 'hue-rotate-15 saturate-150 contrast-115',
  vintage: 'sepia-[.28] contrast-110 saturate-110',
  lofi: 'contrast-150 saturate-110',
  tokyo: 'grayscale contrast-150 brightness-90',
  drama: 'contrast-125 brightness-95 saturate-135'
};

const FONT_CLASS_MAP: Record<string, string> = {
  classic: 'font-sans font-bold',
  modern: 'font-display uppercase tracking-widest font-extrabold',
  neon: 'font-sans italic font-bold drop-shadow-[0_0_12px_rgba(255,255,255,0.9)]',
  typewriter: 'font-mono font-semibold tracking-tight',
  strong: 'font-display font-black italic tracking-tight',
  serif: 'font-serif font-bold italic',
  bubble: 'font-sans font-black tracking-wider',
  signature: 'font-serif italic font-normal'
};

const STORY_QUICK_REACTIONS = ['😂', '😮', '😍', '😢', '👏', '🔥', '🎉', '💯'];

interface FloatingParticle {
  id: number;
  emoji: string;
  startX: number;
  dx1: number;
  dx2: number;
  dx3: number;
  dx4: number;
  rot1: number;
  rot2: number;
  rot3: number;
  rot4: number;
  size: number;
}

function formatStoryTime(isoString?: string): string {
  if (!isoString) return 'Just now';
  const diffSec = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return '23h';
}

export const StoryViewerModal: React.FC = () => {
  const {
    activeStory,
    setActiveStory,
    stories,
    sendMessage,
    availableUsers,
    createDirectChat,
    voteStoryPoll,
    voteStoryQuiz,
    reactToStory,
    deleteStory,
    recordStoryView
  } = useChat();
  const { currentUser } = useAuth();

  // Playback timer & Hold-to-pause
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Background Audio loop for stories with music
  useEffect(() => {
    if (activeStory?.musicSticker && !isMuted) {
      storyAudio.playStoryMusic(activeStory.musicSticker);
    } else {
      storyAudio.stopStoryMusic();
    }
    return () => {
      storyAudio.stopStoryMusic();
    };
  }, [activeStory?.id, activeStory?.musicSticker, isMuted]);

  // Replies & Reactions
  const [replyText, setReplyText] = useState('');
  const [showQuickReactions, setShowQuickReactions] = useState(true);
  const [hasLiked, setHasLiked] = useState(false);
  const [floatingParticles, setFloatingParticles] = useState<FloatingParticle[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Interactive Stickers State
  const [questionAnswer, setQuestionAnswer] = useState('');
  const [sliderValue, setSliderValue] = useState(85);

  // Story Author Viewers Sheet & Confirmation
  const [showViewersSheet, setShowViewersSheet] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewerSearch, setViewerSearch] = useState('');

  // Swipe-Down-To-Dismiss gesture
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartYRef = useRef(0);
  const touchStartXRef = useRef(0);
  const touchStartTimeRef = useRef(0);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Track registered story view strictly once per story ID
  const recordedStoryIdRef = useRef<string | null>(null);

  // Auto-close viewer if the viewed story is expired or deleted
  useEffect(() => {
    if (activeStory && isStoryExpired(activeStory)) {
      setActiveStory(null);
    }
  }, [activeStory, setActiveStory]);

  // Group all unexpired 24h stories by user to provide accurate story segment navigation
  const groupedStoriesByUser = useMemo(() => {
    const map: Record<string, Story[]> = {};
    const unexpired = stories.filter(s => !isStoryExpired(s));
    unexpired.forEach(s => {
      if (!map[s.userId]) map[s.userId] = [];
      map[s.userId].push(s);
    });
    // Sort stories within each user chronologically
    Object.keys(map).forEach(uid => {
      map[uid].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    });
    return map;
  }, [stories]);

  const userIdsWithStories = useMemo(() => {
    return Object.keys(groupedStoriesByUser);
  }, [groupedStoriesByUser]);

  const currentAuthorStories = useMemo(() => {
    if (!activeStory) return [];
    return groupedStoriesByUser[activeStory.userId] || [activeStory];
  }, [activeStory, groupedStoriesByUser]);

  const authorStoryIndex = useMemo(() => {
    if (!activeStory) return 0;
    const idx = currentAuthorStories.findIndex(s => s.id === activeStory.id);
    return idx >= 0 ? idx : 0;
  }, [activeStory, currentAuthorStories]);

  // Check if current user already liked this story
  useEffect(() => {
    if (!activeStory || !currentUser) {
      setHasLiked(false);
      return;
    }
    const myViewer = activeStory.viewers?.find(v => v.uid === currentUser.uid);
    setHasLiked(Boolean(myViewer?.reaction === '❤️' || myViewer?.hasLiked));
  }, [activeStory?.id, activeStory?.viewers, currentUser?.uid]);

  // Record view
  useEffect(() => {
    if (activeStory?.id && recordedStoryIdRef.current !== activeStory.id) {
      recordedStoryIdRef.current = activeStory.id;
      recordStoryView(activeStory.id);
    }
  }, [activeStory?.id, recordStoryView]);

  // Reset local state when active story changes
  useEffect(() => {
    setShowViewersSheet(false);
    setShowDeleteConfirm(false);
    setViewerSearch('');
    setProgress(0);
    setReplyText('');
    setQuestionAnswer('');
    setSliderValue(activeStory?.emojiSlider?.value ?? 85);
    setDragY(0);
  }, [activeStory?.id]);

  // Timer blocked condition: paused by hold, focused input, viewers sheet, or confirmation modal
  const isTimerBlocked = isPaused || isHolding || isInputFocused || showViewersSheet || showDeleteConfirm || isDeleting;

  // Story Timer (5.5s per story)
  useEffect(() => {
    if (!activeStory || isTimerBlocked) return;

    const duration = 5500;
    const intervalTime = 40;
    const step = (intervalTime / duration) * 100;

    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        return prev + step;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [activeStory?.id, isTimerBlocked]);

  // Navigate to next story (story logic: next story of user, then next user)
  const handleNext = useCallback(() => {
    setProgress(0);
    if (!activeStory) return;

    if (authorStoryIndex < currentAuthorStories.length - 1) {
      // Advance to next story by the same user
      setActiveStory(currentAuthorStories[authorStoryIndex + 1]);
    } else {
      // Move to first story of the next user in reel
      const authorIdx = userIdsWithStories.indexOf(activeStory.userId);
      if (authorIdx >= 0 && authorIdx < userIdsWithStories.length - 1) {
        const nextUserId = userIdsWithStories[authorIdx + 1];
        const nextUserStories = groupedStoriesByUser[nextUserId];
        if (nextUserStories && nextUserStories.length > 0) {
          setActiveStory(nextUserStories[0]);
          return;
        }
      }
      // Reached the end of all stories
      setActiveStory(null);
    }
  }, [activeStory, authorStoryIndex, currentAuthorStories, groupedStoriesByUser, setActiveStory, userIdsWithStories]);

  // Navigate to previous story (story logic: prev story of user, then last story of prev user)
  const handlePrev = useCallback(() => {
    setProgress(0);
    if (!activeStory) return;

    if (authorStoryIndex > 0) {
      // Go back to previous story by the same user
      setActiveStory(currentAuthorStories[authorStoryIndex - 1]);
    } else {
      // Move to last story of previous user
      const authorIdx = userIdsWithStories.indexOf(activeStory.userId);
      if (authorIdx > 0) {
        const prevUserId = userIdsWithStories[authorIdx - 1];
        const prevUserStories = groupedStoriesByUser[prevUserId];
        if (prevUserStories && prevUserStories.length > 0) {
          setActiveStory(prevUserStories[prevUserStories.length - 1]);
          return;
        }
      }
      // At the very first story: restart progress
      setProgress(0);
    }
  }, [activeStory, authorStoryIndex, currentAuthorStories, groupedStoriesByUser, setActiveStory, userIdsWithStories]);

  // Auto-advance when progress hits 100%
  useEffect(() => {
    if (progress >= 100) {
      handleNext();
    }
  }, [progress, handleNext]);

  // Trigger burst of floating reaction particles (particle spray)
  const triggerParticleBurst = (emoji: string, count = 8, startXCenter = 75) => {
    const burstId = Date.now();
    const newParticles: FloatingParticle[] = Array.from({ length: count }).map((_, i) => ({
      id: burstId + i,
      emoji,
      startX: Math.max(15, Math.min(85, startXCenter + (Math.random() * 24 - 12))),
      dx1: (Math.random() * 28 - 14),
      dx2: (Math.random() * 36 - 18),
      dx3: (Math.random() * 24 - 12),
      dx4: (Math.random() * 16 - 8),
      rot1: (Math.random() * 24 - 12),
      rot2: (Math.random() * 30 - 15),
      rot3: (Math.random() * 20 - 10),
      rot4: (Math.random() * 10 - 5),
      size: 28 + Math.floor(Math.random() * 12)
    }));

    setFloatingParticles(prev => [...prev, ...newParticles]);
    setTimeout(() => {
      setFloatingParticles(prev => prev.filter(p => !newParticles.some(np => np.id === p.id)));
    }, 2100);
  };

  // Quick reaction emoji click handler (Quick Reactions - purely in story, no DM spam)
  const handleQuickReaction = async (emoji: string) => {
    if (!activeStory) return;

    triggerParticleBurst(emoji, 8, 50);
    reactToStory(activeStory.id, emoji);

    setToastMessage(`Reacted ${emoji}`);
    setTimeout(() => setToastMessage(null), 1800);
  };

  // Heart like toggle handler (Story Heart - purely in story, no DM spam)
  const handleToggleLike = async () => {
    if (!activeStory) return;

    const nextLiked = !hasLiked;
    setHasLiked(nextLiked);

    if (nextLiked) {
      triggerParticleBurst('❤️', 10, 85);
      reactToStory(activeStory.id, '❤️');
      setToastMessage('Liked story ❤️');
      setTimeout(() => setToastMessage(null), 1800);
    } else {
      reactToStory(activeStory.id, null);
    }
  };

  // Send Direct Message Reply (Story reply input with Story Preview Card)
  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !replyText.trim()) return;

    const trimmed = replyText.trim();
    setReplyText('');
    setIsInputFocused(false);

    setToastMessage('Message sent');
    setTimeout(() => setToastMessage(null), 1800);

    const author = availableUsers.find(u => u && u.uid === activeStory.userId);
    if (author) {
      try {
        await createDirectChat(author);
        await sendMessage({
          text: trimmed,
          isEncrypted: true,
          storyReply: {
            storyId: activeStory.id,
            storyMediaUrl: activeStory.mediaUrl,
            storyMediaType: activeStory.mediaType || (activeStory.mediaUrl?.includes('.mp4') || activeStory.mediaUrl?.startsWith('data:video') ? 'video' : 'image'),
            storyText: activeStory.text,
            storyAuthorName: activeStory.userName || author.displayName || author.username || 'User'
          }
        });
      } catch (err) {
        console.error('Failed to send story reply message:', err);
      }
    }
  };

  // Answer question box sticker
  const handleSendQuestionBoxAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !questionAnswer.trim()) return;

    const answer = questionAnswer.trim();
    setQuestionAnswer('');

    setToastMessage('Sent to author');
    setTimeout(() => setToastMessage(null), 1800);

    const author = availableUsers.find(u => u && u.uid === activeStory.userId);
    if (author) {
      await createDirectChat(author);
      await sendMessage({
        text: `❓ Answered your story question "${activeStory.questionPrompt}":\n"${answer}"`,
        isEncrypted: true
      });
    }
  };

  // Open direct chat with viewer from viewers sheet
  const handleChatWithViewer = async (viewer: StoryViewerInfo) => {
    const viewerId = viewer.uid;
    const viewerName = viewer?.displayName || viewer?.name || '';
    const target =
      availableUsers.find(u => u && u.uid === viewerId) ||
      (viewerName ? availableUsers.find(u => (u?.displayName || u?.username || '').toLowerCase() === viewerName.toLowerCase()) : undefined) ||
      availableUsers.find(u => u && u.uid !== currentUser?.uid);
    if (target) {
      await createDirectChat(target);
    }
    setActiveStory(null);
  };

  // Delete story
  const handleDeleteStory = async () => {
    if (!activeStory) return;
    setIsDeleting(true);
    try {
      await deleteStory(activeStory.id);
      setShowDeleteConfirm(false);
      setShowViewersSheet(false);
      setActiveStory(null);
    } catch (err) {
      console.error('Failed to delete story:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered viewers list for story author sheet
  const filteredViewers = useMemo(() => {
    const list = activeStory?.viewers || [];
    if (!viewerSearch.trim()) return list;
    const q = viewerSearch.toLowerCase();
    return list.filter(
      v =>
        (v?.displayName || v?.name || '').toLowerCase().includes(q) ||
        (v?.username || '').toLowerCase().includes(q)
    );
  }, [activeStory?.viewers, viewerSearch]);

  // Touch / Pointer Gesture handling (Tap zones + Hold to Pause & Hide UI + Swipe Down)
  const handlePointerDown = (e: React.PointerEvent) => {
    // Ignore interactive element clicks
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, a, form, [data-interactive="true"]')) {
      return;
    }

    touchStartXRef.current = e.clientX;
    touchStartYRef.current = e.clientY;
    touchStartTimeRef.current = Date.now();
    setIsDragging(false);

    // Hold-to-pause trigger: hold > 220ms
    holdTimerRef.current = setTimeout(() => {
      setIsHolding(true);
      setIsPaused(true);
    }, 220);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (touchStartTimeRef.current === 0) return;
    const deltaY = e.clientY - touchStartYRef.current;
    const deltaX = Math.abs(e.clientX - touchStartXRef.current);

    // If dragging down vertically
    if (deltaY > 10 && deltaY > deltaX * 1.5) {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      setIsHolding(false);
      setIsDragging(true);
      setDragY(deltaY);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    const elapsed = Date.now() - touchStartTimeRef.current;
    touchStartTimeRef.current = 0;

    // Check if was dragging down to dismiss
    if (isDragging) {
      setIsDragging(false);
      if (dragY > 80) {
        setActiveStory(null);
        return;
      }
      setDragY(0);
      return;
    }

    // If was holding down to pause: resume without advancing
    if (isHolding) {
      setIsHolding(false);
      setIsPaused(false);
      return;
    }

    // If short tap (< 220ms): execute Tap navigation
    if (elapsed < 220) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const width = rect.width;

      if (clickX < width * 0.35) {
        handlePrev();
      } else {
        handleNext();
      }
    }
  };

  const handlePointerCancel = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsHolding(false);
    setIsPaused(false);
    setIsDragging(false);
    setDragY(0);
    touchStartTimeRef.current = 0;
  };

  if (!activeStory) return null;

  const isAuthor = activeStory.userId === currentUser?.uid;
  const isCloseFriends = activeStory.audience === 'close_friends';

  const filterCss = FILTER_CSS_MAP[activeStory.filter || 'normal'] || '';
  const fontCss = FONT_CLASS_MAP[activeStory.fontStyle || 'classic'] || 'font-sans font-bold';
  const textBgClass =
    activeStory.textBgStyle === 'solid-black'
      ? 'bg-black text-white px-4 py-2 rounded-2xl shadow-lg'
      : activeStory.textBgStyle === 'solid-white'
      ? 'bg-white text-black px-4 py-2 rounded-2xl shadow-lg'
      : activeStory.textBgStyle === 'glass'
      ? 'bg-black/45 backdrop-blur-md text-white px-4 py-2 rounded-2xl border border-white/20'
      : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]';

  const votes0 = activeStory.pollVotes?.[0]?.length || 0;
  const votes1 = activeStory.pollVotes?.[1]?.length || 0;
  const totalVotes = votes0 + votes1;
  const mediaAdj = activeStory.mediaAdjustments;

  // Recent viewer avatars stack for author "Activity" pill
  const recentViewers = (activeStory.viewers || []).slice(0, 3);
  const totalViewsCount = activeStory.viewers?.length || activeStory.viewsCount || 0;
  const totalLikesCount = (activeStory.viewers || []).filter(v => v.reaction === '❤️' || v.hasLiked).length;

  return (
    <div
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-0 sm:p-4 backdrop-blur-2xl animate-in fade-in select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      {/* Desktop Navigation Chevrons */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handlePrev();
        }}
        className="hidden md:flex absolute left-8 z-30 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition backdrop-blur-md border border-white/10"
        aria-label="Previous story"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleNext();
        }}
        className="hidden md:flex absolute right-8 z-30 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition backdrop-blur-md border border-white/10"
        aria-label="Next story"
      >
        <ChevronRight className="w-6 h-6" />
      </button>

      {/* Main 9:16 Story Canvas Card */}
      <div
        className="relative w-full h-full sm:h-[90vh] sm:max-h-[820px] sm:max-w-[400px] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between bg-[#08080A] border border-zinc-900 transition-transform duration-100 ease-out"
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px) scale(${Math.max(0.85, 1 - dragY * 0.0008)})` : undefined
        }}
      >
        {/* Floating Particle Bursts (Hearts / Emojis) */}
        {floatingParticles.map((p) => (
          <div
            key={p.id}
            className="pointer-events-none absolute bottom-28 z-50 animate-ig-float drop-shadow-xl select-none"
            style={
              {
                left: `${p.startX}%`,
                fontSize: `${p.size}px`,
                '--dx-1': `${p.dx1}px`,
                '--dx-2': `${p.dx2}px`,
                '--dx-3': `${p.dx3}px`,
                '--dx-4': `${p.dx4}px`,
                '--rot-1': `${p.rot1}deg`,
                '--rot-2': `${p.rot2}deg`,
                '--rot-3': `${p.rot3}deg`,
                '--rot-4': `${p.rot4}deg`
              } as React.CSSProperties
            }
          >
            {p.emoji}
          </div>
        ))}

        {/* Toast Confirmation */}
        {toastMessage && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/85 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-2xl animate-in fade-in zoom-in-95 duration-150 flex items-center space-x-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Background Media / Gradient (Always full bleed) */}
        {activeStory.mediaUrl ? (
          (() => {
            const isVideo =
              activeStory.mediaType === 'video' ||
              Boolean(
                activeStory.mediaUrl &&
                  (activeStory.mediaUrl.startsWith('data:video') ||
                    activeStory.mediaUrl.includes('.mp4') ||
                    activeStory.mediaUrl.includes('.webm'))
              );

            return (
              <div
                data-allow-zoom="true"
                className="story-canvas allow-zoom absolute inset-0 z-0 overflow-hidden bg-black flex items-center justify-center"
              >
                {/* Atmospheric Blurred Backdrop */}
                {isVideo ? (
                  <video
                    src={activeStory.mediaUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-115 pointer-events-none select-none"
                  />
                ) : (
                  <img
                    src={activeStory.mediaUrl}
                    alt="Story Backdrop"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-115 pointer-events-none select-none"
                  />
                )}

                {isVideo ? (
                  <video
                    src={activeStory.mediaUrl}
                    autoPlay
                    loop
                    muted={isMuted}
                    playsInline
                    style={{
                      transform: mediaAdj
                        ? `translate(${mediaAdj.panX || 0}px, ${mediaAdj.panY || 0}px) scale(${
                            mediaAdj.scale || 1
                          }) rotate(${mediaAdj.rotation || 0}deg) ${mediaAdj.isFlipped ? 'scaleX(-1)' : ''}`
                        : undefined,
                      objectFit: mediaAdj?.fitMode || 'contain',
                      transformOrigin: 'center center'
                    }}
                    className={`relative z-10 w-full h-full select-none ${filterCss}`}
                  />
                ) : (
                  <img
                    src={activeStory.mediaUrl}
                    alt="Story"
                    style={{
                      transform: mediaAdj
                        ? `translate(${mediaAdj.panX || 0}px, ${mediaAdj.panY || 0}px) scale(${
                            mediaAdj.scale || 1
                          }) rotate(${mediaAdj.rotation || 0}deg) ${mediaAdj.isFlipped ? 'scaleX(-1)' : ''}`
                        : undefined,
                      objectFit: mediaAdj?.fitMode || 'contain',
                      transformOrigin: 'center center'
                    }}
                    className={`relative z-10 w-full h-full select-none ${filterCss}`}
                    draggable={false}
                  />
                )}

                {/* KiraKira Sparkles FX */}
                {activeStory.sparklesEffect && (
                  <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
                    {[...Array(12)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute text-amber-300 animate-pulse drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] select-none"
                        style={{
                          top: `${(i * 17 + 5) % 90}%`,
                          left: `${(i * 29 + 11) % 90}%`,
                          fontSize: `${14 + (i % 4) * 4}px`,
                          animationDuration: `${1.2 + (i % 3) * 0.4}s`
                        }}
                      >
                        ✨
                      </div>
                    ))}
                  </div>
                )}

                {/* Cinema Vignette FX */}
                {activeStory.vignetteEffect && (
                  <div
                    className="absolute inset-0 pointer-events-none z-10"
                    style={{
                      background: 'radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,0.85) 100%)'
                    }}
                  />
                )}

                {/* Top & Bottom Cinematic Vignettes */}
                <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 via-black/30 to-transparent pointer-events-none z-10" />
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none z-10" />
              </div>
            );
          })()
        ) : (
          <div
            className={`absolute inset-0 z-0 bg-gradient-to-br ${
              activeStory.backgroundGradient || 'from-black via-zinc-900 to-zinc-800'
            }`}
          >
            {activeStory.sparklesEffect && (
              <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
                {[...Array(12)].map((_, i) => (
                  <div
                    key={i}
                    className="absolute text-amber-300 animate-pulse drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] select-none"
                    style={{
                      top: `${(i * 17 + 5) % 90}%`,
                      left: `${(i * 29 + 11) % 90}%`,
                      fontSize: `${14 + (i % 4) * 4}px`,
                      animationDuration: `${1.2 + (i % 3) * 0.4}s`
                    }}
                  >
                    ✨
                  </div>
                ))}
              </div>
            )}
            {activeStory.vignetteEffect && (
              <div
                className="absolute inset-0 pointer-events-none z-10"
                style={{
                  background: 'radial-gradient(ellipse at center, transparent 38%, rgba(0,0,0,0.85) 100%)'
                }}
              />
            )}
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />
          </div>
        )}

        {/* Freehand Drawing Overlay */}
        {activeStory.drawingDataUrl && (
          <img
            src={activeStory.drawingDataUrl}
            alt="Drawing"
            className="absolute inset-0 w-full h-full object-contain z-10 pointer-events-none"
          />
        )}

        {/* TOP OVERLAYS: Segmented Progress Bar & Author Header (Fades out when holding) */}
        <div
          className={`relative z-20 px-3.5 pt-3 pb-2 space-y-2 shrink-0 transition-opacity duration-200 ${
            isHolding ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {/* Segmented Progress Bars (Story: reflects current user's story sequence) */}
          <div className="flex items-center gap-1.5 w-full">
            {currentAuthorStories.map((s, idx) => (
              <div
                key={s.id}
                className="flex-1 h-[2.5px] bg-white/30 rounded-full overflow-hidden"
              >
                <div
                  className="h-full bg-white transition-all duration-75"
                  style={{
                    width:
                      idx < authorStoryIndex
                        ? '100%'
                        : idx === authorStoryIndex
                        ? `${progress}%`
                        : '0%'
                  }}
                />
              </div>
            ))}
          </div>

          {/* Author Header Row */}
          <div className="flex items-center justify-between text-white pt-1">
            <div className="flex items-center space-x-2.5 min-w-0">
              {/* Gradient Ring Avatar */}
              <div
                className={`p-[1.5px] rounded-full shrink-0 ${
                  isCloseFriends
                    ? 'bg-gradient-to-tr from-[#10b981] to-[#34d399]'
                    : 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]'
                }`}
              >
                <img
                  src={
                    availableUsers.find(u => u && u.uid === activeStory.userId)?.photoURL ||
                    activeStory.userAvatar ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
                  }
                  alt={activeStory.userName}
                  className="w-8 h-8 rounded-full object-cover border border-black"
                />
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold leading-tight text-white truncate drop-shadow">
                  {activeStory.userName}
                </span>
                <span className="text-[11px] text-white/70 font-normal shrink-0">
                  {formatStoryTime(activeStory.createdAt)}
                </span>
                {isCloseFriends && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#10b981] text-white text-[9px] font-bold flex items-center gap-0.5 shrink-0 shadow-xs">
                    <Star className="w-2.5 h-2.5 fill-current" />
                    Close Friends
                  </span>
                )}
                {activeStory.musicSticker && (
                  <span className="text-white/80 shrink-0" title="Audio included">
                    <Music className="w-3 h-3 animate-pulse" />
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons (Volume / Delete / Close) */}
            <div className="flex items-center gap-1 shrink-0">
              {activeStory.musicSticker && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMuted(prev => !prev);
                  }}
                  className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white transition"
                  title={isMuted ? 'Unmute Story Music' : 'Mute Story Music'}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-white/60" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-rose-400 animate-pulse" />
                  )}
                </button>
              )}

              {isAuthor && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowDeleteConfirm(true);
                  }}
                  className="p-1.5 rounded-full bg-black/40 hover:bg-rose-950/80 hover:text-rose-400 text-white/80 transition"
                  title="Delete Story"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveStory(null);
                }}
                className="p-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white transition"
                aria-label="Close story"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* CENTER CONTENT & STICKERS (Fades out text overlay when holding) */}
        <div
          className={`relative z-20 flex-1 px-6 py-4 flex flex-col ${
            activeStory.textPosition === 'top'
              ? 'justify-start pt-4'
              : activeStory.textPosition === 'bottom'
              ? 'justify-end pb-6'
              : 'justify-center'
          } items-center gap-3 overflow-y-auto no-scrollbar transition-opacity duration-200 ${
            isHolding ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {/* Music Sticker */}
          {activeStory.musicSticker && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-lg">
              <Music className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
              <span>{activeStory.musicSticker}</span>
            </div>
          )}

          {/* Time & Weather Stickers */}
          {(activeStory.timeSticker || activeStory.temperatureSticker) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {activeStory.timeSticker && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-black text-xs font-black shadow-xl tracking-wider">
                  <Clock className="w-3.5 h-3.5 text-zinc-900" />
                  <span>{activeStory.timeSticker}</span>
                </div>
              )}
              {activeStory.temperatureSticker && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-xl">
                  <span>☀️ {activeStory.temperatureSticker}</span>
                </div>
              )}
            </div>
          )}

          {/* Location, Mention, Link & Hashtag Stickers */}
          {(activeStory.locationSticker || activeStory.mentionSticker || activeStory.actionLink || activeStory.hashtagSticker) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {activeStory.locationSticker && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-black text-[11px] font-bold shadow-md">
                  <MapPin className="w-3 h-3 text-rose-500" />
                  {activeStory.locationSticker}
                </span>
              )}
              {activeStory.mentionSticker && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-black/80 text-white border border-white/25 text-[11px] font-bold shadow-md">
                  <AtSign className="w-3 h-3 text-amber-400" />
                  {activeStory.mentionSticker.replace(/^@/, '')}
                </span>
              )}
              {activeStory.hashtagSticker && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-rose-600 text-white text-[11px] font-bold shadow-md">
                  <Hash className="w-3 h-3" />
                  {activeStory.hashtagSticker.replace(/^#/, '')}
                </span>
              )}
              {activeStory.actionLink && (
                <a
                  href={activeStory.actionLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-blue-600 text-[11px] font-bold shadow-md hover:underline"
                >
                  <Link2 className="w-3 h-3" />
                  Visit Link
                </a>
              )}
            </div>
          )}

          {/* Add Yours Prompt Sticker */}
          {activeStory.addYoursPrompt && (
            <div
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                setActiveStory(null);
                window.dispatchEvent(new CustomEvent('chatflayer:open-add-story'));
              }}
              className="px-4 py-2 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white text-xs font-bold shadow-2xl border border-white/25 flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95 transition"
            >
              <div className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center font-black text-sm">
                +
              </div>
              <div className="text-left">
                <div className="text-[9px] text-white/80 uppercase tracking-wider font-extrabold">Add Yours</div>
                <div className="text-xs font-bold">{activeStory.addYoursPrompt}</div>
              </div>
            </div>
          )}

          {/* Multi-Text Layers or Primary Styled Story Text */}
          {activeStory.textLayers && activeStory.textLayers.length > 0 ? (
            activeStory.textLayers.map((layer) => {
              const layerFontCss = FONT_CLASS_MAP[layer.fontStyle || 'classic'] || 'font-sans font-bold';
              const layerBgClass =
                layer.textBgStyle === 'solid-black'
                  ? 'bg-black text-white px-3.5 py-1.5 rounded-xl shadow-lg'
                  : layer.textBgStyle === 'solid-white'
                  ? 'bg-white text-black px-3.5 py-1.5 rounded-xl shadow-lg'
                  : layer.textBgStyle === 'glass'
                  ? 'bg-black/45 backdrop-blur-md text-white px-3.5 py-1.5 rounded-xl border border-white/20'
                  : 'drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]';

              return (
                <div
                  key={layer.id}
                  style={{
                    position: 'absolute',
                    left: `${layer.x}%`,
                    top: `${layer.y}%`,
                    transform: 'translate(-50%, -50%)',
                    color:
                      layer.textBgStyle === 'solid-white'
                        ? '#000000'
                        : layer.textBgStyle === 'solid-black'
                        ? '#FFFFFF'
                        : layer.textColor || '#FFFFFF',
                    fontSize: `${layer.textSize || 22}px`,
                    textAlign: layer.textAlign || 'center'
                  }}
                  className={`pointer-events-none select-none max-w-[85%] break-words z-20 ${layerFontCss} ${layerBgClass}`}
                >
                  {layer.text}
                </div>
              );
            })
          ) : (
            activeStory.text && (
              <p
                className={`max-w-xs break-words leading-relaxed ${fontCss} ${textBgClass}`}
                style={{
                  color:
                    activeStory.textBgStyle === 'solid-white'
                      ? '#000000'
                      : activeStory.textBgStyle === 'solid-black'
                      ? '#FFFFFF'
                      : activeStory.textColor || '#FFFFFF',
                  fontSize: `${activeStory.textSize || 20}px`,
                  textAlign: activeStory.textAlign || 'center'
                }}
              >
                {activeStory.text}
              </p>
            )
          )}

          {/* Interactive Votable Poll Sticker */}
          {activeStory.pollQuestion && (
            <div
              data-interactive="true"
              onClick={(e) => e.stopPropagation()}
              className="w-64 rounded-2xl bg-white text-black p-3.5 shadow-2xl space-y-2 text-center"
            >
              <p className="text-xs font-extrabold uppercase tracking-wide">
                {activeStory.pollQuestion}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[0, 1].map((idx) => {
                  const label = activeStory.pollOptions?.[idx] || (idx === 0 ? 'YES 🔥' : 'NO 👀');
                  const count = idx === 0 ? votes0 : votes1;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 50;
                  const voted = activeStory.pollVotes?.[idx]?.includes(currentUser?.uid || '');
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => voteStoryPoll(activeStory.id, idx as 0 | 1)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition border ${
                        voted
                          ? 'bg-black text-white border-black'
                          : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border-zinc-200'
                      }`}
                    >
                      <div>{label}</div>
                      {totalVotes > 0 && (
                        <div className="text-[10px] font-mono opacity-80 mt-0.5">{pct}%</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive Quiz Sticker */}
          {activeStory.quizSticker && (
            <div
              data-interactive="true"
              onClick={(e) => e.stopPropagation()}
              className="w-68 max-w-[280px] rounded-2xl bg-zinc-950/90 border border-white/20 text-white p-3.5 shadow-2xl backdrop-blur-xl space-y-2.5"
            >
              <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-purple-400 font-extrabold">
                <HelpCircle className="w-3.5 h-3.5 text-purple-400" />
                <span>STORY QUIZ</span>
              </div>
              <p className="text-xs font-bold text-center text-white">
                {activeStory.quizSticker.question}
              </p>
              <div className="space-y-1.5">
                {activeStory.quizSticker.options.map((opt, idx) => {
                  const optionVotes = activeStory.quizSticker?.votes?.[idx] || [];
                  const allVotes = Object.values(activeStory.quizSticker?.votes || {}).flat();
                  const totalQuizVotes = allVotes.length;
                  const pct = totalQuizVotes > 0 ? Math.round((optionVotes.length / totalQuizVotes) * 100) : 0;
                  const hasVotedThis = optionVotes.includes(currentUser?.uid || '');
                  const hasVotedAny = allVotes.includes(currentUser?.uid || '');
                  const isCorrect = idx === activeStory.quizSticker?.correctOptionIdx;

                  let bgClass = 'bg-white/10 hover:bg-white/20 text-white border-white/10';
                  if (hasVotedAny) {
                    if (isCorrect) {
                      bgClass = 'bg-emerald-500/80 text-white border-emerald-400 font-bold';
                    } else if (hasVotedThis) {
                      bgClass = 'bg-rose-500/80 text-white border-rose-400 font-bold';
                    } else {
                      bgClass = 'bg-white/5 text-white/50 border-white/5';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={hasVotedAny}
                      onClick={() => voteStoryQuiz(activeStory.id, idx)}
                      className={`w-full py-2 px-3 rounded-xl text-xs flex items-center justify-between transition border ${bgClass}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-black/40 flex items-center justify-center text-[10px] font-bold">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {hasVotedAny && (
                        <span className="text-[11px] font-mono flex items-center gap-0.5">
                          {isCorrect && <Check className="w-3 h-3 text-emerald-200" />}
                          {pct}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive Question Box Sticker */}
          {activeStory.questionPrompt && (
            <form
              data-interactive="true"
              onSubmit={handleSendQuestionBoxAnswer}
              onClick={(e) => e.stopPropagation()}
              className="w-64 rounded-2xl bg-zinc-950/90 text-white p-3.5 shadow-2xl border border-white/20 text-center space-y-2 backdrop-blur-md"
            >
              <p className="text-xs font-bold">{activeStory.questionPrompt}</p>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Type your answer..."
                  value={questionAnswer}
                  onChange={(e) => setQuestionAnswer(e.target.value)}
                  onFocus={() => setIsInputFocused(true)}
                  onBlur={() => setIsInputFocused(false)}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white/15 text-xs text-white placeholder-zinc-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-white text-black text-xs font-bold"
                >
                  Send
                </button>
              </div>
            </form>
          )}

          {/* Interactive Draggable Emoji Slider Sticker */}
          {activeStory.emojiSlider && (
            <div
              data-interactive="true"
              onClick={(e) => e.stopPropagation()}
              className="w-64 rounded-2xl bg-white text-black p-3.5 shadow-2xl space-y-2 text-center"
            >
              <p className="text-xs font-bold">{activeStory.emojiSlider.question}</p>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderValue}
                  onChange={(e) => setSliderValue(Number(e.target.value))}
                  className="flex-1 accent-rose-500"
                />
                <span className="text-xl">{activeStory.emojiSlider.emoji}</span>
              </div>
            </div>
          )}

          {/* Countdown Sticker */}
          {activeStory.countdownSticker && (
            <div className="w-60 rounded-2xl bg-black/85 text-white border border-white/20 p-3 shadow-xl text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                <Clock className="w-3 h-3" />
                <span>Countdown</span>
              </div>
              <p className="text-xs font-bold mt-0.5">{activeStory.countdownSticker.title}</p>
              <p className="text-[11px] font-mono text-zinc-300 mt-1">
                {activeStory.countdownSticker.timeLabel}
              </p>
            </div>
          )}

          {/* Floating Emoji Stickers */}
          {activeStory.floatingStickers?.map((stk) => (
            <span
              key={stk.id}
              style={{ left: `${stk.x}%`, top: `${stk.y}%` }}
              className="absolute text-3xl drop-shadow-lg pointer-events-none"
            >
              {stk.content}
            </span>
          ))}
        </div>

        {/* BOTTOM AREA: Story Reaction & Reply Controls */}
        <div
          className={`relative z-20 px-3 pb-5 pt-2 transition-opacity duration-200 ${
            isHolding ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {isAuthor ? (
            /* Author's Bottom Bar: ChatFlayer "Activity" Pill with Recent Viewers */
            <button
              type="button"
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                setShowViewersSheet(true);
              }}
              className="w-full flex items-center justify-between text-white text-xs py-2.5 px-4 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-xl border border-white/20 transition cursor-pointer group shadow-2xl"
            >
              <div className="flex items-center space-x-2">
                {/* Stacked Viewer Avatars */}
                {recentViewers.length > 0 ? (
                  <div className="flex -space-x-2 overflow-hidden">
                    {recentViewers.map((rv, idx) => (
                      <img
                        key={rv.uid || idx}
                        src={
                          rv.avatarUrl ||
                          rv.avatar ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
                        }
                        alt="Viewer"
                        className="inline-block h-6 w-6 rounded-full ring-2 ring-black object-cover"
                      />
                    ))}
                  </div>
                ) : (
                  <Eye className="w-4 h-4 text-white" />
                )}
                <span className="font-bold">
                  Activity · {totalViewsCount} {totalViewsCount === 1 ? 'view' : 'views'}
                </span>
                {totalLikesCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#FF3040] font-bold text-xs pl-1">
                    ❤️ {totalLikesCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-white/80 group-hover:text-white flex items-center gap-1 font-semibold">
                Viewers ↑
              </span>
            </button>
          ) : (
            /* Viewer's Bottom Bar: Quick Reactions + Reply Pill + Heart */
            <div className="space-y-2">
              {/* Quick Reactions Tray */}
              {showQuickReactions && (
                <div
                  data-interactive="true"
                  className="flex items-center justify-between px-2 py-1 rounded-full bg-black/45 backdrop-blur-xl border border-white/15 shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150"
                >
                  {STORY_QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickReaction(emoji);
                      }}
                      className="flex-1 py-1 text-xl hover:scale-135 active:scale-90 transition-transform duration-150 filter drop-shadow focus:outline-none"
                      title={`React ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Story Reply Pill + Heart Action */}
              <form
                data-interactive="true"
                onSubmit={handleSendReply}
                className="flex items-center space-x-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder={`Send message to ${activeStory.userName.split(' ')[0]}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onFocus={() => {
                      setIsInputFocused(true);
                      setIsPaused(true);
                    }}
                    onBlur={() => {
                      setIsInputFocused(false);
                      setIsPaused(false);
                    }}
                    className="w-full pl-4 pr-10 py-2.5 text-xs bg-white/10 focus:bg-white/20 backdrop-blur-xl rounded-full text-white placeholder-white/60 border border-white/20 focus:outline-none focus:border-white transition shadow-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setShowQuickReactions(prev => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/70 hover:text-white transition"
                    title="Toggle Reactions"
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                </div>

                {replyText.trim() ? (
                  <button
                    type="submit"
                    className="p-2.5 rounded-full bg-white text-black hover:scale-105 active:scale-95 transition shadow-lg shrink-0"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  /* Floating Heart Icon */
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    className={`p-2.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/15 transition-transform duration-200 active:scale-75 shrink-0 ${
                      hasLiked ? 'scale-110' : ''
                    }`}
                    aria-label="Like story"
                    title={hasLiked ? 'Unlike story' : 'Like story'}
                  >
                    <Heart
                      className={`w-5 h-5 transition-colors ${
                        hasLiked
                          ? 'fill-[#FF3040] text-[#FF3040] stroke-none animate-heart-pop'
                          : 'text-white stroke-[2]'
                      }`}
                    />
                  </button>
                )}
              </form>
            </div>
          )}
        </div>

        {/* ACTIVITY BOTTOM SHEET */}
        {showViewersSheet && (
          <div
            data-interactive="true"
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 top-12 z-40 bg-[#0B0B0E]/95 backdrop-blur-2xl rounded-t-3xl border-t border-zinc-800 flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200"
          >
            {/* Sheet Handle */}
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1 bg-zinc-700 rounded-full" />
            </div>

            {/* Sheet Header */}
            <div className="p-4 pt-1 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-white" />
                <h3 className="text-sm font-bold text-white">Story Activity</h3>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-white text-[11px] font-mono font-bold">
                  {totalViewsCount}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowViewersSheet(false)}
                className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition"
                title="Close Viewers"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Stats Bar */}
            <div className="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800/80 flex items-center justify-around text-xs">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Eye className="w-3.5 h-3.5 text-white" />
                <span className="font-bold text-white">{totalViewsCount}</span>
                <span className="text-[11px] text-zinc-400">Views</span>
              </div>
              <div className="h-3 w-px bg-zinc-700" />
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Heart className="w-3.5 h-3.5 text-[#FF3040] fill-current" />
                <span className="font-bold text-white">
                  {(activeStory.viewers || []).filter(v => v.reaction === '❤️' || v.hasLiked).length}
                </span>
                <span className="text-[11px] text-zinc-400">Likes</span>
              </div>
              {isAuthor && (
                <>
                  <div className="h-3 w-px bg-zinc-700" />
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 text-[11px]"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>

            {/* Poll Results (if present) */}
            {activeStory.pollQuestion && (
              <div className="p-3 mx-4 mt-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs space-y-2">
                <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
                  <span>📊 Poll Votes</span>
                  <span>{totalVotes} votes</span>
                </div>
                <p className="font-bold text-white">{activeStory.pollQuestion}</p>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-zinc-300">
                    <span>{activeStory.pollOptions?.[0] || 'YES'}</span>
                    <span className="font-mono">
                      {votes0} votes ({totalVotes ? Math.round((votes0 / totalVotes) * 100) : 50}%)
                    </span>
                  </div>
                  <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white transition-all"
                      style={{ width: `${totalVotes ? (votes0 / totalVotes) * 100 : 50}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-300 pt-1">
                    <span>{activeStory.pollOptions?.[1] || 'NO'}</span>
                    <span className="font-mono">
                      {votes1} votes ({totalVotes ? Math.round((votes1 / totalVotes) * 100) : 50}%)
                    </span>
                  </div>
                  <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-zinc-500 transition-all"
                      style={{ width: `${totalVotes ? (votes1 / totalVotes) * 100 : 50}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Quiz Results (if present) */}
            {activeStory.quizSticker && (
              <div className="p-3 mx-4 mt-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs space-y-2">
                <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
                  <span className="flex items-center gap-1 text-purple-400">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Quiz Breakdown
                  </span>
                  <span>
                    {Object.values(activeStory.quizSticker.votes || {}).flat().length} votes
                  </span>
                </div>
                <p className="font-bold text-white">{activeStory.quizSticker.question}</p>
                <div className="space-y-1.5">
                  {activeStory.quizSticker.options.map((opt, oIdx) => {
                    const votes = activeStory.quizSticker?.votes?.[oIdx]?.length || 0;
                    const allVotesCount = Object.values(activeStory.quizSticker?.votes || {}).flat().length;
                    const pct = allVotesCount > 0 ? Math.round((votes / allVotesCount) * 100) : 0;
                    const isCorrect = oIdx === activeStory.quizSticker?.correctOptionIdx;

                    return (
                      <div key={oIdx} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className={isCorrect ? 'text-emerald-400 font-bold' : 'text-zinc-300'}>
                            {String.fromCharCode(65 + oIdx)}. {opt} {isCorrect && '✓ (Correct)'}
                          </span>
                          <span className="font-mono text-zinc-400">
                            {votes} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${isCorrect ? 'bg-emerald-500' : 'bg-zinc-600'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Viewers Search */}
            <div className="p-3 px-4">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search viewers..."
                  value={viewerSearch}
                  onChange={(e) => setViewerSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-full text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white"
                />
              </div>
            </div>

            {/* Viewers List with Reaction Badges */}
            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
              {filteredViewers.length === 0 ? (
                <div className="py-8 text-center text-zinc-500 text-xs">
                  {viewerSearch ? 'No matching viewers found.' : 'No views yet.'}
                </div>
              ) : (
                filteredViewers.map((viewer) => {
                  const displayName = viewer?.displayName || viewer?.name || 'Friend';
                  const avatar =
                    viewer?.avatarUrl ||
                    viewer?.avatar ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80';
                  const handle = viewer?.username ? `@${viewer.username}` : `@${displayName.toLowerCase().replace(/\s+/g, '')}`;

                  return (
                    <div
                      key={viewer.uid}
                      className="flex items-center justify-between p-2 rounded-2xl hover:bg-zinc-900 transition group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          {/* Story Gradient Ring */}
                          <div className="p-[1.5px] rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
                            <img
                              src={avatar}
                              alt={displayName}
                              className="w-9 h-9 rounded-full object-cover border border-black"
                            />
                          </div>

                          {/* Reaction Badge on Avatar */}
                          {viewer.reaction && (
                            <span className="absolute -bottom-1 -right-1 text-xs filter drop-shadow">
                              {viewer.reaction}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-white truncate">
                              {displayName}
                            </p>
                            {viewer.reaction && (
                              <span className="text-xs">{viewer.reaction}</span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {handle} · {formatStoryTime(viewer.viewedAt)}
                          </p>
                        </div>
                      </div>

                      {/* Heart or Quick DM Button */}
                      <div className="flex items-center gap-2 shrink-0">
                        {(viewer.reaction === '❤️' || viewer.hasLiked) && (
                          <span title="Liked this story" className="flex items-center">
                            <Heart className="w-4 h-4 text-[#FF3040] fill-current animate-in zoom-in-75" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleChatWithViewer(viewer)}
                          className="px-3 py-1 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-bold flex items-center gap-1 transition shrink-0"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Delete Story Confirmation Dialog */}
        {showDeleteConfirm && (
          <div
            data-interactive="true"
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
          >
            <div className="w-full max-w-xs bg-[#121216] border border-zinc-800 rounded-3xl p-5 text-center shadow-2xl space-y-4">
              <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center border border-rose-500/20">
                <Trash2 className="w-6 h-6" />
              </div>

              <div>
                <h4 className="text-sm font-bold text-white">Delete this story?</h4>
                <p className="text-xs text-zinc-400 mt-1">
                  This will permanently delete your story from your story reel.
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteStory}
                  className="w-full py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {isDeleting ? 'Deleting Story...' : 'Delete Story'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="w-full py-2.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
