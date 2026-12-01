/**
 * Web Audio Story Music Synthesizer & Sound Engine
 * Generates rich, authentic melodic background music loops for Stories.
 */

class StoryAudioEngine {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private isMuted: boolean = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private activeNodes: (OscillatorNode | GainNode)[] = [];
  private currentTrackName: string = '';

  private getContext(): AudioContext | null {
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

  playStoryMusic(trackName: string): void {
    if (typeof window === 'undefined') return;
    this.stopStoryMusic();

    const ctx = this.getContext();
    if (!ctx) return;

    this.isPlaying = true;
    this.currentTrackName = trackName;

    // Harmonious chord progressions for Stories
    // Frequencies in Hz: C4, D4, E4, F4, G4, A4, B4, C5, etc.
    const CHORDS_POP = [
      [261.63, 329.63, 392.0], // C
      [349.23, 440.0, 523.25], // F
      [220.0, 261.63, 329.63], // Am
      [392.0, 493.88, 587.33]  // G
    ];

    const CHORDS_LOFI = [
      [329.63, 392.0, 493.88, 587.33], // Em7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [349.23, 440.0, 523.25, 659.25], // Fmaj7
      [220.0, 261.63, 329.63, 392.0]   // Am7
    ];

    const isLofi = trackName.toLowerCase().includes('lofi') || trackName.toLowerCase().includes('tycho') || trackName.toLowerCase().includes('chill');
    const chords = isLofi ? CHORDS_LOFI : CHORDS_POP;

    let step = 0;
    const playChord = () => {
      if (!this.isPlaying || this.isMuted) return;
      const chord = chords[step % chords.length];
      step++;

      chord.forEach((freq, idx) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = isLofi ? 'sine' : idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, ctx.currentTime);

          const baseVolume = isLofi ? 0.05 : 0.04;
          gain.gain.setValueAtTime(0.001, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(baseVolume, ctx.currentTime + 0.1);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.4);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(ctx.currentTime);
          osc.stop(ctx.currentTime + 1.5);

          this.activeNodes.push(osc, gain);
        } catch {}
      });
    };

    playChord();
    this.intervalId = setInterval(playChord, 1200);
  }

  stopStoryMusic(): void {
    this.isPlaying = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.activeNodes.forEach(node => {
      try {
        if ('stop' in node) (node as OscillatorNode).stop();
        node.disconnect();
      } catch {}
    });
    this.activeNodes = [];
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopStoryMusic();
    } else if (this.currentTrackName) {
      this.playStoryMusic(this.currentTrackName);
    }
    return this.isMuted;
  }

  getMuted(): boolean {
    return this.isMuted;
  }
}

export const storyAudio = new StoryAudioEngine();
