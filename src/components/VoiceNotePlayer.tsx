import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, Wand2, Loader2, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';

export interface VoiceNotePlayerProps {
  id: string;
  mediaUrl: string;
  mediaSize?: string;
  text?: string;
  isMe?: boolean;
  transcript?: string;
  isTranscribing?: boolean;
  onTranscribe?: () => void;
}

/**
 * Parses duration in seconds from either a formatted string like "0:02", "00:02", "2s"
 * or from message text like "Voice Note (00:02)".
 */
function extractDurationSeconds(mediaSize?: string, text?: string): number {
  if (mediaSize) {
    const colonMatch = mediaSize.match(/^(\d+):(\d+)$/);
    if (colonMatch) {
      return parseInt(colonMatch[1], 10) * 60 + parseInt(colonMatch[2], 10);
    }
    const secMatch = mediaSize.match(/^(\d+)\s*s$/i);
    if (secMatch) {
      return parseInt(secMatch[1], 10);
    }
  }
  if (text) {
    const parenMatch = text.match(/\((\d+):(\d+)\)/);
    if (parenMatch) {
      return parseInt(parenMatch[1], 10) * 60 + parseInt(parenMatch[2], 10);
    }
  }
  return 0;
}

/**
 * Format seconds as audio timer M:SS (e.g. 0:02, 1:15, 0:00).
 */
