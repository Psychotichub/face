import * as faceapi from '@vladmandic/face-api';
import { EMPTY_EMOTION_SCORES, pickDominantEmotion } from '../data/emotions';
import type {
  AuthorizedPersonRecord,
  EmotionScores,
  EnrolledFace,
  LiveScanResult,
} from '../types';

const MODEL_BASE_URL = '/models';

let modelsLoaded = false;
let modelLoadPromise: Promise<void> | null = null;

export function areModelsReady(): boolean {
  return modelsLoaded;
}

export async function loadFaceModels(
  onProgress?: (stage: string) => void,
): Promise<void> {
  if (modelsLoaded) return;
  if (modelLoadPromise) return modelLoadPromise;

  modelLoadPromise = (async () => {
    try {
      onProgress?.('Loading detector weights');
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_BASE_URL);

      onProgress?.('Loading reference portrait detector');
      await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_BASE_URL);

      onProgress?.('Loading 68-point facial landmarks');
      await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_BASE_URL);

      onProgress?.('Loading face recognition network');
      await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_BASE_URL);

      onProgress?.('Loading expression classifier');
      await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_BASE_URL);

      modelsLoaded = true;
    } catch (error) {
      modelLoadPromise = null;
      throw error;
    }
  })();

  return modelLoadPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load image at ${src}`));
    img.src = src;
  });
}

export async function extractFaceFromProjectFile(
  person: AuthorizedPersonRecord,
): Promise<EnrolledFace> {
  try {
    const img = await loadImageElement(person.url);

    // Primary high-accuracy pass with SSD MobileNet v1
    let detection = await faceapi
      .detectSingleFace(
        img,
        new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }),
      )
      .withFaceLandmarks()
      .withFaceDescriptor();

    // Fallback pass with TinyFaceDetector at higher resolution for smaller/distant outdoor faces
    if (!detection) {
      detection = await faceapi
        .detectSingleFace(
          img,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.28 }),
        )
        .withFaceLandmarks()
        .withFaceDescriptor();
    }

    if (!detection) {
      detection = await faceapi
        .detectSingleFace(
          img,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: 0.2 }),
        )
        .withFaceLandmarks()
        .withFaceDescriptor();
    }

    if (!detection) {
      return {
        person,
        status: 'no-face',
        descriptor: null,
        errorMessage: 'No clear face found. Use a front-facing portrait.',
      };
    }

    return {
      person,
      status: 'ready',
      descriptor: detection.descriptor,
      detectionScore: detection.detection.score,
    };
  } catch (error) {
    return {
      person,
      status: 'error',
      descriptor: null,
      errorMessage: error instanceof Error ? error.message : 'Failed to process portrait.',
    };
  }
}

export function matchDescriptor(
  descriptor: Float32Array,
  enrolled: EnrolledFace[],
  threshold: number,
): {
  matchedPerson: AuthorizedPersonRecord | null;
  bestCandidateName: string | null;
  distance: number | null;
} {
  let bestDistance = Infinity;
  let bestFace: EnrolledFace | null = null;

  for (const entry of enrolled) {
    if (entry.status !== 'ready' || !entry.descriptor) continue;
    const distance = faceapi.euclideanDistance(descriptor, entry.descriptor);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestFace = entry;
    }
  }

  if (!bestFace || !Number.isFinite(bestDistance)) {
    return {
      matchedPerson: null,
      bestCandidateName: null,
      distance: null,
    };
  }

  const authorized = bestDistance <= threshold;
  return {
    matchedPerson: authorized ? bestFace.person : null,
    bestCandidateName: bestFace.person.name,
    distance: bestDistance,
  };
}

function normalizeExpressions(
  raw: faceapi.FaceExpressions | undefined,
): EmotionScores {
  if (!raw) return { ...EMPTY_EMOTION_SCORES };
  return {
    happy: raw.happy ?? 0,
    neutral: raw.neutral ?? 0,
    surprised: raw.surprised ?? 0,
    sad: raw.sad ?? 0,
    angry: raw.angry ?? 0,
    fearful: raw.fearful ?? 0,
    disgusted: raw.disgusted ?? 0,
  };
}

export async function analyzeMediaSource(
  source: HTMLVideoElement | HTMLImageElement,
  enrolled: EnrolledFace[],
  threshold: number,
  options?: { highAccuracy?: boolean },
): Promise<LiveScanResult> {
  const frameWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const frameHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  const emptyResult: LiveScanResult = {
    hasFace: false,
    faces: [],
    isDuoMatch: false,
    isDuoSmile: false,
    box: null,
    landmarks: [],
    matchedPerson: null,
    bestCandidateName: null,
    distance: null,
    authorized: false,
    dominantEmotion: 'neutral',
    emotionConfidence: 0,
    scores: { ...EMPTY_EMOTION_SCORES },
    frameWidth,
    frameHeight,
  };

  if (!frameWidth || !frameHeight) {
    return emptyResult;
  }

  const detectorOptions = options?.highAccuracy
    ? new faceapi.SsdMobilenetv1Options({ minConfidence: 0.34 })
    : new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 });

  const detections = await faceapi
    .detectAllFaces(source, detectorOptions)
    .withFaceLandmarks()
    .withFaceExpressions()
    .withFaceDescriptors();

  if (!detections || detections.length === 0) {
    return emptyResult;
  }

  const faces = detections.map((detection) => {
    const { matchedPerson, bestCandidateName, distance } = matchDescriptor(
      detection.descriptor,
      enrolled,
      threshold,
    );
    const scores = normalizeExpressions(detection.expressions);
    const { emotion, confidence } = pickDominantEmotion(scores);
    const box = detection.detection.box;

    return {
      box: {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      },
      landmarks: detection.landmarks.positions.map((pt) => ({ x: pt.x, y: pt.y })),
      matchedPerson,
      bestCandidateName,
      distance,
      authorized: Boolean(matchedPerson),
      dominantEmotion: emotion,
      emotionConfidence: confidence,
      scores,
    };
  });

  // Sort so authorized faces come first, then closest distance / largest face
  faces.sort((a, b) => {
    if (a.authorized !== b.authorized) return a.authorized ? -1 : 1;
    const areaA = a.box.width * a.box.height;
    const areaB = b.box.width * b.box.height;
    return areaB - areaA;
  });

  // Track unique authorized people simultaneously in frame
  const uniqueAuthorized = new Map<string, (typeof faces)[number]>();
  for (const face of faces) {
    if (face.authorized && face.matchedPerson) {
      const existing = uniqueAuthorized.get(face.matchedPerson.id);
      if (
        !existing ||
        (face.distance ?? Infinity) < (existing.distance ?? Infinity)
      ) {
        uniqueAuthorized.set(face.matchedPerson.id, face);
      }
    }
  }

  const authorizedFaces = Array.from(uniqueAuthorized.values());
  const isDuoMatch = authorizedFaces.length >= 2;
  const isDuoSmile =
    isDuoMatch &&
    authorizedFaces.every(
      (face) => face.dominantEmotion === 'happy' || face.scores.happy >= 0.45,
    );

  const primary = faces[0];

  return {
    hasFace: true,
    faces,
    isDuoMatch,
    isDuoSmile,
    box: primary.box,
    landmarks: primary.landmarks,
    matchedPerson: primary.matchedPerson,
    bestCandidateName: primary.bestCandidateName,
    distance: primary.distance,
    authorized: primary.authorized,
    dominantEmotion: isDuoSmile ? 'happy' : primary.dominantEmotion,
    emotionConfidence: primary.emotionConfidence,
    scores: primary.scores,
    frameWidth,
    frameHeight,
  };
}

export async function analyzeImageUrl(
  url: string,
  enrolled: EnrolledFace[],
  threshold: number,
): Promise<LiveScanResult> {
  const img = await loadImageElement(url);
  return analyzeMediaSource(img, enrolled, threshold, { highAccuracy: true });
}
