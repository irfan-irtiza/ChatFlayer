/**
 * ChatFlayer High-Definition Sound & Ringtone Pipeline
 * Plays studio-grade sound effects:
 * - Message Notification Chime (/sounds/message_chime.mp3)
 * - Incoming Video/Voice Call Ringtone (/sounds/incoming_call.mp3)
 * - Outgoing Call Radar Ringing (/sounds/outgoing_ring.mp3)
 * - Story & Reaction Pop (/sounds/story_pop.mp3)
 * - Call Connected Confirmation (/sounds/call_connected.mp3)
 * - Call Ended Chime (/sounds/call_ended.mp3)
 *
 * Includes zero-latency Web Audio API synthesizers as graceful fallbacks.
 */

class SoundEffectsManager {
  private ctx: AudioContext | null = null;
  private ringInterval: ReturnType<typeof setInterval> | null = null;
  private isRinging: boolean = false;
  private isOutgoingRinging: boolean = false;
  private currentRingAudio: HTMLAudioElement | null = null;
  private currentOutgoingAudio: HTMLAudioElement | null = null;
  private activeRingNodes: (OscillatorNode | GainNode)[] = [];

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playSoundFile(path: string, volume = 0.85): void {
    if (typeof window === 'undefined') return;
    try {
      const audio = new Audio(path);
      audio.volume = volume;
      audio.play().catch(() => {
        // Fallback to oscillator if autoplay blocks audio elements without user gesture
        if (path.includes('message')) this.fallbackMessageChime();
        else if (path.includes('story')) this.fallbackStoryChime();
        else if (path.includes('connected')) this.fallbackCallConnected();
        else if (path.includes('ended')) this.fallbackCallEnded();
      });
    } catch {
      if (path.includes('message')) this.fallbackMessageChime();
      else if (path.includes('story')) this.fallbackStoryChime();
      else if (path.includes('connected')) this.fallbackCallConnected();
      else if (path.includes('ended')) this.fallbackCallEnded();
    }
  }

  /**
   * Studio Message Double-Chime
   */
  playMessageChime(): void {
    this.playSoundFile('/sounds/message_chime.mp3', 0.9);
  }

  /**
   * Story Notification Chime
   */
  playStoryChime(): void {
    this.playSoundFile('/sounds/story_pop.mp3', 0.85);
  }