function formatAudioTimer(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Generate realistic, natural speech waveform heights deterministically based on audio source string
function generateDeterministicWaveform(seed: string, count = 30): number[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }

  const bars: number[] = [];
  let prev = 45;

  for (let i = 0; i < count; i++) {
    const pseudo = Math.abs(Math.sin((hash + i * 37) * 0.1));
    const target = 22 + Math.floor(pseudo * 72);
    const smoothed = Math.round(prev * 0.35 + target * 0.65);
    bars.push(Math.max(20, Math.min(95, smoothed)));
    prev = smoothed;
  }

  // Taper the beginning and end slightly like human speech
  if (bars.length > 4) {
    bars[0] = Math.round(bars[0] * 0.4);
    bars[1] = Math.round(bars[1] * 0.65);
    bars[bars.length - 2] = Math.round(bars[bars.length - 2] * 0.65);
    bars[bars.length - 1] = Math.round(bars[bars.length - 1] * 0.4);
  }

  return bars;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  id,
  mediaUrl,
  mediaSize,
  text,
  isMe = false,
  transcript,
  isTranscribing = false,
  onTranscribe
}) => {
  const initialDuration = useMemo(() => extractDurationSeconds(mediaSize, text), [mediaSize, text]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(initialDuration);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  // Deterministic waveform profile (30 dynamic bars)
  const waveformBars = useMemo(
    () => generateDeterministicWaveform(mediaUrl || id, 30),
    [mediaUrl, id]
  );

  const effectiveDuration = duration > 0 ? duration : initialDuration;
  const progress = effectiveDuration > 0 ? Math.min(Math.max(currentTime / effectiveDuration, 0), 1) : 0;

  // Initialize Audio instance and listen to events
  useEffect(() => {
    const audio = new Audio();
    audio.src = mediaUrl;
    audio.preload = 'metadata';
    audioRef.current = audio;

    const handleLoadedMetadata = () => {
      if (isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      } else {
        // Resolve duration for streaming WebM recordings where duration initially reports Infinity
        audio.currentTime = Number.MAX_SAFE_INTEGER;
        audio.ontimeupdate = () => {
          audio.ontimeupdate = null;
          if (isFinite(audio.duration) && audio.duration > 0) {
            setDuration(audio.duration);
          }
          audio.currentTime = 0;
        };
      }
    };

    const handleTimeUpdate = () => {
      if (!isScrubbing) {
        setCurrentTime(audio.currentTime);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      audio.currentTime = 0;
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);

    // Global coordinator: pause this audio if another voice note begins playing
    const handleGlobalPause = (e: Event) => {
      const customEvt = e as CustomEvent<{ playingId: string }>;
      if (customEvt.detail?.playingId !== id) {
        audio.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener('chatflayer:pause-other-audios', handleGlobalPause);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
      window.removeEventListener('chatflayer:pause-other-audios', handleGlobalPause);
      audio.pause();
      audio.src = '';
    };
  }, [mediaUrl, id, isScrubbing]);

  // Toggle Play / Pause
  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      // Pause any other playing voice notes across the app
      window.dispatchEvent(
        new CustomEvent('chatflayer:pause-other-audios', {
          detail: { playingId: id }
        })
      );

      audio.playbackRate = playbackSpeed;
      audio.play().then(() => {
        setIsPlaying(true);
      }).catch((err) => {
        console.warn('Playback error:', err);
      });
    }
  }, [isPlaying, id, playbackSpeed]);

  // Cycle playback speed: 1x -> 1.5x -> 2x -> 1x
  const cyclePlaybackSpeed = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const speeds: (1 | 1.5 | 2)[] = [1, 1.5, 2];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackSpeed(nextSpeed);

    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  }, [playbackSpeed]);

  // Interactive Waveform Scrubbing
  const seekToPosition = useCallback(
    (clientX: number) => {
      if (!waveformRef.current || !audioRef.current) return;
      const rect = waveformRef.current.getBoundingClientRect();
      const clickX = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, clickX / rect.width));

      const total = effectiveDuration || audioRef.current.duration || 1;
      const newTime = ratio * total;
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    },
    [effectiveDuration]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsScrubbing(true);
    seekToPosition(e.clientX);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isScrubbing) {
      seekToPosition(e.clientX);
    }
  };

  const handlePointerUp = () => {
    setIsScrubbing(false);
  };

  // Precise countdown behavior:
  // - Before playing / idle: shows total duration (e.g. 0:02)
  // - While playing: counts down remaining seconds (e.g. 0:02 -> 0:01 -> 0:00)
  const remainingSeconds = Math.max(0, Math.ceil(effectiveDuration - currentTime));
  const timeDisplay = isPlaying
    ? formatAudioTimer(remainingSeconds)
    : formatAudioTimer(Math.round(effectiveDuration));

  return (
    <div className="flex flex-col space-y-1 w-full max-w-[285px] select-none">
      {/* ========================================================================= */}
      {/* 1. VOICE MESSAGE CAPSULE                                                  */}
      {/* ========================================================================= */}
      <div className="flex items-center space-x-2.5 px-2 py-1.5 w-full">
        {/* Play / Pause Circular Button */}
        <button
          type="button"
          onClick={togglePlay}
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-md transition-all active:scale-90 cursor-pointer ${
            isMe
              ? 'bg-white text-violet-700 hover:bg-zinc-100 shadow-violet-900/30'
              : 'bg-zinc-900 text-white dark:bg-white dark:text-black hover:opacity-90 shadow-black/20'
          }`}
          aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 ml-0.5 fill-current" />
          )}
        </button>

        {/* Center: Scannable Waveform with Scrubbing */}
        <div
          ref={waveformRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="flex-1 flex items-center space-x-[2px] h-7 cursor-pointer touch-none relative py-1"
          title="Drag to scrub voice message"
        >
          {waveformBars.map((height, idx) => {
            const barRatio = idx / waveformBars.length;
            const isPlayed = barRatio <= progress;

            return (
              <div
                key={idx}
                className="flex-1 flex items-center justify-center h-full relative"
              >
                <span
                  style={{ height: `${height}%` }}
                  className={`w-full max-w-[2.5px] rounded-full transition-all duration-75 ${
                    isPlayed
                      ? isMe
                        ? 'bg-white opacity-100 scale-y-105'
                        : 'bg-zinc-900 dark:bg-white opacity-100 scale-y-105'
                      : isMe
                      ? 'bg-white/40 hover:bg-white/60'
                      : 'bg-zinc-400/50 dark:bg-zinc-500/50 hover:opacity-75'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Right: Countdown Timer + Speed Pill */}
        <div className="flex items-center space-x-1.5 shrink-0">
          <span
            className={`text-xs font-mono font-semibold tabular-nums min-w-[28px] text-right ${
              isMe ? 'text-white' : 'text-zinc-800 dark:text-zinc-200'
            }`}
          >
            {timeDisplay}
          </span>

          <button
            type="button"
            onClick={cyclePlaybackSpeed}
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold transition cursor-pointer active:scale-95 ${
              playbackSpeed > 1
                ? isMe
                  ? 'bg-white text-violet-700 font-extrabold shadow-xs'
                  : 'bg-emerald-500 text-white font-extrabold shadow-xs'
                : isMe
                ? 'bg-white/20 hover:bg-white/30 text-white'
                : 'bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/20 text-inherit'
            }`}
            title="Toggle playback speed"
          >
            {playbackSpeed}x
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. SUBTLE AI TRANSCRIPTION ROW                                            */}
      {/* ========================================================================= */}
      <div className="px-2 pt-0.5 pb-0.5">
        {!transcript ? (
          <button
            type="button"
            onClick={onTranscribe}
            disabled={isTranscribing}
            className={`flex items-center space-x-1 text-[10.5px] font-medium transition cursor-pointer active:scale-95 ${
              isMe
                ? 'text-white/75 hover:text-white'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
            title="Transcribe Voice Note with AI"
          >
            {isTranscribing ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Transcribing...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3" />
                <span>Transcribe</span>
              </>
            )}
          </button>
        ) : (
          <div
            className={`rounded-xl p-2 text-xs transition-all ${
              isMe
                ? 'bg-white/15 text-white border border-white/20'
                : 'bg-black/5 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 border border-black/5 dark:border-white/10'
            }`}
          >
            <div
              onClick={() => setShowTranscript((prev) => !prev)}
              className="flex items-center justify-between cursor-pointer text-[10px] font-semibold opacity-85 mb-1"
            >
              <span className="flex items-center space-x-1">
                <Sparkles className="w-3 h-3" />
                <span>AI Transcript</span>
              </span>
              {showTranscript ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </div>
            {showTranscript && (
              <p className="italic leading-relaxed whitespace-pre-wrap select-text">
                &ldquo;{transcript}&rdquo;
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
