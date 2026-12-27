import { useEffect, useRef, type MutableRefObject } from 'react';
import { EMOTION_PROFILES } from '../data/emotions';
import type { EmotionKey, LiveScanResult } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  alpha: number;
}

interface EmotionEffectsCanvasProps {
  activeEmotion: EmotionKey;
  intensity: number;
  effectActive: boolean;
  scanResult: LiveScanResult | null;
  mirrored: boolean;
  showLandmarks: boolean;
  cameraActive: boolean;
  canvasRefExternal?: MutableRefObject<HTMLCanvasElement | null>;
}

export function EmotionEffectsCanvas({
  activeEmotion,
  intensity,
  effectActive,
  scanResult,
  mirrored,
  showLandmarks,
  cameraActive,
  canvasRefExternal,
}: EmotionEffectsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    activeEmotion,
    intensity,
    effectActive,
    scanResult,
    mirrored,
    showLandmarks,
    cameraActive,
  });
  propsRef.current = {
    activeEmotion,
    intensity,
    effectActive,
    scanResult,
    mirrored,
    showLandmarks,
    cameraActive,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastEmotion: EmotionKey = propsRef.current.activeEmotion;
    let burstTime = 0;
    const particles: Particle[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnParticle = (
      emotion: EmotionKey,
      w: number,
      h: number,
      cx: number,
      cy: number,
    ): Particle => {
      if (emotion === 'happy') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.45 + Math.random() * 1.4;
        return {
          x: cx + (Math.random() - 0.5) * w * 0.42,
          y: h * (0.45 + Math.random() * 0.55),
          vx: Math.cos(angle) * speed * 0.35,
          vy: -(1.2 + Math.random() * 2.1),
          size: 2 + Math.random() * 4.5,
          life: 0,
          maxLife: 70 + Math.random() * 65,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.08,
          alpha: 0.55 + Math.random() * 0.45,
        };
      }
      if (emotion === 'sad') {
        return {
          x: Math.random() * w,
          y: -12 - Math.random() * 40,
          vx: -0.35,
          vy: 3.8 + Math.random() * 3.2,
          size: 10 + Math.random() * 18,
          life: 0,
          maxLife: 110 + Math.random() * 50,
          rotation: 0,
          vRot: 0,
          alpha: 0.25 + Math.random() * 0.35,
        };
      }
      if (emotion === 'angry') {
        return {
          x: Math.random() * w,
          y: h + 8,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(2.6 + Math.random() * 3.4),
          size: 1.5 + Math.random() * 3.5,
          life: 0,
          maxLife: 50 + Math.random() * 45,
          rotation: Math.random() * Math.PI,
          vRot: 0.08,
          alpha: 0.55 + Math.random() * 0.45,
        };
      }
      if (emotion === 'surprised') {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.4 + Math.random() * 3.8;
        return {
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 3,
          life: 0,
          maxLife: 45 + Math.random() * 30,
          rotation: angle,
          vRot: 0,
          alpha: 0.7 + Math.random() * 0.3,
        };
      }
      if (emotion === 'disgusted') {
        return {
          x: -24,
          y: Math.random() * h,
          vx: 3.5 + Math.random() * 3.2,
          vy: (Math.random() - 0.5) * 1.1,
          size: 5 + Math.random() * 9,
          life: 0,
          maxLife: 80 + Math.random() * 40,
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.1,
          alpha: 0.32 + Math.random() * 0.35,
        };
      }
      if (emotion === 'fearful') {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.min(w, h) * (0.28 + Math.random() * 0.14);
        return {
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius,
          vx: Math.cos(angle) * 0.3,
          vy: Math.sin(angle) * 0.3,
          size: 2 + Math.random() * 2.5,
          life: 0,
          maxLife: 75 + Math.random() * 55,
          rotation: angle,
          vRot: 0,
          alpha: 0.4 + Math.random() * 0.4,
        };
      }
      // neutral
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -0.25 - Math.random() * 0.2,
        size: 1.5 + Math.random() * 1.8,
        life: 0,
        maxLife: 110 + Math.random() * 80,
        rotation: 0,
        vRot: 0,
        alpha: 0.18 + Math.random() * 0.22,
      };
    };

    const drawFaceOverlay = (
      result: LiveScanResult,
      w: number,
      h: number,
      mirror: boolean,
      landmarksVisible: boolean,
      isLiveCamera: boolean,
    ) => {
      if (!result.hasFace || !result.frameWidth || !result.frameHeight) {
        return;
      }

      const facesToDraw =
        result.faces && result.faces.length > 0
          ? result.faces
          : result.box
            ? [
                {
                  box: result.box,
                  landmarks: result.landmarks,
                  matchedPerson: result.matchedPerson,
                  bestCandidateName: result.bestCandidateName,
                  distance: result.distance,
                  authorized: result.authorized,
                  dominantEmotion: result.dominantEmotion,
                  emotionConfidence: result.emotionConfidence,
                  scores: result.scores,
                },
              ]
            : [];

      // Live camera uses object-cover; test snapshot uses object-contain
      const scale = isLiveCamera
        ? Math.max(w / result.frameWidth, h / result.frameHeight)
        : Math.min(w / result.frameWidth, h / result.frameHeight);
      const renderedW = result.frameWidth * scale;
      const renderedH = result.frameHeight * scale;
      const offsetX = (w - renderedW) / 2;
      const offsetY = (h - renderedH) / 2;

      const mapX = (px: number) => {
        const sx = offsetX + px * scale;
        return mirror ? w - sx : sx;
      };
      const mapY = (py: number) => offsetY + py * scale;

      // Subtle synergy bridge line when Duo Mode matches 2+ authorized people together
      const authorizedBoxes = facesToDraw.filter((f) => f.authorized);
      if (authorizedBoxes.length >= 2) {
        const f1 = authorizedBoxes[0];
        const f2 = authorizedBoxes[1];
        const c1x = mapX(f1.box.x + f1.box.width / 2);
        const c1y = mapY(f1.box.y + f1.box.height / 2);
        const c2x = mapX(f2.box.x + f2.box.width / 2);
        const c2y = mapY(f2.box.y + f2.box.height / 2);

        ctx.save();
        const lineGrad = ctx.createLinearGradient(c1x, c1y, c2x, c2y);
        lineGrad.addColorStop(0, result.isDuoSmile ? '#F59E0B' : '#38BDF8');
        lineGrad.addColorStop(1, result.isDuoSmile ? '#FDE68A' : '#818CF8');
        ctx.strokeStyle = lineGrad;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(c1x, c1y);
        ctx.lineTo(c2x, c2y);
        ctx.stroke();
        ctx.restore();
      }

      for (const face of facesToDraw) {
        const rawX1 = mapX(face.box.x);
        const rawX2 = mapX(face.box.x + face.box.width);
        const x = Math.min(rawX1, rawX2);
        const y = mapY(face.box.y);
        const bw = Math.abs(rawX2 - rawX1);
        const bh = face.box.height * scale;

        const strokeColor = face.authorized
          ? EMOTION_PROFILES[face.dominantEmotion].accentHex
          : '#F43F5E';

        const corner = Math.max(14, Math.min(28, bw * 0.18));
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.lineCap = 'square';

        ctx.globalAlpha = 0.25;
        ctx.strokeRect(x, y, bw, bh);
        ctx.globalAlpha = 0.95;

        ctx.beginPath();
        ctx.moveTo(x, y + corner);
        ctx.lineTo(x, y);
        ctx.lineTo(x + corner, y);
        ctx.moveTo(x + bw - corner, y);
        ctx.lineTo(x + bw, y);
        ctx.lineTo(x + bw, y + corner);
        ctx.moveTo(x, y + bh - corner);
        ctx.lineTo(x, y + bh);
        ctx.lineTo(x + corner, y + bh);
        ctx.moveTo(x + bw - corner, y + bh);
        ctx.lineTo(x + bw, y + bh);
        ctx.lineTo(x + bw, y + bh - corner);
        ctx.stroke();

        const labelText = face.authorized
          ? `${face.matchedPerson?.name ?? 'Authorized'} · ${EMOTION_PROFILES[face.dominantEmotion].label}`
          : face.distance !== null
            ? `Restricted · dist ${face.distance.toFixed(2)}`
            : 'Scanning face';

        ctx.font = '500 12px "IBM Plex Mono", monospace';
        const padX = 8;
        const textW = ctx.measureText(labelText).width;
        const tagX = Math.max(8, Math.min(w - textW - padX * 2 - 8, x));
        const tagY = Math.max(8, y - 28);

        ctx.fillStyle = 'rgba(9, 12, 17, 0.82)';
        ctx.fillRect(tagX, tagY, textW + padX * 2, 22);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(tagX, tagY, textW + padX * 2, 22);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(labelText, tagX + padX, tagY + 15);

        if (landmarksVisible && face.landmarks.length === 68) {
          const pts = face.landmarks.map((p) => ({ x: mapX(p.x), y: mapY(p.y) }));
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.45;

          const chains = [
            [0, 16, false],
            [17, 21, false],
            [22, 26, false],
            [27, 30, false],
            [31, 35, false],
            [36, 41, true],
            [42, 47, true],
            [48, 59, true],
            [60, 67, true],
          ] as const;

          for (const [start, end, close] of chains) {
            ctx.beginPath();
            ctx.moveTo(pts[start].x, pts[start].y);
            for (let i = start + 1; i <= end; i++) {
              ctx.lineTo(pts[i].x, pts[i].y);
            }
            if (close) ctx.closePath();
            ctx.stroke();
          }

          ctx.globalAlpha = 0.72;
          ctx.fillStyle = '#F8FAFC';
          for (let i = 0; i < pts.length; i += 2) {
            ctx.fillRect(pts[i].x - 1, pts[i].y - 1, 2, 2);
          }
        }

        ctx.restore();
      }
    };

    let t = 0;
    const render = () => {
      resize();
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      const {
        activeEmotion: emotion,
        intensity: amp,
        effectActive: active,
        scanResult: result,
        mirrored: mirror,
        showLandmarks: landmarksVisible,
        cameraActive: isLiveCamera,
      } = propsRef.current;

      ctx.clearRect(0, 0, w, h);

      if (emotion !== lastEmotion) {
        lastEmotion = emotion;
        burstTime = t;
        particles.length = 0;
      }

      const profile = EMOTION_PROFILES[emotion];
      const cx = w * 0.5;
      const cy = h * 0.48;

      if (active) {
        // Subtle calibrated atmospheric wash tailored to each emotion
        const radial = ctx.createRadialGradient(
          cx,
          cy,
          Math.min(w, h) * 0.08,
          cx,
          cy,
          Math.max(w, h) * 0.68,
        );
        const edgeOpacity = Math.min(0.42, 0.14 + amp * 0.24);
        radial.addColorStop(0, 'rgba(0,0,0,0)');
        radial.addColorStop(0.7, 'rgba(0,0,0,0)');
        radial.addColorStop(
          1,
          profile.glowRgba.replace(/0\.\d+\)$/, `${edgeOpacity.toFixed(2)})`),
        );
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, w, h);

        // Distinct geometric effect layer per emotion
        if (!prefersReducedMotion) {
          if (emotion === 'happy') {
            // Rotating golden sunburst rays behind the edge
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * 0.004);
            const rayCount = 14;
            for (let i = 0; i < rayCount; i++) {
              const a = (i / rayCount) * Math.PI * 2;
              const inner = Math.min(w, h) * 0.28;
              const outer = Math.max(w, h) * 0.72;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a - 0.06) * inner, Math.sin(a - 0.06) * inner);
              ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
              ctx.lineTo(Math.cos(a + 0.06) * inner, Math.sin(a + 0.06) * inner);
              ctx.closePath();
              ctx.fillStyle = `rgba(245, 158, 11, ${(0.045 + amp * 0.055).toFixed(3)})`;
              ctx.fill();
            }
            ctx.restore();
          } else if (emotion === 'surprised') {
            // Expanding concentric optical shockwave rings
            for (let i = 0; i < 3; i++) {
              const phase = ((t * 0.015 + i * 0.33) % 1);
              const radius = Math.min(w, h) * (0.1 + phase * 0.62);
              ctx.beginPath();
              ctx.arc(cx, cy, radius, 0, Math.PI * 2);
              ctx.strokeStyle = profile.accentHex;
              ctx.globalAlpha = (1 - phase) * 0.55;
              ctx.lineWidth = 2;
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
          } else if (emotion === 'neutral') {
            // Architectural horizon scan sweep
            const sweepY = ((t * 1.4) % (h + 80)) - 40;
            const grad = ctx.createLinearGradient(0, sweepY - 36, 0, sweepY + 36);
            grad.addColorStop(0, 'rgba(148, 163, 184, 0)');
            grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.16)');
            grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, sweepY - 36, w, 72);
          } else if (emotion === 'fearful') {
            // Protective segmented compass ring
            ctx.save();
            ctx.translate(cx, cy);
            const r = Math.min(w, h) * (0.34 + Math.sin(t * 0.04) * 0.015);
            ctx.strokeStyle = profile.accentHex;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.45;
            for (let i = 0; i < 4; i++) {
              const start = t * 0.006 + i * (Math.PI / 2);
              ctx.beginPath();
              ctx.arc(0, 0, r, start, start + Math.PI / 3.2);
              ctx.stroke();
            }
            ctx.restore();
          } else if (emotion === 'angry') {
            // Focused corner vignette pulse
            const pulse = 0.08 + Math.abs(Math.sin(t * 0.08)) * 0.12;
            ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(3)})`;
            ctx.lineWidth = 18;
            ctx.strokeRect(0, 0, w, h);
          } else if (emotion === 'disgusted') {
            // Crisp diagonal shutter lines
            ctx.save();
            ctx.strokeStyle = 'rgba(163, 230, 53, 0.18)';
            ctx.lineWidth = 1;
            const spacing = 48;
            const drift = (t * 0.8) % spacing;
            for (let x = -h + drift; x < w + h; x += spacing) {
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x - h * 0.45, h);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Particle system
          const targetCount =
            emotion === 'happy'
              ? 46
              : emotion === 'sad'
                ? 54
                : emotion === 'angry'
                  ? 38
                  : emotion === 'surprised'
                    ? 32
                    : emotion === 'disgusted'
                      ? 24
                      : emotion === 'fearful'
                        ? 26
                        : 14;

          while (particles.length < targetCount) {
            particles.push(spawnParticle(emotion, w, h, cx, cy));
          }

          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.vRot;
            p.life += 1;

            const ratio = p.life / p.maxLife;
            const fade = ratio < 0.15 ? ratio / 0.15 : 1 - (ratio - 0.15) / 0.85;
            const alpha = Math.max(0, p.alpha * fade * (0.65 + amp * 0.35));

            ctx.save();
            ctx.globalAlpha = alpha;
            if (emotion === 'happy') {
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rotation);
              ctx.fillStyle = p.size > 4.2 ? '#FDE68A' : '#F59E0B';
              // Clean 4-point diamond spark
              ctx.beginPath();
              ctx.moveTo(0, -p.size);
              ctx.lineTo(p.size * 0.42, 0);
              ctx.lineTo(0, p.size);
              ctx.lineTo(-p.size * 0.42, 0);
              ctx.closePath();
              ctx.fill();
            } else if (emotion === 'sad') {
              ctx.strokeStyle = profile.secondaryHex;
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - 1.5, p.y + p.size);
              ctx.stroke();
            } else if (emotion === 'angry') {
              ctx.fillStyle = p.size > 3 ? '#FDA4AF' : '#F43F5E';
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
              ctx.fill();
            } else if (emotion === 'surprised') {
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rotation);
              ctx.strokeStyle = profile.secondaryHex;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(-p.size * 2.5, 0);
              ctx.lineTo(p.size * 2.5, 0);
              ctx.stroke();
            } else if (emotion === 'disgusted') {
              ctx.translate(p.x, p.y);
              ctx.rotate(p.rotation);
              ctx.strokeStyle = profile.accentHex;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(0, -p.size);
              ctx.lineTo(p.size * 0.86, p.size * 0.6);
              ctx.lineTo(-p.size * 0.86, p.size * 0.6);
              ctx.closePath();
              ctx.stroke();
            } else {
              ctx.fillStyle = profile.secondaryHex;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            if (
              p.life >= p.maxLife ||
              p.y < -30 ||
              p.y > h + 40 ||
              p.x < -40 ||
              p.x > w + 40
            ) {
              particles[i] = spawnParticle(emotion, w, h, cx, cy);
            }
          }

          // Subtle flash ring right when emotion switches
          if (t - burstTime < 22 && emotion !== 'neutral') {
            const k = (t - burstTime) / 22;
            ctx.save();
            ctx.strokeStyle = profile.accentHex;
            ctx.globalAlpha = (1 - k) * 0.45;
            ctx.lineWidth = 3;
            ctx.strokeRect(4, 4, w - 8, h - 8);
            ctx.restore();
          }
        }
      } else {
        particles.length = 0;
      }

      if (result) {
        drawFaceOverlay(result, w, h, mirror, landmarksVisible, isLiveCamera);
      }

      t += 1;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={(el) => {
        canvasRef.current = el;
        if (canvasRefExternal) {
          canvasRefExternal.current = el;
        }
      }}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
