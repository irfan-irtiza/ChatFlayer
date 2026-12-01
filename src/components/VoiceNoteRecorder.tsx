import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  Lock,
  Trash2,
  Send,
  Pause,
  Play,
  ChevronLeft,
  ChevronUp,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { formatDuration } from '../utils/crypto';

export interface VoiceNoteRecorderProps {
  onSend: (audioBlob: Blob, base64Audio: string, durationSeconds: number) => Promise<void>;
  onCancel: () => void;
  onError?: (errorMessage: string) => void;
  mode?: 'note' | 'dictate';
}

export const VoiceNoteRecorder: React.FC<VoiceNoteRecorderProps> = ({
  onSend,
  onCancel,
  onError,
  mode = 'note'
}) => {
  // Recording states
  const [isLocked, setIsLocked] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [isCanceling, setIsCanceling] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Gesture drag offsets (relative to initial touch/pointer down)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Real-time audio waveform amplitudes (18-24 bars)
  const [liveAmplitudes, setLiveAmplitudes] = useState<number[]>(() =>
    new Array(22).fill(15)
  );

  // Preview playback (when paused in locked mode)
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewProgress, setPreviewProgress] = useState(0); // 0 to 1
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Refs for audio stream & recording
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  // Web Audio API analyzer for real-time live waveform
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Thresholds for gestures
  const LOCK_THRESHOLD_Y = -50; // Drag up >= 50px locks recording
  const CANCEL_THRESHOLD_X = -65; // Drag left >= 65px cancels recording

  // Update seconds ref
  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  // Clean up all resources on unmount
  const cleanupRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close().catch(() => {});
      } catch {}
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
  }, [previewUrl]);

  // Initialize microphone, audio context and MediaRecorder
  useEffect(() => {
    let isMounted = true;

    const startRecordingSession = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: { ideal: 48000 },
            channelCount: 1
          }
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Sound & haptic feedback for record start
        soundEffects.playVoiceRecordStart();
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(40);
        }

        // Web Audio Analyzer for dynamic live audio waveform
        try {
          const AudioContextClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const audioCtx = new AudioContextClass();
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.65;
          source.connect(analyser);

          audioCtxRef.current = audioCtx;
          analyserRef.current = analyser;

          // Animation loop for bouncing audio bars
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const updateAmplitudes = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);

            // Compute current vocal energy level (0 to 100)
            let sum = 0;
            const len = dataArray.length;
            for (let i = 0; i < len; i++) {
              sum += dataArray[i];
            }
            const average = sum / (len || 1);
            // Map to percentage height between 15% and 95%
            const normalized = Math.min(Math.max((average / 128) * 100, 15), 95);

            setLiveAmplitudes((prev) => {
              const next = [...prev.slice(1), normalized];
              return next;
            });

            animFrameRef.current = requestAnimationFrame(updateAmplitudes);
          };

          animFrameRef.current = requestAnimationFrame(updateAmplitudes);
        } catch (e) {
          console.warn('Web Audio analyzer initialization notice:', e);
        }

        // Determine best supported MIME type
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 128000 });

        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.start(100);

        // Timer
        setSeconds(0);
        timerRef.current = setInterval(() => {
          setSeconds((s) => s + 1);
        }, 1000);
      } catch (err) {
        console.error('Microphone access failed:', err);
        onError?.('Microphone access was denied. Please allow microphone permissions.');
        onCancel();
      }
    };

    startRecordingSession();

    return () => {
      isMounted = false;
      cleanupRecording();
    };
  }, [onError, onCancel, cleanupRecording]);

  // Handle Cancel / Trash
  const handleCancel = useCallback(() => {
    setIsCanceling(true);
    soundEffects.playVoiceRecordCancel();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([30, 40, 30]);
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }

    cleanupRecording();
    setTimeout(() => {
      onCancel();
    }, 200);
  }, [cleanupRecording, onCancel]);

  // Handle Finish & Send
  const handleFinishAndSend = useCallback(async () => {
    if (isSending) return;
    setIsSending(true);

    soundEffects.playVoiceRecordSend();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(50);
    }

    const duration = Math.max(secondsRef.current, 1);

    const processAndSendBlob = (blob: Blob) => {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        try {
          await onSend(blob, base64, duration);
        } catch (e) {
          console.error('Failed to send voice note:', e);
        } finally {
          cleanupRecording();
        }
      };
      reader.readAsDataURL(blob);
    };

    // If we already prepared a preview blob from pausing
    if (previewBlob) {
      processAndSendBlob(previewBlob);
      return;
    }

    // Otherwise stop mediaRecorder to collect final blob
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const finalBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm'
        });
        processAndSendBlob(finalBlob);
      };
      try {
        recorder.stop();
      } catch {
        const finalBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        processAndSendBlob(finalBlob);
      }
    } else {
      const finalBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      processAndSendBlob(finalBlob);
    }
  }, [isSending, previewBlob, onSend, cleanupRecording]);

  // Handle Lock
  const handleLock = useCallback(() => {
    if (isLocked) return;
    setIsLocked(true);
    setDragOffset({ x: 0, y: 0 });
    setIsDragging(false);
    pointerStartRef.current = null;

    soundEffects.playVoiceRecordLock();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(60);
    }
  }, [isLocked]);

  // Pause / Resume in locked mode (creates previewable audio)
  const handleTogglePause = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (!isPaused) {
      // PAUSE RECORDING
      try {
        recorder.pause();
      } catch {}
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsPaused(true);

      // Create previewable audio blob from current recorded chunks
      const currentBlob = new Blob(audioChunksRef.current, {
        type: recorder.mimeType || 'audio/webm'
      });
      setPreviewBlob(currentBlob);
      const url = URL.createObjectURL(currentBlob);
      setPreviewUrl(url);

      // Stop live waveform animation while paused
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    } else {
      // RESUME RECORDING
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        setIsPreviewPlaying(false);
      }
      try {
        recorder.resume();
      } catch {}
      setIsPaused(false);
      setPreviewBlob(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      timerRef.current = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    }
  }, [isPaused, previewUrl]);

  // Preview Play / Pause
  const handleTogglePreviewPlay = () => {
    if (!previewUrl) return;

    if (!previewAudioRef.current) {
      const audio = new Audio(previewUrl);
      previewAudioRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          setPreviewProgress(audio.currentTime / audio.duration);
        }
      };

      audio.onended = () => {
        setIsPreviewPlaying(false);
        setPreviewProgress(0);
      };
    }

    const audio = previewAudioRef.current;
    if (isPreviewPlaying) {
      audio.pause();
      setIsPreviewPlaying(false);
    } else {
      audio.play().catch(() => {});
      setIsPreviewPlaying(true);
    }
  };

  // Preview Scrubbing
  const handlePreviewScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!previewAudioRef.current || !previewUrl) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const audio = previewAudioRef.current;
    if (audio.duration) {
      audio.currentTime = ratio * audio.duration;
      setPreviewProgress(ratio);
    }
  };

  // Touch / Pointer Event Handlers for gesture dragging
  const handlePointerDown = (e: React.PointerEvent) => {
    if (isLocked) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !pointerStartRef.current || isLocked) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;

    // Constrain drag boundaries
    setDragOffset({
      x: Math.min(0, Math.max(dx, -120)), // drag left
      y: Math.min(0, Math.max(dy, -90)) // drag up
    });

    // Detect Slide Up to Lock
    if (dy <= LOCK_THRESHOLD_Y) {
      handleLock();
      return;
    }

    // Detect Slide Left to Cancel
    if (dx <= CANCEL_THRESHOLD_X) {
      handleCancel();
    }
  };

  const handlePointerUp = () => {
    if (isLocked) return;
    setIsDragging(false);
    pointerStartRef.current = null;

    // If released within 0.7 seconds, assume user wants locked hands-free recording
    if (secondsRef.current < 1) {
      handleLock();
    } else {
      // Normal release: send immediately upon release
      handleFinishAndSend();
    }
  };

  const isDraggingToCancel = dragOffset.x < -35;
  const isDraggingToLock = dragOffset.y < -25;

  return (
    <div className="relative w-full select-none animate-in fade-in duration-200">
      {/* ========================================================================= */}
      {/* 1. SLIDE-UP LOCK CAPSULE (Appears above mic while holding in unlocked mode) */}
      {/* ========================================================================= */}
      {!isLocked && (
        <div
          className={`absolute bottom-full right-1 mb-3.5 flex flex-col items-center pointer-events-none transition-all duration-200 ${
            isDraggingToLock
              ? 'scale-110 text-emerald-400 translate-y-[-6px]'
              : 'text-zinc-400 opacity-90'
          }`}
        >
          <div
            className={`w-10 h-14 rounded-full border flex flex-col items-center justify-between py-2 shadow-2xl backdrop-blur-xl transition-all duration-200 ${
              isDraggingToLock
                ? 'bg-emerald-500/25 border-emerald-400/60 shadow-emerald-500/30'
                : 'bg-black/85 dark:bg-[#18181c]/90 border-white/15'
            }`}
          >
            <Lock className="w-4 h-4 animate-bounce" />
            <ChevronUp className="w-3.5 h-3.5 opacity-70 animate-pulse" />
          </div>
          <span className="text-[10px] font-semibold tracking-wide uppercase mt-1 px-2 py-0.5 rounded-full bg-black/70 text-zinc-300 backdrop-blur-md">
            Slide up to lock
          </span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN VOICE RECORDING BAR (Modern Studio Pill Shape)                    */}
      {/* ========================================================================= */}
      <div
        className={`flex items-center justify-between rounded-full px-3.5 sm:px-4 py-2 border shadow-xl backdrop-blur-2xl transition-all duration-300 ${
          isCanceling
            ? 'opacity-0 scale-95 duration-200'
            : isLocked
            ? 'bg-white/95 dark:bg-[#151519]/95 border-emerald-500/30 shadow-[0_8px_30px_rgba(0,0,0,0.4)]'
            : 'bg-white/95 dark:bg-[#16161b]/95 border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {/* Left: Delete / Trash Action */}
        <button
          type="button"
          onClick={handleCancel}
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer ${
            isDraggingToCancel
              ? 'bg-rose-500 text-white scale-110 shadow-lg shadow-rose-500/40'
              : 'text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10'
          }`}
          title="Discard Voice Note"
          aria-label="Discard recording"
        >
          <Trash2 className="w-4 h-4 transition-transform duration-200" />
        </button>

        {/* Center: Live Timer + Real-Time Animated Waveform OR Preview Scrub Player */}
        <div className="flex-1 flex items-center justify-center space-x-3 px-2 sm:px-4 min-w-0">
          {/* Pulsing Recording Indicator & Timer */}
          <div className="flex items-center space-x-2 shrink-0">
            <span
              className={`w-2.5 h-2.5 rounded-full transition-colors ${
                isPaused
                  ? 'bg-amber-400'
                  : 'bg-rose-500 animate-pulse duration-700'
              }`}
            />
            <span className="text-xs font-mono font-bold tabular-nums text-zinc-900 dark:text-white tracking-wider">
              {formatDuration(seconds)}
            </span>
          </div>

          {/* Conditional: If Paused, Show Interactive Preview Waveform; Else Show Live Bouncing Bars */}
          {isPaused && previewBlob ? (
            <div
              className="flex-1 flex items-center space-x-1.5 h-7 cursor-pointer px-2 py-1 bg-black/5 dark:bg-white/5 rounded-xl border border-black/5 dark:border-white/5"
              onClick={handlePreviewScrub}
              title="Click anywhere to scrub preview"
            >
              {liveAmplitudes.map((amp, idx) => {
                const barProgress = idx / liveAmplitudes.length;
                const isPlayed = barProgress <= previewProgress;
                return (
                  <span
                    key={idx}
                    style={{ height: `${Math.max(amp, 20)}%` }}
                    className={`flex-1 rounded-full transition-colors duration-100 ${
                      isPlayed
                        ? 'bg-emerald-500'
                        : 'bg-zinc-300 dark:bg-zinc-700 opacity-60'
                    }`}
                  />
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex items-center space-x-1 h-7 overflow-hidden px-1">
              {liveAmplitudes.map((amp, idx) => (
                <span
                  key={idx}
                  style={{
                    height: `${amp}%`,
                    transition: 'height 80ms ease-out'
                  }}
                  className="flex-1 rounded-full bg-emerald-500 dark:bg-emerald-400 opacity-90 min-w-[2px] max-w-[4px]"
                />
              ))}
            </div>
          )}

          {/* Slide to Cancel Hint (Only visible when dragging unlocked) */}
          {!isLocked && (
            <div
              className="hidden sm:flex items-center space-x-1 text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0 select-none animate-pulse"
              style={{
                transform: `translateX(${dragOffset.x * 0.4}px)`
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Slide to cancel</span>
            </div>
          )}
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center space-x-1.5 shrink-0">
          {/* In Locked Mode: Pause / Resume / Preview Audio Controls */}
          {isLocked && (
            <>
              {isPaused ? (
                /* Preview Play / Pause */
                <button
                  type="button"
                  onClick={handleTogglePreviewPlay}
                  className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
                  title={isPreviewPlaying ? 'Pause Preview' : 'Listen to Recording'}
                  aria-label="Toggle preview playback"
                >
                  {isPreviewPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  )}
                </button>
              ) : (
                /* Pause Recording */
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer"
                  title="Pause Recording to Listen"
                  aria-label="Pause recording"
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {/* Send Button / Mic Touch Anchor */}
          {isLocked ? (
            <button
              type="button"
              disabled={isSending}
              onClick={handleFinishAndSend}
              className="w-9 h-9 rounded-full bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 transition hover:scale-105 cursor-pointer disabled:opacity-50"
              title="Send Voice Note"
              aria-label="Send voice note"
            >
              {isSending ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : mode === 'dictate' ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4 ml-0.5" />
              )}
            </button>
          ) : (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handleCancel}
              style={{
                transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
                touchAction: 'none'
              }}
              className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/40 cursor-grab active:cursor-grabbing active:scale-110 transition-transform duration-75 relative"
              title="Release to send, slide up to lock, or slide left to cancel"
            >
              <Mic className="w-5 h-5 animate-pulse" />
              {/* Outer Pulsing Aura */}
              <div className="absolute inset-0 rounded-full border-2 border-rose-400 animate-ping opacity-75 pointer-events-none" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
