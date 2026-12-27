/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Camera,
  Check,
  Eye,
  EyeOff,
  FlipHorizontal2,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmotionEffectsCanvas } from './components/EmotionEffectsCanvas';
import { ExpressionsGuide } from './components/ExpressionsGuide';
import { Header } from './components/Header';
import { MomentsStrip } from './components/MomentsStrip';
import { RosterPanel } from './components/RosterPanel';
import { SetupGuide } from './components/SetupGuide';
import {
  EMOTION_ORDER,
  EMOTION_PROFILES,
  EMPTY_EMOTION_SCORES,
} from './data/emotions';
import { captureMomentCard } from './lib/captureMoment';
import {
  analyzeImageUrl,
  analyzeMediaSource,
  extractFaceFromProjectFile,
  loadFaceModels,
} from './lib/faceEngine';
import {
  playDuoChime,
  playEmotionChime,
  playPasscodeUnlockChime,
  playShutterClick,
} from './lib/soundEngine';
import type {
  AppSection,
  CapturedMoment,
  EmotionKey,
  EnrolledFace,
  LiveScanResult,
  RosterResponse,
  UnlockLogEntry,
} from './types';

const PASSCODE_SEQUENCE: EmotionKey[] = ['neutral', 'happy', 'surprised'];
const STORAGE_KEY = 'persona_gate_progress_v1';

interface StoredProgress {
  unlockedEmotions: EmotionKey[];
  bestSmileSeconds: number;
}

function loadStoredProgress(): StoredProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedEmotions: [], bestSmileSeconds: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      unlockedEmotions: Array.isArray(parsed.unlockedEmotions)
        ? parsed.unlockedEmotions.filter((k): k is EmotionKey =>
            EMOTION_ORDER.includes(k as EmotionKey),
          )
        : [],
      bestSmileSeconds:
        typeof parsed.bestSmileSeconds === 'number' &&
        Number.isFinite(parsed.bestSmileSeconds)
          ? parsed.bestSmileSeconds
          : 0,
    };
  } catch {
    return { unlockedEmotions: [], bestSmileSeconds: 0 };
  }
}

