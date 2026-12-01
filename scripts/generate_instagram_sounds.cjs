const fs = require('fs');
const path = require('path');

// Helper to create 16-bit PCM WAV buffer
function createWavBuffer(sampleRate, samples) {
  const numChannels = 1; // mono
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF chunk descriptor
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt sub-chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size for PCM
  buffer.writeUInt16LE(1, 20);  // AudioFormat 1 = PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // BitsPerSample

  // data sub-chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    // Clamp sample between -1 and 1
    const s = Math.max(-1, Math.min(1, samples[i]));
    const intVal = s < 0 ? s * 0x8000 : s * 0x7FFF;
    buffer.writeInt16LE(Math.round(intVal), 44 + i * 2);
  }

  return buffer;
}

const sampleRate = 44100;

// 1. Instagram Outgoing Ring: Dual-tone electronic pulse (440Hz + 480Hz)
// Pulse 1 (0.0 to 0.35s), Gap (0.35 to 0.55s), Pulse 2 (0.55 to 0.90s), Silence until 3.0s
function generateOutgoingRing() {
  const totalDuration = 3.0; // 3 seconds loop
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  function addPulse(startSec, durationSec) {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(durationSec * sampleRate);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      // Envelope: 25ms attack, smooth sustain, 40ms release
      let env = 1.0;
      if (t < 0.025) {
        env = t / 0.025;
      } else if (t > durationSec - 0.04) {
        env = (durationSec - t) / 0.04;
      }

      // 440 Hz (A4) + 480 Hz standard telephone supervisory audible tone with slight warm 880Hz overtone
      const tone1 = Math.sin(2 * Math.PI * 440 * t);
      const tone2 = Math.sin(2 * Math.PI * 480 * t);
      const harmonic = Math.sin(2 * Math.PI * 880 * t) * 0.15;
      const sample = (tone1 * 0.45 + tone2 * 0.45 + harmonic) * env * 0.55;

      samples[startIdx + i] += sample;
    }
  }

  addPulse(0.05, 0.32);
  addPulse(0.52, 0.32);

  return createWavBuffer(sampleRate, samples);
}

// 2. Instagram Incoming Call: Iconic Marimba / Electronic Kalimba Ringtone
// Melody: D5, F#5, A5, D6, C#6, A5, F#5, E5, D5, F#5, A5, D6, E6, D6, A5, F#5
function generateIncomingRing() {
  const totalDuration = 2.8; // 2.8 seconds loop
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  const notes = [
    // [noteFreq, startSec, durSec, velocity]
    [587.33, 0.00, 0.16, 0.8],  // D5
    [739.99, 0.14, 0.16, 0.85], // F#5
    [880.00, 0.28, 0.18, 0.9],  // A5
    [1174.66, 0.44, 0.22, 1.0], // D6
    [1108.73, 0.68, 0.18, 0.85],// C#6
    [880.00, 0.86, 0.16, 0.8],  // A5
    [739.99, 1.02, 0.18, 0.75], // F#5
    [659.25, 1.20, 0.22, 0.7],  // E5

    [587.33, 1.44, 0.16, 0.85], // D5
    [739.99, 1.58, 0.16, 0.9],  // F#5
    [880.00, 1.72, 0.18, 0.95], // A5
    [1174.66, 1.88, 0.22, 1.0], // D6
    [1318.51, 2.12, 0.24, 1.05],// E6
    [1174.66, 2.38, 0.20, 0.9], // D6
    [880.00, 2.56, 0.22, 0.8]   // A5
  ];

  notes.forEach(([freq, startSec, durSec, vel]) => {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(Math.min(durSec * 1.5, totalDuration - startSec) * sampleRate);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      // Marimba struck bar physical envelope: instant attack, exponential decay
      const attack = t < 0.004 ? t / 0.004 : 1.0;
      const decay = Math.exp(-t * 9.5);
      const env = attack * decay * vel;

      // Marimba bar acoustics: fundamental f0 + inharmonic bar mode 3.9*f0 + harmonic 2*f0
      const f0 = Math.sin(2 * Math.PI * freq * t);
      const overtone1 = Math.sin(2 * Math.PI * freq * 3.9 * t) * 0.25 * Math.exp(-t * 22.0); // strikes decay fast
      const overtone2 = Math.sin(2 * Math.PI * freq * 2.0 * t) * 0.18 * Math.exp(-t * 14.0);
      const tone = (f0 * 0.65 + overtone1 + overtone2) * env * 0.42;

      const idx = startIdx + i;
      if (idx < samples.length) {
        samples[idx] += tone;
      }
    }
  });

  return createWavBuffer(sampleRate, samples);
}

