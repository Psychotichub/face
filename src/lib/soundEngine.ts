import type { EmotionKey } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

interface ToneSpec {
  freq: number;
  delay: number;
  duration: number;
  type: OscillatorType;
  gain: number;
}

const EMOTION_CHORDS: Record<EmotionKey, ToneSpec[]> = {
  happy: [
    { freq: 523.25, delay: 0, duration: 0.42, type: 'triangle', gain: 0.09 }, // C5
    { freq: 659.25, delay: 0.08, duration: 0.45, type: 'triangle', gain: 0.085 }, // E5
    { freq: 783.99, delay: 0.16, duration: 0.58, type: 'sine', gain: 0.08 }, // G5
  ],
  surprised: [
    { freq: 440, delay: 0, duration: 0.28, type: 'sine', gain: 0.075 },
    { freq: 659.25, delay: 0.09, duration: 0.42, type: 'sine', gain: 0.08 },
    { freq: 987.77, delay: 0.18, duration: 0.52, type: 'sine', gain: 0.06 },
  ],
  neutral: [
    { freq: 392, delay: 0, duration: 0.35, type: 'sine', gain: 0.045 },
  ],
  sad: [
    { freq: 392, delay: 0, duration: 0.55, type: 'sine', gain: 0.06 }, // G4
    { freq: 311.13, delay: 0.14, duration: 0.72, type: 'sine', gain: 0.055 }, // Eb4
  ],
  angry: [
    { freq: 196, delay: 0, duration: 0.28, type: 'sawtooth', gain: 0.032 },
    { freq: 185, delay: 0.11, duration: 0.34, type: 'triangle', gain: 0.045 },
  ],
  fearful: [
    { freq: 329.63, delay: 0, duration: 0.42, type: 'sine', gain: 0.055 },
    { freq: 493.88, delay: 0.12, duration: 0.55, type: 'sine', gain: 0.045 },
  ],
  disgusted: [
    { freq: 369.99, delay: 0, duration: 0.2, type: 'triangle', gain: 0.05 },
    { freq: 311.13, delay: 0.1, duration: 0.26, type: 'triangle', gain: 0.045 },
  ],
};

function playNotes(notes: ToneSpec[]) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = note.type;
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    env.gain.setValueAtTime(0.0001, now + note.delay);
    env.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.04);
  }
}

export function playEmotionChime(emotion: EmotionKey) {
  playNotes(EMOTION_CHORDS[emotion]);
}

export function playDuoChime() {
  playNotes([
    { freq: 523.25, delay: 0, duration: 0.45, type: 'triangle', gain: 0.08 },
    { freq: 659.25, delay: 0.07, duration: 0.48, type: 'triangle', gain: 0.075 },
    { freq: 783.99, delay: 0.14, duration: 0.52, type: 'sine', gain: 0.075 },
    { freq: 1046.5, delay: 0.22, duration: 0.65, type: 'sine', gain: 0.08 },
  ]);
}

export function playPasscodeUnlockChime() {
  playNotes([
    { freq: 440, delay: 0, duration: 0.26, type: 'triangle', gain: 0.07 },
    { freq: 554.37, delay: 0.08, duration: 0.3, type: 'triangle', gain: 0.07 },
    { freq: 659.25, delay: 0.16, duration: 0.36, type: 'triangle', gain: 0.075 },
    { freq: 880, delay: 0.25, duration: 0.65, type: 'sine', gain: 0.09 },
  ]);
}

export function playShutterClick() {
  playNotes([
    { freq: 1180, delay: 0, duration: 0.055, type: 'triangle', gain: 0.06 },
    { freq: 640, delay: 0.03, duration: 0.07, type: 'sine', gain: 0.04 },
  ]);
}