function saveStoredProgress(progress: StoredProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function resolveUnlockedCopy(
  emotion: EmotionKey,
  person: LiveScanResult['matchedPerson'],
  options?: { isDuoMatch?: boolean; isDuoSmile?: boolean },
) {
  if (options?.isDuoSmile) {
    return {
      title: 'Shared Smile Unlocked',
      message:
        'Both authorized members smiled together in the same frame. Duo golden glow and special shared welcome unlocked.',
      perk: 'Duo Synergy Active',
      accentHex: '#F59E0B',
      effectName: 'Dual Golden Burst',
      label: 'Duo Smile',
    };
  }
  if (options?.isDuoMatch) {
    return {
      title: 'Duo Match Unlocked',
      message:
        'Both enrolled members are verified together. Smile together to trigger the shared golden celebration.',
      perk: 'Both Members Verified',
      accentHex: '#38BDF8',
      effectName: 'Dual Link',
      label: 'Duo Mode',
    };
  }

  const base = EMOTION_PROFILES[emotion];
  const custom = person?.emotionMessages?.[emotion];
  return {
    title: custom?.title || base.defaultTitle,
    message: custom?.message || base.defaultMessage,
    perk: custom?.perk || base.defaultPerk,
    accentHex: base.accentHex,
    effectName: base.effectName,
    label: base.label,
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('scanner');

  // Models & project-file roster state
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelStage, setModelStage] = useState('Initializing optical engine');
  const [modelError, setModelError] = useState<string | null>(null);

  const [folder, setFolder] = useState('public/authorized-faces');
  const [rosterPath, setRosterPath] = useState('public/authorized-faces/roster.json');
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [lastScannedAt, setLastScannedAt] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<EnrolledFace[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Camera & scanner settings
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [threshold, setThreshold] = useState(0.56);

  // Detection / preview / moments state
  const [liveResult, setLiveResult] = useState<LiveScanResult | null>(null);
  const [previewEmotion, setPreviewEmotion] = useState<EmotionKey | null>(null);
  const [testSnapshot, setTestSnapshot] = useState<{
    url: string;
    result: LiveScanResult;
  } | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [history, setHistory] = useState<UnlockLogEntry[]>([]);
  const [moments, setMoments] = useState<CapturedMoment[]>([]);
  const [captureFlash, setCaptureFlash] = useState(false);

  // Expression passcode challenge (Calm -> Smile -> Surprised)
  const [passcodeIndex, setPasscodeIndex] = useState(0);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);

  // Persisted emotion collection & best smile streak
  const [progress, setProgress] = useState<StoredProgress>(() => loadStoredProgress());
  const [currentSmileSec, setCurrentSmileSec] = useState(0);

  // Refs for stable animation loop
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const snapshotImgRef = useRef<HTMLImageElement | null>(null);
  const effectsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const enrolledRef = useRef<EnrolledFace[]>([]);
  const thresholdRef = useRef(threshold);
  const soundEnabledRef = useRef(soundEnabled);
  const passcodeIndexRef = useRef(passcodeIndex);
  const vaultUnlockedRef = useRef(vaultUnlocked);
  const smileStartedAtRef = useRef<number | null>(null);
  const duoAnnouncedRef = useRef(false);
  const lastLogRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const emotionStreakRef = useRef<{ emotion: EmotionKey; count: number; stable: EmotionKey }>({
    emotion: 'neutral',
    count: 0,
    stable: 'neutral',
  });
  const [stableEmotion, setStableEmotion] = useState<EmotionKey>('neutral');

  enrolledRef.current = enrolled;
  thresholdRef.current = threshold;
  soundEnabledRef.current = soundEnabled;
  passcodeIndexRef.current = passcodeIndex;
  vaultUnlockedRef.current = vaultUnlocked;

  const readyCount = useMemo(
    () => enrolled.filter((item) => item.status === 'ready').length,
    [enrolled],
  );

  const markEmotionUnlocked = useCallback((emotion: EmotionKey) => {
    setProgress((prev) => {
      if (prev.unlockedEmotions.includes(emotion)) return prev;
      const next: StoredProgress = {
        ...prev,
        unlockedEmotions: [...prev.unlockedEmotions, emotion],
      };
      saveStoredProgress(next);
      return next;
    });
  }, []);

  const advancePasscode = useCallback((emotion: EmotionKey) => {
    if (vaultUnlockedRef.current) return;
    const expected = PASSCODE_SEQUENCE[passcodeIndexRef.current];
    if (emotion !== expected) return;

    const nextIdx = passcodeIndexRef.current + 1;
    if (nextIdx >= PASSCODE_SEQUENCE.length) {
      setPasscodeIndex(PASSCODE_SEQUENCE.length);
      setVaultUnlocked(true);
      if (soundEnabledRef.current) {
        playPasscodeUnlockChime();
      }
    } else {
      setPasscodeIndex(nextIdx);
    }
  }, []);

  const resetPasscode = useCallback(() => {
    setPasscodeIndex(0);
    setVaultUnlocked(false);
  }, []);

  const loadRosterFromDisk = useCallback(async (ensureModels = true) => {
    setRosterLoading(true);
    setModelError(null);

    try {
      if (ensureModels) {
        setModelsLoading(true);
        await loadFaceModels((stage) => setModelStage(stage));
        setModelsLoading(false);
      }

      const response = await fetch(`/api/authorized-faces?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`Server returned ${response.status} while reading project files.`);
      }

      const data = (await response.json()) as RosterResponse;
      setFolder(data.folder);
      setRosterPath(data.rosterPath);
      setRosterError(data.rosterError);
      setLastScannedAt(data.scannedAt);
      setThreshold(data.defaultThreshold);

      const initial: EnrolledFace[] = data.people.map((person) => ({
        person,
        status: 'pending',
        descriptor: null,
      }));
      setEnrolled(initial);

      const processed = await Promise.all(
        data.people.map((person) => extractFaceFromProjectFile(person)),
      );
      setEnrolled(processed);
    } catch (error) {
      setModelsLoading(false);
      setModelError(
        error instanceof Error ? error.message : 'Unable to initialize face scanner.',
      );
    } finally {
      setRosterLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRosterFromDisk(true);
  }, [loadRosterFromDisk]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraBusy(false);
    setLiveResult(null);
    smileStartedAtRef.current = null;
    setCurrentSmileSec(0);
    duoAnnouncedRef.current = false;
    emotionStreakRef.current = { emotion: 'neutral', count: 0, stable: 'neutral' };
    setStableEmotion('neutral');
  }, []);

  const startCamera = useCallback(async () => {
    if (cameraBusy || modelsLoading) return;
    setCameraBusy(true);
    setCameraError(null);
    setTestSnapshot(null);
    setPreviewEmotion(null);
    setActiveSection('scanner');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('This browser does not allow camera access on this context.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (error) {
      const msg =
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Camera permission was declined. Allow camera access in your browser bar and try again.'
          : error instanceof DOMException && error.name === 'NotFoundError'
            ? 'No camera device was detected. You can still test enrolled portraits or preview emotion effects.'
            : error instanceof Error
              ? error.message
              : 'Could not open camera stream.';
      setCameraError(msg);
      stopCamera();
    } finally {
      setCameraBusy(false);
    }
  }, [cameraBusy, modelsLoading, stopCamera]);

  const handleToggleCamera = useCallback(() => {
    if (cameraActive) {
      stopCamera();
    } else {
      void startCamera();
    }
  }, [cameraActive, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const recordUnlock = useCallback(
    (
      personName: string,
      emotion: EmotionKey,
      confidence: number,
      distance: number | null,
      title: string,
      isPreview = false,
    ) => {
      const now = Date.now();
      const key = `${personName}:${emotion}:${isPreview ? 'p' : 'l'}`;
      if (lastLogRef.current.key === key && now - lastLogRef.current.at < 4500) {
        return;
      }
      lastLogRef.current = { key, at: now };

      const entry: UnlockLogEntry = {
        id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        personName,
        emotion,
        confidence,
        distance,
        title,
        isPreview,
      };
      setHistory((prev) => [entry, ...prev].slice(0, 6));
    },
    [],
  );

  // Real-time multi-face recognition + expression + smile streak loop
  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let inFlight = false;
    let timerId = 0;

    const tick = async () => {
      if (cancelled || inFlight) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) {
        timerId = window.setTimeout(tick, 140);
        return;
      }

      inFlight = true;
      try {
        const result = await analyzeMediaSource(
          video,
          enrolledRef.current,
          thresholdRef.current,
        );
        if (cancelled) return;

        setLiveResult(result);

        // Duo Mode chime & log when both enrolled people appear together
        if (result.isDuoMatch) {
          if (!duoAnnouncedRef.current) {
            duoAnnouncedRef.current = true;
            if (soundEnabledRef.current) playDuoChime();
            recordUnlock(
              'Duo Match',
              result.isDuoSmile ? 'happy' : result.dominantEmotion,
              result.emotionConfidence,
              result.distance,
              result.isDuoSmile ? 'Shared Smile Unlocked' : 'Duo Match Unlocked',
              false,
            );
          }
        } else {
          duoAnnouncedRef.current = false;
        }

        if (result.hasFace && result.authorized && result.matchedPerson) {
          // Track continuous smile hold timer
          const smilingNow =
            result.dominantEmotion === 'happy' || result.scores.happy >= 0.55;
          if (smilingNow) {
            if (smileStartedAtRef.current === null) {
              smileStartedAtRef.current = Date.now();
            }
            const elapsed = (Date.now() - smileStartedAtRef.current) / 1000;
            setCurrentSmileSec(elapsed);
            setProgress((prev) => {
              if (elapsed <= prev.bestSmileSeconds) return prev;
              const next: StoredProgress = {
                ...prev,
                bestSmileSeconds: Number(elapsed.toFixed(1)),
              };
              saveStoredProgress(next);
              return next;
            });
          } else {
            smileStartedAtRef.current = null;
            setCurrentSmileSec(0);
          }

          // Light 2-frame debounce keeps effects responsive while eliminating flicker
          const streak = emotionStreakRef.current;
          if (result.dominantEmotion === streak.emotion) {
            streak.count += 1;
          } else {
            streak.emotion = result.dominantEmotion;
            streak.count = 1;
          }

          if (streak.count >= 2 && streak.stable !== result.dominantEmotion) {
            streak.stable = result.dominantEmotion;
            setStableEmotion(result.dominantEmotion);
            markEmotionUnlocked(result.dominantEmotion);
            advancePasscode(result.dominantEmotion);

            const copy = resolveUnlockedCopy(
              result.dominantEmotion,
              result.matchedPerson,
              {
                isDuoMatch: result.isDuoMatch,
                isDuoSmile: result.isDuoSmile,
              },
            );
            if (soundEnabledRef.current && !result.isDuoMatch) {
              playEmotionChime(result.dominantEmotion);
            }
            recordUnlock(
              result.isDuoMatch ? 'Both Members' : result.matchedPerson.name,
              result.dominantEmotion,
              result.emotionConfidence,
              result.distance,
              copy.title,
              false,
            );
          } else if (streak.count === 1 && streak.stable === result.dominantEmotion) {
            setStableEmotion(result.dominantEmotion);
            advancePasscode(result.dominantEmotion);
          }
        } else {
          smileStartedAtRef.current = null;
          setCurrentSmileSec(0);
        }
      } catch {
        // Keep scanning loop alive across occasional frame decode glitches
      } finally {
        inFlight = false;
        if (!cancelled) {
          timerId = window.setTimeout(tick, 160);
        }
      }
    };

    timerId = window.setTimeout(tick, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [advancePasscode, cameraActive, markEmotionUnlocked, recordUnlock]);

  const handleTestPortrait = useCallback(
    async (entry: EnrolledFace) => {
      if (entry.status !== 'ready') return;
      setTestingId(entry.person.id);
      stopCamera();
      setPreviewEmotion(null);
      setActiveSection('scanner');

      try {
        const result = await analyzeImageUrl(
          entry.person.url,
          enrolledRef.current,
          thresholdRef.current,
        );
        setTestSnapshot({ url: entry.person.url, result });
        setStableEmotion(result.dominantEmotion);

        if (result.authorized && result.matchedPerson) {
          markEmotionUnlocked(result.dominantEmotion);
          if (soundEnabledRef.current) {
            playEmotionChime(result.dominantEmotion);
          }
          const copy = resolveUnlockedCopy(
            result.dominantEmotion,
            result.matchedPerson,
          );
          recordUnlock(
            result.matchedPerson.name,
            result.dominantEmotion,
            result.emotionConfidence,
            result.distance,
            copy.title,
            false,
          );
        }
      } finally {
        setTestingId(null);
      }
    },
    [markEmotionUnlocked, recordUnlock, stopCamera],
  );

  const handlePreviewEmotion = useCallback(
    (emotion: EmotionKey) => {
      setActiveSection('scanner');
      setPreviewEmotion(emotion);
      advancePasscode(emotion);
      if (soundEnabledRef.current) {
        playEmotionChime(emotion);
      }
      const profile = EMOTION_PROFILES[emotion];
      recordUnlock(
        'Effect Preview',
        emotion,
        0.96,
        null,
        profile.defaultTitle,
        true,
      );
    },
    [advancePasscode, recordUnlock],
  );

  // Resolve what drives the live canvas & unlock banner right now
  const activeScan = testSnapshot ? testSnapshot.result : liveResult;
  const isAuthorizedLive = Boolean(activeScan?.hasFace && activeScan.authorized);
  const displayedEmotion: EmotionKey = previewEmotion
    ? previewEmotion
    : isAuthorizedLive
      ? activeScan?.isDuoSmile
        ? 'happy'
        : testSnapshot
          ? activeScan!.dominantEmotion
          : stableEmotion
      : 'neutral';

  const effectActive = Boolean(previewEmotion || isAuthorizedLive);
  const effectIntensity = previewEmotion
    ? 0.88
    : isAuthorizedLive && activeScan
      ? Math.max(0.45, activeScan.emotionConfidence)
      : 0;

  const unlockCopy = useMemo(() => {
    if (previewEmotion) {
      return resolveUnlockedCopy(previewEmotion, null);
    }
    if (isAuthorizedLive && activeScan?.matchedPerson) {
      return resolveUnlockedCopy(displayedEmotion, activeScan.matchedPerson, {
        isDuoMatch: activeScan.isDuoMatch,
        isDuoSmile: activeScan.isDuoSmile,
      });
    }
    return null;
  }, [activeScan, displayedEmotion, isAuthorizedLive, previewEmotion]);

  const handleCaptureMoment = useCallback(() => {
    if (!unlockCopy) return;
    const personLabel = previewEmotion
      ? 'Effect Preview'
      : activeScan?.isDuoMatch
        ? 'Both Members'
        : activeScan?.matchedPerson?.name || 'Authorized Member';

    const dataUrl = captureMomentCard({
      video: videoRef.current,
      snapshotImg: snapshotImgRef.current,
      effectsCanvas: effectsCanvasRef.current,
      mirrored,
      cameraActive,
      emotion: displayedEmotion,
      title: unlockCopy.title,
      subtitle: unlockCopy.message,
      personLabel,
    });

    if (!dataUrl) return;
    if (soundEnabledRef.current) {
      playShutterClick();
    }
    setCaptureFlash(true);
    window.setTimeout(() => setCaptureFlash(false), 180);

    const newMoment: CapturedMoment = {
      id: `${Date.now()}`,
      dataUrl,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      personLabel,
      emotion: displayedEmotion,
      title: unlockCopy.title,
      isPreview: Boolean(previewEmotion),
    };
    setMoments((prev) => [newMoment, ...prev].slice(0, 6));
  }, [activeScan, cameraActive, displayedEmotion, mirrored, previewEmotion, unlockCopy]);

  const scores = activeScan?.hasFace
    ? activeScan.scores
    : previewEmotion
      ? { ...EMPTY_EMOTION_SCORES, [previewEmotion]: 0.94 }
      : EMPTY_EMOTION_SCORES;

  const unlockedCount = progress.unlockedEmotions.length;

  return (
    <div className="min-h-screen bg-[#090C11] text-[#F1F5F9]">
      <Header
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        cameraActive={cameraActive}
        cameraBusy={cameraBusy}
        modelsLoading={modelsLoading}
        onToggleCamera={handleToggleCamera}
      />

      {activeSection === 'scanner' && (
        <main className="mx-auto max-w-[1440px] px-6 py-6 lg:px-8 lg:py-8">
          {/* Compact headline strip */}
          <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <h1
                className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                Face access &amp; expression studio
              </h1>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Matches visitors against portraits in{' '}
                <code className="font-mono text-xs text-[#CBD5E1]">{folder}/</code>{' '}
                with multi-face Duo Mode, emotion chimes, passcode unlock, and snapshot cards.
              </p>
            </div>
            <p className="whitespace-nowrap font-mono text-xs text-[#64748B] tabular-nums">
              {modelsLoading
                ? modelStage
                : `${readyCount} portrait${readyCount === 1 ? '' : 's'} enrolled · ${unlockedCount}/7 emotions unlocked`}
            </p>
          </div>

          {modelError && (
            <div className="mb-6 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#FDA4AF]">
              {modelError}
            </div>
          )}

          {/* Asymmetric optical studio layout */}
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Primary Viewport Stage */}
            <div className="lg:col-span-8">
              <div
                className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-[#0D1219] transition-colors sm:aspect-[16/10] ${
                  displayedEmotion === 'angry' && effectActive
                    ? 'animate-anger-jitter'
                    : ''
                }`}
                style={{
                  borderColor: vaultUnlocked
                    ? '#F59E0B'
                    : effectActive
                      ? EMOTION_PROFILES[displayedEmotion].borderHex
                      : activeScan?.hasFace && !activeScan.authorized
                        ? 'rgba(244, 63, 94, 0.55)'
                        : '#1F2733',
                }}
              >
                {/* Live Camera Video */}
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                    cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  } ${mirrored ? '-scale-x-100' : ''}`}
                />

                {/* Reference Match Snapshot (when testing a project file directly) */}
                {!cameraActive && testSnapshot && (
                  <img
                    ref={snapshotImgRef}
                    src={testSnapshot.url}
                    alt="Enrolled portrait verification frame"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full bg-[#090C11] object-contain"
                  />
                )}

                {/* Idle / Standby Stage */}
                {!cameraActive && !testSnapshot && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                    <div
                      className="pointer-events-none absolute inset-8 border border-[#1F2733]/80"
                      aria-hidden="true"
                    >
                      <div className="animate-scan-sweep absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-[#38BDF8]/12 to-transparent" />
                    </div>

                    {!previewEmotion && (
                      <div className="relative z-10 flex max-w-md flex-col items-center">
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#2C3849] bg-[#151C26] text-[#38BDF8]">
                          <Camera className="h-5 w-5" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#F1F5F9]">
                          {modelsLoading
                            ? 'Preparing recognition engine'
                            : 'Camera standing by'}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                          {cameraError
                            ? cameraError
                            : modelsLoading
                              ? `${modelStage}. Enrolled project photos will load automatically.`
                              : 'Start your camera to verify one or both authorized people together, or preview an emotion effect below.'}
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                          <button
                            type="button"
                            disabled={modelsLoading || cameraBusy}
                            onClick={() => void startCamera()}
                            className="cursor-pointer whitespace-nowrap rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#06121E] transition-colors hover:bg-[#7DD3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {modelsLoading ? 'Loading...' : 'Start Camera'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePreviewEmotion('happy')}
                            className="cursor-pointer whitespace-nowrap rounded-lg border border-[#2C3849] bg-[#151C26] px-4 py-2.5 text-sm font-medium text-[#F1F5F9] transition-colors hover:border-[#F59E0B]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                          >
                            Preview Smile Effect
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Emotion Particles & Multi-Face Reticle Canvas */}
                <EmotionEffectsCanvas
                  activeEmotion={displayedEmotion}
                  intensity={effectIntensity}
                  effectActive={effectActive}
                  scanResult={activeScan}
                  mirrored={cameraActive && mirrored}
                  showLandmarks={showLandmarks}
                  cameraActive={cameraActive}
                  canvasRefExternal={effectsCanvasRef}
                />

                {/* Shutter flash overlay */}
                {captureFlash && (
                  <div
                    className="pointer-events-none absolute inset-0 bg-white/45 transition-opacity duration-150"
                    aria-hidden="true"
                  />
                )}

                {/* Top Overlay Controls Bar */}
                <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 bg-gradient-to-b from-[#090C11]/85 via-[#090C11]/40 to-transparent px-4 py-3">
                  <div className="min-w-0 truncate font-mono text-xs text-[#E2E8F0]">
                    {previewEmotion
                      ? `Preview · ${EMOTION_PROFILES[previewEmotion].effectName}`
                      : testSnapshot
                        ? 'Project file verification'
                        : activeScan?.isDuoMatch
                          ? activeScan.isDuoSmile
                            ? 'Duo smile matched'
                            : 'Both members matched'
                          : activeScan?.hasFace
                            ? activeScan.authorized
                              ? `Matched · ${activeScan.matchedPerson?.name}${activeScan.faces.length > 1 ? ` (+${activeScan.faces.length - 1})` : ''}`
                              : 'Unrecognized face'
                            : cameraActive
                              ? 'Looking for face'
                              : ''}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {unlockCopy && (
                      <button
                        type="button"
                        onClick={handleCaptureMoment}
                        title="Save snapshot card"
                        className="flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-white/20 bg-[#090C11]/80 px-2.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#38BDF8] hover:text-white"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Capture
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSoundEnabled((s) => !s)}
                      title={soundEnabled ? 'Mute sound chimes' : 'Enable sound chimes'}
                      aria-label={soundEnabled ? 'Mute sound chimes' : 'Enable sound chimes'}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#090C11]/70 text-[#E2E8F0] transition-colors hover:border-[#38BDF8] hover:text-white"
                    >
                      {soundEnabled ? (
                        <Volume2 className="h-3.5 w-3.5" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" />
                      )}
                    </button>

                    {cameraActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => setMirrored((m) => !m)}
                          title={mirrored ? 'Disable mirror' : 'Mirror camera'}
                          aria-label="Toggle mirror view"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#090C11]/70 text-[#E2E8F0] transition-colors hover:border-[#38BDF8] hover:text-white"
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLandmarks((v) => !v)}
                          title={showLandmarks ? 'Hide landmarks' : 'Show landmarks'}
                          aria-label="Toggle facial landmarks"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#090C11]/70 text-[#E2E8F0] transition-colors hover:border-[#38BDF8] hover:text-white"
                        >
                          {showLandmarks ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </>
                    )}

                    {(testSnapshot || previewEmotion) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewEmotion(null);
                          setTestSnapshot(null);
                        }}
                        className="flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-white/15 bg-[#090C11]/80 px-2.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:border-white/40 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Unlocked Emotion Message Banner */}
                {unlockCopy && (
                  <div
                    key={`${unlockCopy.title}-${previewEmotion ? 'p' : 'l'}`}
                    className="animate-message-rise absolute inset-x-4 bottom-4 rounded-xl border bg-[#090C11]/88 px-5 py-4 backdrop-blur-md"
                    style={{
                      borderColor: unlockCopy.accentHex,
                    }}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-[#CBD5E1]">
                          <span style={{ color: unlockCopy.accentHex }}>
                            {unlockCopy.label}
                          </span>
                          {' · '}
                          {unlockCopy.effectName}
                          {' · '}
                          {previewEmotion
                            ? 'Effect preview'
                            : activeScan?.isDuoMatch
                              ? 'Both authorized members'
                              : activeScan?.matchedPerson?.name}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold text-white">
                          {unlockCopy.title}
                        </h3>
                        <p className="mt-0.5 text-sm leading-relaxed text-[#CBD5E1]">
                          {unlockCopy.message}
                        </p>
                      </div>
                      <div className="shrink-0 sm:text-right">
                        <p
                          className="text-xs font-semibold"
                          style={{ color: unlockCopy.accentHex }}
                        >
                          {unlockCopy.perk}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Restricted Gate Banner */}
                {!previewEmotion && activeScan?.hasFace && !activeScan.authorized && (
                  <div className="animate-message-rise absolute inset-x-4 bottom-4 rounded-xl border border-[#F43F5E]/50 bg-[#090C11]/90 px-5 py-4 backdrop-blur-md">
                    <div className="flex items-start gap-3">
                      <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#F43F5E]" />
                      <div>
                        <h3 className="text-base font-semibold text-white">
                          Access restricted
                        </h3>
                        <p className="mt-0.5 text-sm text-[#CBD5E1]">
                          This face did not match any authorized portrait in{' '}
                          <code className="font-mono text-xs">{folder}/</code>.
                          {activeScan.distance !== null && (
                            <>
                              {' '}
                              Closest distance:{' '}
                              <span className="font-mono text-xs text-white tabular-nums">
                                {activeScan.distance.toFixed(3)}
                              </span>{' '}
                              (threshold{' '}
                              <span className="font-mono text-xs text-white tabular-nums">
                                {threshold.toFixed(2)}
                              </span>
                              ).
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Emotion Preview Strip below viewport */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-medium text-[#64748B]">
                  Preview effect:
                </span>
                {EMOTION_ORDER.map((key) => {
                  const profile = EMOTION_PROFILES[key];
                  const active = previewEmotion === key;
                  const unlocked = progress.unlockedEmotions.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        active ? setPreviewEmotion(null) : handlePreviewEmotion(key)
                      }
                      className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                      style={{
                        borderColor: active ? profile.accentHex : '#1F2733',
                        backgroundColor: active ? profile.softBg : '#10151D',
                        color: active ? profile.secondaryHex : '#CBD5E1',
                      }}
                    >
                      {unlocked && (
                        <Check
                          className="h-3 w-3 shrink-0"
                          style={{ color: profile.accentHex }}
                        />
                      )}
                      {profile.label}
                    </button>
                  );
                })}
              </div>

              {/* Captured Moments Strip */}
              <MomentsStrip
                moments={moments}
                onDelete={(id) =>
                  setMoments((prev) => prev.filter((item) => item.id !== id))
                }
                onClearAll={() => setMoments([])}
              />
            </div>

            {/* Right Precision Inspector Column */}
            <aside className="flex flex-col gap-5 lg:col-span-4">
              {/* Access Readout */}
              <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F1F5F9]">
                    Identity Gate
                  </h2>
                  <button
                    type="button"
                    disabled={rosterLoading}
                    onClick={() => void loadRosterFromDisk(false)}
                    className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${rosterLoading ? 'animate-spin' : ''}`}
                    />
                    Reload Files
                  </button>
                </div>

                {activeScan?.isDuoMatch ? (
                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-[#F59E0B]">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      Duo Mode Active
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                      Both authorized members detected together in the same frame.
                      {activeScan.isDuoSmile
                        ? ' Shared smile confirmed!'
                        : ' Smile together to unlock the shared effect.'}
                    </p>
                  </div>
                ) : isAuthorizedLive && activeScan?.matchedPerson ? (
                  <div className="mt-4 flex items-center gap-3.5">
                    <img
                      src={activeScan.matchedPerson.url}
                      alt={activeScan.matchedPerson.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-lg object-cover object-[50%_32%]"
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-[#F1F5F9]">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                        <span className="truncate">{activeScan.matchedPerson.name}</span>
                      </p>
                      <p className="truncate text-xs text-[#94A3B8]">
                        {activeScan.matchedPerson.role} ·{' '}
                        {activeScan.matchedPerson.clearance}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                    {activeScan?.hasFace && !activeScan.authorized
                      ? 'Unrecognized person in frame. Member features remain locked.'
                      : `Supports single or duo recognition against ${readyCount} project portrait${readyCount === 1 ? '' : 's'}.`}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#1F2733] pt-4">
                  <div>
                    <p className="text-[11px] text-[#64748B]">Match distance</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-[#F1F5F9] tabular-nums">
                      {activeScan?.distance != null
                        ? activeScan.distance.toFixed(3)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748B]">Best smile hold</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-[#F59E0B] tabular-nums">
                      {currentSmileSec > 0.2
                        ? `${currentSmileSec.toFixed(1)}s`
                        : progress.bestSmileSeconds > 0
                          ? `${progress.bestSmileSeconds.toFixed(1)}s`
                          : '—'}
                    </p>
                  </div>
                </div>

                {/* Sensitivity slider */}
                <div className="mt-4 border-t border-[#1F2733] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="threshold-slider" className="text-[#94A3B8]">
                      Match threshold
                    </label>
                    <span className="font-mono text-[#F1F5F9] tabular-nums">
                      {threshold.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="threshold-slider"
                    type="range"
                    min={0.35}
                    max={0.68}
                    step={0.01}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#1F2733] accent-[#38BDF8]"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[#64748B]">
                    <span>Stricter</span>
                    <span>More forgiving</span>
                  </div>
                </div>
              </div>

              {/* Expression Passcode Challenge */}
              <div
                className="rounded-xl border bg-[#10151D] p-5 transition-colors"
                style={{
                  borderColor: vaultUnlocked ? 'rgba(245, 158, 11, 0.55)' : '#1F2733',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#F1F5F9]">
                    Secret Passcode
                  </h2>
                  <button
                    type="button"
                    onClick={resetPasscode}
                    className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                {vaultUnlocked ? (
                  <div className="mt-3 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A]">
                      <KeyRound className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Private Note Unlocked
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#F1F5F9]">
                      Sequence complete! Only authorized visitors who perform Calm, Smile, and Surprised in order reveal this message. Edit it anytime inside your app.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                      Show these 3 expressions in order while verified to unlock a hidden note.
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {PASSCODE_SEQUENCE.map((stepEmotion, idx) => {
                        const done = idx < passcodeIndex;
                        const active = idx === passcodeIndex;
                        const profile = EMOTION_PROFILES[stepEmotion];
                        return (
                          <div
                            key={stepEmotion}
                            className="rounded-lg border px-2.5 py-2 text-center transition-colors"
                            style={{
                              borderColor: done
                                ? profile.accentHex
                                : active
                                  ? '#38BDF8'
                                  : '#1F2733',
                              backgroundColor: done
                                ? profile.softBg
                                : active
                                  ? 'rgba(56, 189, 248, 0.08)'
                                  : '#0D1219',
                            }}
                          >
                            <p className="font-mono text-[10px] text-[#64748B]">
                              0{idx + 1}
                            </p>
                            <p
                              className="mt-0.5 text-xs font-semibold"
                              style={{
                                color: done
                                  ? profile.secondaryHex
                                  : active
                                    ? '#F1F5F9'
                                    : '#94A3B8',
                              }}
                            >
                              {profile.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Expression Meter */}
              <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-[#F1F5F9]">
                    Live Expressions
                  </h2>
                  <span
                    className="font-mono text-xs tabular-nums"
                    style={{
                      color: effectActive
                        ? EMOTION_PROFILES[displayedEmotion].accentHex
                        : '#64748B',
                    }}
                  >
                    {effectActive
                      ? `${EMOTION_PROFILES[displayedEmotion].label} · ${Math.round(effectIntensity * 100)}%`
                      : `${unlockedCount}/7 unlocked`}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {EMOTION_ORDER.map((key) => {
                    const profile = EMOTION_PROFILES[key];
                    const value = Math.max(0, Math.min(1, scores[key] ?? 0));
                    const isLeading = effectActive && displayedEmotion === key;
                    return (
                      <div key={key}>
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={
                              isLeading
                                ? 'font-semibold text-[#F1F5F9]'
                                : 'text-[#94A3B8]'
                            }
                          >
                            {profile.label}
                          </span>
                          <span className="font-mono text-[#CBD5E1] tabular-nums">
                            {(value * 100).toFixed(0)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#1A222E]">
                          <div
                            className="h-full transition-transform duration-150 ease-out"
                            style={{
                              width: '100%',
                              transformOrigin: 'left center',
                              transform: `scaleX(${value})`,
                              backgroundColor: isLeading
                                ? profile.accentHex
                                : '#475569',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Unlocks */}
              <div className="rounded-xl border border-[#1F2733] bg-[#10151D] p-5">
                <h2 className="text-sm font-semibold text-[#F1F5F9]">
                  Recent Unlocks
                </h2>
                {history.length === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
                    Smile or switch expressions while recognized to log unlocked moments here.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#1F2733]">
                    {history.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[#F1F5F9]">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-[#94A3B8]">
                            {item.personName} · {EMOTION_PROFILES[item.emotion].label}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#64748B] tabular-nums">
                          {item.timestamp}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </main>
      )}

      {activeSection === 'authorized' && (
        <RosterPanel
          enrolled={enrolled}
          folder={folder}
          rosterPath={rosterPath}
          rosterError={rosterError}
          lastScannedAt={lastScannedAt}
          loading={rosterLoading}
          testingId={testingId}
          onReload={() => void loadRosterFromDisk(false)}
          onTestPortrait={(entry) => void handleTestPortrait(entry)}
          onOpenSetup={() => setActiveSection('setup')}
        />
      )}

      {activeSection === 'expressions' && (
        <ExpressionsGuide
          previewEmotion={previewEmotion}
          onPreviewEmotion={handlePreviewEmotion}
        />
      )}

      {activeSection === 'setup' && (
        <SetupGuide folder={folder} rosterPath={rosterPath} />
      )}
    </div>
  );
}
