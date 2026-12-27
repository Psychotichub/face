import type { EmotionKey, EmotionProfile, EmotionScores } from '../types';

export const EMOTION_ORDER: EmotionKey[] = [
  'happy',
  'surprised',
  'neutral',
  'sad',
  'angry',
  'fearful',
  'disgusted',
];

export const EMPTY_EMOTION_SCORES: EmotionScores = {
  happy: 0,
  neutral: 0,
  surprised: 0,
  sad: 0,
  angry: 0,
  fearful: 0,
  disgusted: 0,
};

export const EMOTION_PROFILES: Record<EmotionKey, EmotionProfile> = {
  happy: {
    key: 'happy',
    label: 'Smile',
    triggerHint: 'Genuine smile or laugh',
    effectName: 'Golden Sunburst',
    effectDescription: 'Warm amber halo with rising golden embers and soft expanding radiance.',
    defaultTitle: 'Golden Moment Unlocked',
    defaultMessage:
      'Your smile lit up the studio. Full member showcase and celebratory welcome features are now open.',
    defaultPerk: 'Welcome Feature Unlocked',
    accentHex: '#F59E0B',
    softBg: 'rgba(245, 158, 11, 0.14)',
    borderHex: 'rgba(245, 158, 11, 0.45)',
    glowRgba: 'rgba(245, 158, 11, 0.24)',
    secondaryHex: '#FDE68A',
  },
  surprised: {
    key: 'surprised',
    label: 'Surprised',
    triggerHint: 'Raised eyebrows or wide gaze',
    effectName: 'Prism Shockwave',
    effectDescription: 'Concentric electric-sky rings pulsing outward with crisp light streaks.',
    defaultTitle: 'Discovery Pulse Active',
    defaultMessage:
      'Something caught your eye. Revealing fresh highlights and early-access previews reserved for your account.',
    defaultPerk: 'Early Previews Open',
    accentHex: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.14)',
    borderHex: 'rgba(56, 189, 248, 0.45)',
    glowRgba: 'rgba(56, 189, 248, 0.22)',
    secondaryHex: '#BAE6FD',
  },
  neutral: {
    key: 'neutral',
    label: 'Calm',
    triggerHint: 'Relaxed, composed posture',
    effectName: 'Horizon Grid',
    effectDescription: 'Quiet geometric scan line gliding smoothly across a subtle studio reticle.',
    defaultTitle: 'Ready for Focus',
    defaultMessage:
      'Identity verified with a calm baseline. Your workspace is open—smile or change expression to trigger special effects.',
    defaultPerk: 'Standard Workspace Ready',
    accentHex: '#94A3B8',
    softBg: 'rgba(148, 163, 184, 0.12)',
    borderHex: 'rgba(148, 163, 184, 0.35)',
    glowRgba: 'rgba(148, 163, 184, 0.14)',
    secondaryHex: '#CBD5E1',
  },
  sad: {
    key: 'sad',
    label: 'Thoughtful',
    triggerHint: 'Soft downturn or quiet frown',
    effectName: 'Indigo Rainfall',
    effectDescription: 'Gentle drifting raindrops and cool indigo mist settling softly down the lens.',
    defaultTitle: 'Take It Slow Today',
    defaultMessage:
      'Long day? Stepping back is okay. Switching your frame to a calm ambient note and quiet reading view.',
    defaultPerk: 'Quiet Reading Note',
    accentHex: '#818CF8',
    softBg: 'rgba(129, 140, 248, 0.14)',
    borderHex: 'rgba(129, 140, 248, 0.42)',
    glowRgba: 'rgba(129, 140, 248, 0.2)',
    secondaryHex: '#C7D2FE',
  },
  angry: {
    key: 'angry',
    label: 'Intense',
    triggerHint: 'Furrowed brow or sharp focus',
    effectName: 'Crimson Embers',
    effectDescription: 'Focused red-orange spark drift with subtle edge warmth and quick frame pulse.',
    defaultTitle: 'High Intensity Detected',
    defaultMessage:
      'Strong focus in the frame. Pausing loud overlays and offering a quick reset message before diving back in.',
    defaultPerk: 'Reset Prompt Active',
    accentHex: '#F43F5E',
    softBg: 'rgba(244, 63, 94, 0.14)',
    borderHex: 'rgba(244, 63, 94, 0.45)',
    glowRgba: 'rgba(244, 63, 94, 0.22)',
    secondaryHex: '#FDA4AF',
  },
  fearful: {
    key: 'fearful',
    label: 'Alert',
    triggerHint: 'Wide, tense expression',
    effectName: 'Guardian Ripple',
    effectDescription: 'Steady teal protective arcs radiating softly from the frame center.',
    defaultTitle: 'Steady Check-In',
    defaultMessage:
      'Everything here is private and local to your browser. No camera frames leave this device.',
    defaultPerk: 'Privacy Check Confirmed',
    accentHex: '#2DD4BF',
    softBg: 'rgba(45, 212, 191, 0.13)',
    borderHex: 'rgba(45, 212, 191, 0.42)',
    glowRgba: 'rgba(45, 212, 191, 0.2)',
    secondaryHex: '#99F6E4',
  },
  disgusted: {
    key: 'disgusted',
    label: 'Skeptical',
    triggerHint: 'Wrinkled nose or raised lip',
    effectName: 'Prism Shutter',
    effectDescription: 'Crisp diagonal lime-emerald prism shards sweeping sideways across the viewport.',
    defaultTitle: 'Fresh Perspective Mode',
    defaultMessage:
      'Not convinced by what you see? We cleared the clutter and surfaced the direct shortcut controls.',
    defaultPerk: 'Minimal View Engaged',
    accentHex: '#A3E635',
    softBg: 'rgba(163, 230, 53, 0.12)',
    borderHex: 'rgba(163, 230, 53, 0.4)',
    glowRgba: 'rgba(163, 230, 53, 0.18)',
    secondaryHex: '#D9F99D',
  },
};

export function pickDominantEmotion(scores: EmotionScores): {
  emotion: EmotionKey;
  confidence: number;
} {
  let bestKey: EmotionKey = 'neutral';
  let bestValue = -1;
  for (const key of EMOTION_ORDER) {
    const value = scores[key] ?? 0;
    if (value > bestValue) {
      bestValue = value;
      bestKey = key;
    }
  }
  return { emotion: bestKey, confidence: Math.max(0, Math.min(1, bestValue)) };
}
