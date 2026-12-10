const NOTE_FREQ = {
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  C6: 1046.5,
} as const;

// Full Jingle Bells chorus in C Major:
// "Jingle bells, jingle bells, jingle all the way!
//  Oh what fun it is to ride in a one-horse open sleigh!" (x2)
const JINGLE_BELLS_MELODY: number[] = [
  // Phrase 1
  NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.C5, NOTE_FREQ.D5, NOTE_FREQ.E5,
  // Phrase 2
  NOTE_FREQ.F5, NOTE_FREQ.F5, NOTE_FREQ.F5, NOTE_FREQ.F5,
  NOTE_FREQ.F5, NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.E5, NOTE_FREQ.D5, NOTE_FREQ.D5, NOTE_FREQ.E5, NOTE_FREQ.D5, NOTE_FREQ.G5,
  // Phrase 3
  NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.C5, NOTE_FREQ.D5, NOTE_FREQ.E5,
  // Phrase 4 (finale)
  NOTE_FREQ.F5, NOTE_FREQ.F5, NOTE_FREQ.F5, NOTE_FREQ.F5,
  NOTE_FREQ.F5, NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5, NOTE_FREQ.E5,
  NOTE_FREQ.G5, NOTE_FREQ.G5, NOTE_FREQ.F5, NOTE_FREQ.D5, NOTE_FREQ.C5,
];

let sharedAudioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let noteIndex = 0;
let lastClickMs = 0;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function playBellTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec = 0,
  peakGain = 0.22,
  durationSec = 0.45
): void {
  const now = ctx.currentTime + startOffsetSec;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);

  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(freq * 2, now);

  overtoneGain.gain.setValueAtTime(0.0001, now);
  overtoneGain.gain.linearRampToValueAtTime(peakGain * 0.36, now + 0.005);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.55);

  overtone.connect(overtoneGain);
  overtoneGain.connect(ctx.destination);
  overtone.start(now);
  overtone.stop(now + durationSec * 0.58);
}

export function playNextJingleBellNote(): {
  noteIndex: number;
  totalNotes: number;
  isFinale: boolean;
} {
  const nowMs = Date.now();
  if (lastClickMs > 0 && nowMs - lastClickMs > 8000) {
    noteIndex = 0;
  }
  lastClickMs = nowMs;

  const currentIndex = noteIndex;
  const freq = JINGLE_BELLS_MELODY[currentIndex];
  const isFinale = currentIndex === JINGLE_BELLS_MELODY.length - 1;
  noteIndex = (currentIndex + 1) % JINGLE_BELLS_MELODY.length;

  const ctx = getAudioContext();
  if (ctx) {
    try {
      playBellTone(ctx, freq);
      if (isFinale) {
        playBellTone(ctx, NOTE_FREQ.E5, 0.04, 0.11);
        playBellTone(ctx, NOTE_FREQ.G5, 0.08, 0.11);
      }
    } catch {
      // Ignore Web Audio scheduling errors safely
    }
  }

  return {
    noteIndex: currentIndex,
    totalNotes: JINGLE_BELLS_MELODY.length,
    isFinale,
  };
}

/** Festive sparkling chime when clicking the Christmas tree. */
export function playTreeTwinkle(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const notes = [987.77, 1244.51, 1479.98]; // B5 -> D#6 -> F#6
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  } catch {
    // Ignore audio errors
  }
}

/** Cute bouncy "푝!" pop sound when clicking a villager. */
export function playVillagerPop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.085);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  } catch {
    // Ignore audio errors
  }
}

/** Cute double puppy "멍! 멍!" bark when clicking the dog. */
export function playDogBark(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    [0, 0.12].forEach((offset, idx) => {
      const now = ctx.currentTime + offset;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";
      const base = idx === 0 ? 450 : 510;
      osc1.frequency.setValueAtTime(base, now);
      osc1.frequency.exponentialRampToValueAtTime(base * 1.55, now + 0.032);
      osc1.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.09);

      osc2.frequency.setValueAtTime(base * 1.02, now);
      osc2.frequency.exponentialRampToValueAtTime(base * 1.58, now + 0.032);
      osc2.frequency.exponentialRampToValueAtTime(base * 0.74, now + 0.09);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1050, now);
      filter.Q.setValueAtTime(2.0, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.105);
      osc2.stop(now + 0.105);
    });
  } catch {
    // Ignore audio errors
  }
}

/** Gentle snow-puff + delicate crystal ping when dropping a snowball in empty space. */
export function playSnowDrop(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // Soft filtered snow puff
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1850, now);
    filter.Q.setValueAtTime(1.4, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    src.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);

    // Subtle icy crystal ping
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(1318.5, now);
    ping.frequency.exponentialRampToValueAtTime(1568.0, now + 0.09);

    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.linearRampToValueAtTime(0.05, now + 0.006);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.12);
  } catch {
    // Ignore audio errors
  }
}

/** Joyful upward two-note chime when launching the sled. */
export function playSledLaunch(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playBellTone(ctx, NOTE_FREQ.G5, 0, 0.11, 0.22);
    playBellTone(ctx, NOTE_FREQ.C6, 0.07, 0.11, 0.28);
  } catch {
    // Ignore audio errors
  }
}
