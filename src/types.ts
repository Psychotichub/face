export type EmotionKey =
  | 'happy'
  | 'surprised'
  | 'neutral'
  | 'sad'
  | 'angry'
  | 'fearful'
  | 'disgusted';

export interface CustomEmotionMessage {
  title: string;
  message: string;
  perk?: string;
}

export interface AuthorizedPersonRecord {
  id: string;
  file: string;
  url: string;
  projectPath: string;
  name: string;
  role: string;
  clearance: string;
  greeting?: string;
  emotionMessages?: Partial<Record<EmotionKey, CustomEmotionMessage>>;
  sizeBytes: number;
  updatedAt: string;
  configuredInRoster: boolean;
}

export interface RosterResponse {
  folder: string;
  rosterPath: string;
  defaultThreshold: number;
  rosterError: string | null;
  scannedAt: string;
  people: AuthorizedPersonRecord[];
}

export type EnrollmentStatus = 'pending' | 'ready' | 'no-face' | 'error';

export interface EnrolledFace {
  person: AuthorizedPersonRecord;
  status: EnrollmentStatus;
  descriptor: Float32Array | null;
  errorMessage?: string;
  detectionScore?: number;
}

export interface EmotionScores {
  happy: number;
  neutral: number;
  surprised: number;
  sad: number;
  angry: number;
  fearful: number;
  disgusted: number;
}

export interface EmotionProfile {
  key: EmotionKey;
  label: string;
  triggerHint: string;
  effectName: string;
  effectDescription: string;
  defaultTitle: string;
  defaultMessage: string;
  defaultPerk: string;
  accentHex: string;
  softBg: string;
  borderHex: string;
  glowRgba: string;
  secondaryHex: string;
}

export interface DetectedFaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LandmarkPoint {
  x: number;
  y: number;
}

export interface DetectedFace {
  box: DetectedFaceBox;
  landmarks: LandmarkPoint[];
  matchedPerson: AuthorizedPersonRecord | null;
  bestCandidateName: string | null;
  distance: number | null;
  authorized: boolean;
  dominantEmotion: EmotionKey;
  emotionConfidence: number;
  scores: EmotionScores;
}

export interface LiveScanResult {
  hasFace: boolean;
  faces: DetectedFace[];
  isDuoMatch: boolean;
  isDuoSmile: boolean;
  // Primary face convenience fields (prioritizes authorized face)
  box: DetectedFaceBox | null;
  landmarks: LandmarkPoint[];
  matchedPerson: AuthorizedPersonRecord | null;
  bestCandidateName: string | null;
  distance: number | null;
  authorized: boolean;
  dominantEmotion: EmotionKey;
  emotionConfidence: number;
  scores: EmotionScores;
  frameWidth: number;
  frameHeight: number;
}

export type AppSection = 'scanner' | 'authorized' | 'expressions' | 'setup';

export interface UnlockLogEntry {
  id: string;
  timestamp: string;
  personName: string;
  emotion: EmotionKey;
  confidence: number;
  distance: number | null;
  title: string;
  isPreview?: boolean;
}

export interface CapturedMoment {
  id: string;
  dataUrl: string;
  timestamp: string;
  personLabel: string;
  emotion: EmotionKey;
  title: string;
  isPreview?: boolean;
}