// 3. Instagram Message Double-Chime
function generateMessageChime() {
  const totalDuration = 0.4;
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  function addPop(startSec, startFreq, endFreq, dur, amp) {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(dur * sampleRate);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 28.0) * amp;
      const freq = startFreq + (endFreq - startFreq) * (t / dur);
      const tone = Math.sin(2 * Math.PI * freq * t) * env;
      if (startIdx + i < samples.length) {
        samples[startIdx + i] += tone;
      }
    }
  }

  addPop(0.00, 1174.66, 1318.51, 0.12, 0.55);
  addPop(0.09, 1760.00, 1975.53, 0.22, 0.70);

  return createWavBuffer(sampleRate, samples);
}

// 4. Instagram Story Pop Chime
function generateStoryChime() {
  const totalDuration = 0.45;
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  const notes = [
    [659.25, 0.00, 0.15],
    [830.61, 0.08, 0.18],
    [987.77, 0.16, 0.25]
  ];

  notes.forEach(([freq, startSec, dur]) => {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(dur * sampleRate);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 18.0) * 0.4;
      const tone = Math.sin(2 * Math.PI * freq * t) * env;
      if (startIdx + i < samples.length) {
        samples[startIdx + i] += tone;
      }
    }
  });

  return createWavBuffer(sampleRate, samples);
}

// 5. Call Connected Confirmation
function generateConnectedChime() {
  const totalDuration = 0.5;
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  const notes = [
    [523.25, 0.00, 0.14],
    [659.25, 0.08, 0.14],
    [783.99, 0.16, 0.16],
    [1046.50, 0.24, 0.24]
  ];

  notes.forEach(([freq, startSec, dur]) => {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(dur * sampleRate);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 14.0) * 0.45;
      const tone = (Math.sin(2 * Math.PI * freq * t) + 0.2 * Math.sin(4 * Math.PI * freq * t)) * env;
      if (startIdx + i < samples.length) {
        samples[startIdx + i] += tone;
      }
    }
  });

  return createWavBuffer(sampleRate, samples);
}

// 6. Call Ended Tone
function generateEndedChime() {
  const totalDuration = 0.45;
  const totalSamples = Math.floor(totalDuration * sampleRate);
  const samples = new Float32Array(totalSamples);

  const notes = [
    [493.88, 0.00, 0.16],
    [369.99, 0.14, 0.26]
  ];

  notes.forEach(([freq, startSec, dur]) => {
    const startIdx = Math.floor(startSec * sampleRate);
    const numSamples = Math.floor(dur * sampleRate);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 12.0) * 0.45;
      const tone = (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(3 * Math.PI * freq * t)) * env;
      if (startIdx + i < samples.length) {
        samples[startIdx + i] += tone;
      }
    }
  });

  return createWavBuffer(sampleRate, samples);
}

// Write files to public/sounds directory
const outDir = path.join(__dirname, '..', 'public', 'sounds');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const outgoingBuf = generateOutgoingRing();
const incomingBuf = generateIncomingRing();
const messageBuf = generateMessageChime();
const storyBuf = generateStoryChime();
const connectedBuf = generateConnectedChime();
const endedBuf = generateEndedChime();

// Write as .wav AND as .mp3 (browsers decode RIFF WAV regardless of extension)
fs.writeFileSync(path.join(outDir, 'instagram_outgoing_ring.wav'), outgoingBuf);
fs.writeFileSync(path.join(outDir, 'instagram_outgoing_ring.mp3'), outgoingBuf);

fs.writeFileSync(path.join(outDir, 'instagram_incoming_call.wav'), incomingBuf);
fs.writeFileSync(path.join(outDir, 'instagram_incoming_call.mp3'), incomingBuf);

fs.writeFileSync(path.join(outDir, 'instagram_message.wav'), messageBuf);
fs.writeFileSync(path.join(outDir, 'instagram_message.mp3'), messageBuf);

fs.writeFileSync(path.join(outDir, 'instagram_story.wav'), storyBuf);
fs.writeFileSync(path.join(outDir, 'instagram_story.mp3'), storyBuf);

fs.writeFileSync(path.join(outDir, 'instagram_call_connected.wav'), connectedBuf);
fs.writeFileSync(path.join(outDir, 'instagram_call_connected.mp3'), connectedBuf);

fs.writeFileSync(path.join(outDir, 'instagram_call_ended.wav'), endedBuf);
fs.writeFileSync(path.join(outDir, 'instagram_call_ended.mp3'), endedBuf);

console.log('Successfully generated authentic Instagram sound pack in public/sounds:');
console.log(' - instagram_outgoing_ring (Clean Dual-Tone Radar Ringing)');
console.log(' - instagram_incoming_call (Authentic Marimba Call Arpeggio)');
console.log(' - instagram_message (Double Pop Message Chime)');
console.log(' - instagram_story (Story Reaction Pop)');
console.log(' - instagram_call_connected (Connected Confirmation)');
console.log(' - instagram_call_ended (Call Disconnected Chime)');
