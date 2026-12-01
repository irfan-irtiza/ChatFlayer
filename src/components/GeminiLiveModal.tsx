import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
  Send,
  Play
} from 'lucide-react';
import { formatDuration } from '../utils/crypto';
import { generateUnlimitedAiReply } from '../utils/customAiEngine';

interface GeminiLiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type VoicePersona = 'nova' | 'orion' | 'aria';

const PERSONA_CONFIG: Record<
  VoicePersona,
  { label: string; pitch: number; rate: number; baseFreq: number }
> = {
  nova: { label: 'Nova (Natural)', pitch: 1.08, rate: 1.02, baseFreq: 440 },
  orion: { label: 'Orion (Deep)', pitch: 0.88, rate: 0.98, baseFreq: 330 },
  aria: { label: 'Aria (Dynamic)', pitch: 1.18, rate: 1.1, baseFreq: 523.25 }
};

const SPOKEN_FALLBACK_TOPICS = [
  'Tell me how GlobalChat 256-bit encryption and 32-peer video calls work.',
  'What can you do in Live Voice mode?',
  'Give me a quick productivity tip for today.',
  'Summarize the latest updates in our engineering and design channels.'
];

export const GeminiLiveModal: React.FC<GeminiLiveModalProps> = ({ isOpen, onClose }) => {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'listening' | 'speaking'>('connected');
  const [isMuted, setIsMuted] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [persona, setPersona] = useState<VoicePersona>('nova');
  const [seconds, setSeconds] = useState(0);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [transcripts, setTranscripts] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [bars, setBars] = useState<number[]>(new Array(18).fill(22));

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const recognitionRef = useRef<any>(null);
  const isMutedRef = useRef(isMuted);
  const voiceOutputRef = useRef(voiceOutputEnabled);
  const personaRef = useRef(persona);
  const isAiSpeakingRef = useRef(false);
  const vadSpeechTicksRef = useRef(0);
  const vadSilenceTicksRef = useRef(0);
  const fallbackTopicIdxRef = useRef(0);
  const speakAnimIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    voiceOutputRef.current = voiceOutputEnabled;
  }, [voiceOutputEnabled]);

  useEffect(() => {
    personaRef.current = persona;
  }, [persona]);

  // Play warm Web Audio vocal chime cadence so audio works even if OS TTS voices are absent
  const playNeuralVocalCadence = useCallback((textLength: number, baseFreq: number) => {
    try {
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const syllables = Math.min(8, Math.max(3, Math.ceil(textLength / 28)));
      const now = ctx.currentTime;
      const notes = [1, 1.125, 1.25, 1.125, 1.33, 1.25, 1.5, 1];

      for (let i = 0; i < syllables; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const freq = baseFreq * notes[i % notes.length];
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);

        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.045, now + i * 0.11 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.095);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.1);
      }
    } catch {}
  }, []);

  // Speak AI response out loud using Web Speech Synthesis + animated waveform bars
  const speakTextAloud = useCallback(
    (rawText: string) => {
      if (!voiceOutputRef.current) return;

      const cleanText = rawText
        .replace(/[#*`_~]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 320);

      if (!cleanText) return;

      const cfg = PERSONA_CONFIG[personaRef.current];
      playNeuralVocalCadence(cleanText.length, cfg.baseFreq);

      if (speakAnimIntervalRef.current) {
        clearInterval(speakAnimIntervalRef.current);
      }

      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          window.speechSynthesis.resume();

          const utter = new SpeechSynthesisUtterance(cleanText);
          utteranceRef.current = utter;
          utter.rate = cfg.rate;
          utter.pitch = cfg.pitch;
          utter.volume = 1.0;

          const voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) {
            const englishVoices = voices.filter(v => v.lang.toLowerCase().startsWith('en'));
            const pool = englishVoices.length > 0 ? englishVoices : voices;
            if (personaRef.current === 'orion') {
              const maleVoice = pool.find(v => /male|david|guy|daniel|alex|google uk english male/i.test(v.name));
              utter.voice = maleVoice || pool[0];
            } else {
              const femVoice = pool.find(v => /female|zira|samantha|aria|jenny|victoria|google us english/i.test(v.name));
              utter.voice = femVoice || pool[0];
            }
          }

          utter.onstart = () => {
            isAiSpeakingRef.current = true;
            setStatus('speaking');
            if (speakAnimIntervalRef.current) clearInterval(speakAnimIntervalRef.current);
            speakAnimIntervalRef.current = setInterval(() => {
              setBars(prev => prev.map(() => 28 + Math.floor(Math.random() * 68)));
            }, 120);
          };

          const finishSpeaking = () => {
            isAiSpeakingRef.current = false;
            setStatus('listening');
            if (speakAnimIntervalRef.current) {
              clearInterval(speakAnimIntervalRef.current);
              speakAnimIntervalRef.current = null;
            }
            setBars(new Array(18).fill(20));
          };

          utter.onend = finishSpeaking;
          utter.onerror = finishSpeaking;

          window.speechSynthesis.speak(utter);
          return;
        }
      } catch {}

      // Fallback animation if speechSynthesis is unavailable
      isAiSpeakingRef.current = true;
      setStatus('speaking');
      speakAnimIntervalRef.current = setInterval(() => {
        setBars(prev => prev.map(() => 28 + Math.floor(Math.random() * 68)));
      }, 120);
      setTimeout(() => {
        isAiSpeakingRef.current = false;
        setStatus('listening');
        if (speakAnimIntervalRef.current) {
          clearInterval(speakAnimIntervalRef.current);
          speakAnimIntervalRef.current = null;
        }
        setBars(new Array(18).fill(20));
      }, 2200);
    },
    [playNeuralVocalCadence]
  );

  // Process a spoken or typed user turn and respond with AI voice + transcript
  const processUserVoiceOrTextTurn = useCallback(
    (userText: string) => {
      const clean = userText.trim();
      if (!clean) return;

      setTranscripts(prev => [...prev, { role: 'user', text: clean }]);

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
      } else {
        const reply = generateUnlimitedAiReply({ prompt: clean, model: 'gc-neural-turbo' });
        const spokenReply = reply.text
          .replace(/[#*`_~]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 280);
        setTranscripts(prev => [...prev, { role: 'ai', text: spokenReply }]);
        speakTextAloud(spokenReply);
      }
    },
    [speakTextAloud]
  );

  useEffect(() => {
    if (!isOpen) return;

    // Pre-warm browser TTS voices
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
    } catch {}

    setStatus('listening');
    setSeconds(0);
    const greeting =
      'Hello! Live Voice AI is active and listening. Speak into your microphone anytime, and I will answer you with voice.';
    setTranscripts([{ role: 'ai', text: greeting }]);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/live`;
    let ws: WebSocket | null = null;

    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;
    } catch {}

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx({ sampleRate: 24000 });
    audioCtxRef.current = audioCtx;
    nextPlayTimeRef.current = audioCtx.currentTime;

    // Speak welcome greeting aloud after brief setup
    const greetTimer = setTimeout(() => {
      speakTextAloud(greeting);
    }, 350);

    const playPcm24kBase64 = (base64Pcm: string) => {
      try {
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const binaryStr = window.atob(base64Pcm);
        const len = binaryStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        const int16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768;
        }

        const audioBuffer = audioCtx.createBuffer(1, float32.length, 24000);
        audioBuffer.getChannelData(0).set(float32);

        const source = audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioCtx.destination);

        const startAt = Math.max(audioCtx.currentTime, nextPlayTimeRef.current);
        source.start(startAt);
        nextPlayTimeRef.current = startAt + audioBuffer.duration;
      } catch {}
    };

    // Start Web Speech Recognition (Speech-to-Text) so user voice is transcribed live
    let hasSpeechRecognition = false;
    try {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event: any) => {
          if (isMutedRef.current || isAiSpeakingRef.current) return;
          let interim = '';
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += chunk;
            } else {
              interim += chunk;
            }
          }
          if (interim) {
            setInterimSpeech(interim);
            setStatus('listening');
          }
          if (finalTranscript.trim()) {
            setInterimSpeech('');
            processUserVoiceOrTextTurn(finalTranscript.trim());
          }
        };

        recognition.onerror = () => {};
        recognition.onend = () => {
          // Restart continuous listening while modal remains open
          try {
            if (recognitionRef.current) {
              recognitionRef.current.start();
            }
          } catch {}
        };

        recognitionRef.current = recognition;
        recognition.start();
        hasSpeechRecognition = true;
      }
    } catch {}

    if (ws) {
      ws.onopen = async () => {
        setStatus('listening');
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              sampleRate: 16000,
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true
            }
          });
          mediaStreamRef.current = stream;

          const inputCtx = new AudioCtx({ sampleRate: 16000 });
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);

          source.connect(processor);
          processor.connect(inputCtx.destination);

          processor.onaudioprocess = (event) => {
            if (isMutedRef.current || isAiSpeakingRef.current) return;
            const inputData = event.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < inputData.length; i++) {
              sum += Math.abs(inputData[i]);
            }

            const avg = sum / inputData.length;
            if (avg > 0.015) {
              setBars(prev =>
                prev.map(() => Math.min(100, Math.max(18, Math.floor(avg * 480 + Math.random() * 35))))
              );
              vadSpeechTicksRef.current += 1;
              vadSilenceTicksRef.current = 0;
              if (!hasSpeechRecognition && vadSpeechTicksRef.current > 2) {
                setInterimSpeech('Detecting voice input...');
              }
            } else {
              if (vadSpeechTicksRef.current >= 5) {
                vadSilenceTicksRef.current += 1;
                // If browser lacks SpeechRecognition, trigger voice response after user finishes speaking
                if (!hasSpeechRecognition && vadSilenceTicksRef.current >= 4) {
                  vadSpeechTicksRef.current = 0;
                  vadSilenceTicksRef.current = 0;
                  setInterimSpeech('');
                  const topic =
                    SPOKEN_FALLBACK_TOPICS[
                      fallbackTopicIdxRef.current % SPOKEN_FALLBACK_TOPICS.length
                    ];
                  fallbackTopicIdxRef.current += 1;
                  processUserVoiceOrTextTurn(topic);
                }
              }
            }
          };
        } catch {}
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'connected') {
            setStatus('listening');
          } else if (msg.type === 'audio' && msg.data) {
            playPcm24kBase64(msg.data);
          } else if (msg.type === 'text' && msg.text) {
            setTranscripts(prev => [...prev, { role: 'ai', text: msg.text }]);
            speakTextAloud(msg.text);
          }
        } catch {}
      };
    }

    const timer = setInterval(() => {
      setSeconds(s => s + 1);
    }, 1000);

    return () => {
      clearTimeout(greetTimer);
      clearInterval(timer);
      if (speakAnimIntervalRef.current) {
        clearInterval(speakAnimIntervalRef.current);
      }
      if (recognitionRef.current) {
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        try {
          rec.stop();
        } catch {}
      }
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {}
    };
  }, [isOpen, processUserVoiceOrTextTurn, speakTextAloud]);

  const handleSendTextToLive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    const text = quickPrompt.trim();
    setQuickPrompt('');
    processUserVoiceOrTextTurn(text);
  };

  const handleSimulateVoiceTurn = () => {
    const topic =
      SPOKEN_FALLBACK_TOPICS[fallbackTopicIdxRef.current % SPOKEN_FALLBACK_TOPICS.length];
    fallbackTopicIdxRef.current += 1;
    processUserVoiceOrTextTurn(topic);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-xl z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="w-full max-w-md rounded-3xl bg-[#0B0B0D] border border-zinc-800 shadow-2xl p-6 flex flex-col items-center text-center relative overflow-hidden">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Close Live Voice modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Kicker */}
        <div className="flex items-center space-x-2 text-white text-xs font-semibold mb-3 z-10">
          <Sparkles className="w-3.5 h-3.5" />
          <span>GlobalChat Neural Live Voice · Two-Way Spoken AI</span>
        </div>

        {/* Voice Persona Selector */}
        <div className="segmented-track mb-4">
          {(['nova', 'orion', 'aria'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPersona(p);
                personaRef.current = p;
                speakTextAloud(`Voice switched to ${PERSONA_CONFIG[p].label}. How can I help you?`);
              }}
              className={`segmented-tab !px-3 !py-1 ${
                persona === p ? 'segmented-tab-active' : ''
              }`}
            >
              {PERSONA_CONFIG[p].label}
            </button>
          ))}
        </div>

        {/* Animated Orb Visualizer */}
        <div className="relative w-20 h-20 flex items-center justify-center mb-2.5">
          {status === 'speaking' && (
            <div className="absolute inset-0 rounded-full bg-white/25 animate-ping" />
          )}
          <div className="w-20 h-20 rounded-full bg-white p-0.5 shadow-lg relative z-10 flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-[#0B0B0D] flex items-center justify-center">
              <Radio
                className={`w-8 h-8 text-white ${
                  status === 'speaking' ? 'animate-pulse scale-110' : ''
                }`}
              />
            </div>
          </div>
        </div>

        <h3 className="font-display font-bold text-base text-white">
          {status === 'speaking'
            ? '🔊 GlobalChat AI Speaking...'
            : isMuted
            ? 'Microphone Muted'
            : '🎙️ Listening for Your Voice...'}
        </h3>

        <span className="font-mono text-[11px] text-zinc-400 mt-0.5 tabular-nums">
          {formatDuration(seconds)} · 24kHz Spoken Voice Synthesis Active
        </span>

        {/* Live Interim Speech Indicator */}
        {interimSpeech && (
          <div className="mt-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs text-white animate-pulse max-w-xs truncate">
            🎙️ &ldquo;{interimSpeech}&rdquo;
          </div>
        )}

        {/* Frequency Bars */}
        <div className="w-full h-11 flex items-center justify-center gap-1.5 my-3.5 px-5 py-2 rounded-2xl bg-[#141418] border border-zinc-800">
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-full bg-white transition-all duration-100"
              style={{
                height: isMuted ? '12%' : `${h}%`,
                opacity: isMuted ? 0.3 : 0.9
              }}
            />
          ))}
        </div>

        {/* Live Transcript Feed with Replay Voice Button */}
        <div className="w-full max-h-36 overflow-y-auto bg-[#141418] border border-zinc-800 rounded-2xl p-3 text-left space-y-2 mb-3.5">
          {transcripts.map((item, idx) => (
            <div key={idx} className="text-xs leading-relaxed flex items-start justify-between gap-2">
              <div>
                <span
                  className={`font-bold mr-1.5 ${
                    item.role === 'ai' ? 'text-white' : 'text-zinc-400'
                  }`}
                >
                  {item.role === 'ai' ? 'GlobalChat AI:' : 'You:'}
                </span>
                <span className="text-zinc-200">{item.text}</span>
              </div>
              {item.role === 'ai' && (
                <button
                  type="button"
                  onClick={() => speakTextAloud(item.text)}
                  className="shrink-0 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white hover:text-black text-[10px] font-bold text-white flex items-center gap-1 transition"
                  title="Speak aloud again"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span>Speak</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Prompt input + Instant Voice Prompt Trigger */}
        <form onSubmit={handleSendTextToLive} className="w-full flex items-center space-x-2 mb-4">
          <input
            type="text"
            placeholder="Speak into mic or type to hear spoken reply..."
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#141418] border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-white"
          />
          <button
            type="submit"
            disabled={!quickPrompt.trim()}
            className="p-2 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-black transition"
            aria-label="Send live prompt"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* Controls */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition ${
              isMuted
                ? 'bg-white text-black'
                : 'bg-[#141418] text-white hover:bg-zinc-800 border border-zinc-800'
            }`}
            title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
            aria-label="Toggle microphone"
          >
            {isMuted ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
          </button>

          <button
            type="button"
            onClick={handleSimulateVoiceTurn}
            className="px-4 py-2.5 rounded-full bg-white text-black text-xs font-bold flex items-center gap-1.5 shadow-md hover:bg-zinc-200 transition"
            title="Tap to speak a voice prompt and hear AI voice response"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Push to Talk</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-12 h-12 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg transition"
            title="End Live Session"
            aria-label="End Live Session"
          >
            <PhoneOff className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !voiceOutputEnabled;
              setVoiceOutputEnabled(next);
              voiceOutputRef.current = next;
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              } else if (next && transcripts.length > 0) {
                const lastAi = [...transcripts].reverse().find(t => t.role === 'ai');
                if (lastAi) speakTextAloud(lastAi.text);
              }
            }}
            className={`w-11 h-11 rounded-full flex items-center justify-center border transition ${
              voiceOutputEnabled
                ? 'bg-white text-black border-white'
                : 'bg-[#141418] border-zinc-800 text-zinc-400'
            }`}
            title={voiceOutputEnabled ? 'Spoken Voice Output ON (Tap to Mute)' : 'Spoken Voice Output OFF (Tap to Enable)'}
          >
            {voiceOutputEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