  /**
   * Incoming Call Ringtone Loop
   */
  startIncomingRing(): void {
    if (this.isRinging) return;
    this.isRinging = true;

    try {
      const ringAudio = new Audio('/sounds/incoming_call.mp3');
      ringAudio.loop = true;
      ringAudio.volume = 1.0;
      this.currentRingAudio = ringAudio;
      const playPromise = ringAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          // If ring was cancelled or aborted, do NOT fallback
          if (!this.isRinging) return;
          if (err && (err.name === 'AbortError' || err.code === 20)) return;
          this.fallbackIncomingRing();
        });
      }
    } catch {
      if (this.isRinging) {
        this.fallbackIncomingRing();
      }
    }
  }

  /**
   * Stop Incoming Ring or Outgoing Ring immediately
   */
  stopIncomingRing(): void {
    this.isRinging = false;
    this.isOutgoingRinging = false;

    if (this.ringInterval) {
      clearInterval(this.ringInterval);
      this.ringInterval = null;
    }

    // Immediately stop and cancel any running Web Audio ring oscillators
    this.activeRingNodes.forEach((node) => {
      try {
        if ('stop' in node) {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {}
    });
    this.activeRingNodes = [];

    if (this.currentRingAudio) {
      try {
        this.currentRingAudio.pause();
        this.currentRingAudio.currentTime = 0;
        this.currentRingAudio.src = '';
      } catch {}
      this.currentRingAudio = null;
    }

    if (this.currentOutgoingAudio) {
      try {
        this.currentOutgoingAudio.pause();
        this.currentOutgoingAudio.currentTime = 0;
        this.currentOutgoingAudio.src = '';
      } catch {}
      this.currentOutgoingAudio = null;
    }
  }

  stopOutgoingRing(): void {
    this.stopIncomingRing();
  }

  /**
   * Outgoing Calling Ring (Soft ring loop)
   */
  startOutgoingRing(): void {
    if (this.isOutgoingRinging) return;
    this.isOutgoingRinging = true;

    try {
      const outAudio = new Audio('/sounds/outgoing_ring.mp3');
      outAudio.loop = true;
      outAudio.volume = 0.75;
      this.currentOutgoingAudio = outAudio;
      const playPromise = outAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (!this.isOutgoingRinging) return;
          if (err && (err.name === 'AbortError' || err.code === 20)) return;
          this.fallbackOutgoingRing();
        });
      }
    } catch {
      if (this.isOutgoingRinging) {
        this.fallbackOutgoingRing();
      }
    }
  }

  /**
   * Call Connected Confirmation Chime
   */
  playCallConnected(): void {
    this.stopIncomingRing();
    this.playSoundFile('/sounds/call_connected.mp3', 0.9);
  }

  /**
   * Call Ended Tone
   */
  playCallEnded(): void {
    this.stopIncomingRing();
    this.playSoundFile('/sounds/call_ended.mp3', 0.85);
  }

  // =========================================================================
  // Graceful Fallback Synthesizers (used if raw media access is suspended)
  // =========================================================================

  private fallbackMessageChime() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1174.66, now);
      osc1.frequency.exponentialRampToValueAtTime(1318.51, now + 0.04);
      gain1.gain.setValueAtTime(0.22, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.12);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1760.0, now + 0.08);
      osc2.frequency.exponentialRampToValueAtTime(1975.53, now + 0.12);
      gain2.gain.setValueAtTime(0.28, now + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.28);
    } catch {}
  }

  private fallbackStoryChime() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [659.25, 830.61, 987.77].forEach((freq, idx) => {
        const time = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.18, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + 0.22);
      });
    } catch {}
  }

  private fallbackIncomingRing() {
    if (!this.isRinging) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const playPhrase = () => {
        if (!this.isRinging) return;
        const now = ctx.currentTime;
        const melody = [
          { freq: 587.33, offset: 0.00, dur: 0.16, vel: 0.8 },  // D5
          { freq: 739.99, offset: 0.14, dur: 0.16, vel: 0.85 }, // F#5
          { freq: 880.00, offset: 0.28, dur: 0.18, vel: 0.9 },  // A5
          { freq: 1174.66, offset: 0.44, dur: 0.22, vel: 1.0 }, // D6
          { freq: 1108.73, offset: 0.68, dur: 0.18, vel: 0.85 },// C#6
          { freq: 880.00, offset: 0.86, dur: 0.16, vel: 0.8 },  // A5
          { freq: 739.99, offset: 1.02, dur: 0.18, vel: 0.75 }, // F#5
          { freq: 659.25, offset: 1.20, dur: 0.22, vel: 0.7 },  // E5

          { freq: 587.33, offset: 1.44, dur: 0.16, vel: 0.85 }, // D5
          { freq: 739.99, offset: 1.58, dur: 0.16, vel: 0.9 },  // F#5
          { freq: 880.00, offset: 1.72, dur: 0.18, vel: 0.95 }, // A5
          { freq: 1174.66, offset: 1.88, dur: 0.22, vel: 1.0 }, // D6
          { freq: 1318.51, offset: 2.12, dur: 0.24, vel: 1.05 },// E6
          { freq: 1174.66, offset: 2.38, dur: 0.20, vel: 0.9 }, // D6
          { freq: 880.00, offset: 2.56, dur: 0.22, vel: 0.8 }   // A5
        ];

        melody.forEach(({ freq, offset, dur, vel }) => {
          if (!this.isRinging) return;
          const t = now + offset;
          // Fundamental sine
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(freq, t);
          gain1.gain.setValueAtTime(0.24 * vel, t);
          gain1.gain.exponentialRampToValueAtTime(0.001, t + dur);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(t);
          osc1.stop(t + dur);

          // Authentic Marimba wooden overtone (ratio 3.9)
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(freq * 3.9, t);
          gain2.gain.setValueAtTime(0.06 * vel, t);
          gain2.gain.exponentialRampToValueAtTime(0.0005, t + dur * 0.5);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(t);
          osc2.stop(t + dur * 0.5);

          this.activeRingNodes.push(osc1, gain1, osc2, gain2);
        });
      };
      playPhrase();
      this.ringInterval = setInterval(() => {
        if (!this.isRinging) {
          if (this.ringInterval) clearInterval(this.ringInterval);
          return;
        }
        playPhrase();
      }, 2900);
    } catch {}
  }

  private fallbackOutgoingRing() {
    if (!this.isOutgoingRinging) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const playPulse = () => {
        if (!this.isOutgoingRinging) return;
        const now = ctx.currentTime;

        const addBeep = (timeOffset: number) => {
          if (!this.isOutgoingRinging) return;
          const t = now + timeOffset;
          // 440 Hz
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(440, t);
          gain1.gain.setValueAtTime(0.001, t);
          gain1.gain.linearRampToValueAtTime(0.12, t + 0.025);
          gain1.gain.setValueAtTime(0.12, t + 0.28);
          gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(t);
          osc1.stop(t + 0.33);

          // 480 Hz
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(480, t);
          gain2.gain.setValueAtTime(0.001, t);
          gain2.gain.linearRampToValueAtTime(0.12, t + 0.025);
          gain2.gain.setValueAtTime(0.12, t + 0.28);
          gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(t);
          osc2.stop(t + 0.33);

          this.activeRingNodes.push(osc1, gain1, osc2, gain2);
        };

        // Dual-pulse phone radar ringback
        addBeep(0.05);
        addBeep(0.52);
      };

      playPulse();
      this.ringInterval = setInterval(() => {
        if (!this.isOutgoingRinging) {
          if (this.ringInterval) clearInterval(this.ringInterval);
          return;
        }
        playPulse();
      }, 3000);
    } catch {}
  }

  /**
   * Voice Note Audio Effects
   */
  playVoiceRecordStart(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }

  playVoiceRecordLock(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.05);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {}
  }

  playVoiceRecordCancel(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {}
  }

  playVoiceRecordSend(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {}
  }

  private fallbackCallConnected() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const t = now + idx * 0.08;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.22);
      });
    } catch {}
  }

  private fallbackCallEnded() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(493.88, now);
      osc.frequency.setValueAtTime(369.99, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {}
  }
}

export const soundEffects = new SoundEffectsManager();
