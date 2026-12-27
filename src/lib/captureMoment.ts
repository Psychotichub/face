import { EMOTION_PROFILES } from '../data/emotions';
import type { EmotionKey } from '../types';

export interface CaptureMomentInput {
  video: HTMLVideoElement | null;
  snapshotImg: HTMLImageElement | null;
  effectsCanvas: HTMLCanvasElement | null;
  mirrored: boolean;
  cameraActive: boolean;
  emotion: EmotionKey;
  title: string;
  subtitle: string;
  personLabel: string;
}

export function captureMomentCard(input: CaptureMomentInput): string | null {
  const width = 1280;
  const stageHeight = 760;
  const footerHeight = 112;
  const totalHeight = stageHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep optical frame base
  ctx.fillStyle = '#090C11';
  ctx.fillRect(0, 0, width, totalHeight);

  // Draw live camera or verification image
  if (input.cameraActive && input.video && input.video.videoWidth > 0) {
    const vw = input.video.videoWidth;
    const vh = input.video.videoHeight;
    const scale = Math.max(width / vw, stageHeight / vh);
    const rw = vw * scale;
    const rh = vh * scale;
    const ox = (width - rw) / 2;
    const oy = (stageHeight - rh) / 2;

    ctx.save();
    if (input.mirrored) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(input.video, ox, oy, rw, rh);
    ctx.restore();
  } else if (input.snapshotImg && input.snapshotImg.naturalWidth > 0) {
    const iw = input.snapshotImg.naturalWidth;
    const ih = input.snapshotImg.naturalHeight;
    const scale = Math.min(width / iw, stageHeight / ih);
    const rw = iw * scale;
    const rh = ih * scale;
    const ox = (width - rw) / 2;
    const oy = (stageHeight - rh) / 2;
    ctx.drawImage(input.snapshotImg, ox, oy, rw, rh);
  } else {
    // Atmospheric background for pure effect previews
    const profile = EMOTION_PROFILES[input.emotion];
    const bg = ctx.createRadialGradient(
      width * 0.5,
      stageHeight * 0.45,
      60,
      width * 0.5,
      stageHeight * 0.5,
      width * 0.6,
    );
    bg.addColorStop(0, '#131A26');
    bg.addColorStop(1, '#090C11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, stageHeight);

    ctx.strokeStyle = profile.borderHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, width - 48, stageHeight - 48);
  }

  // Layer the live emotion particle + reticle canvas right on top
  if (input.effectsCanvas && input.effectsCanvas.width > 0 && input.effectsCanvas.height > 0) {
    ctx.drawImage(input.effectsCanvas, 0, 0, width, stageHeight);
  }

  // Editorial dark bottom stamp
  const profile = EMOTION_PROFILES[input.emotion];
  ctx.fillStyle = '#0D1219';
  ctx.fillRect(0, stageHeight, width, footerHeight);
  ctx.fillStyle = profile.accentHex;
  ctx.fillRect(0, stageHeight, width, 3);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.title, 40, stageHeight + 48);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
  const truncatedSub =
    input.subtitle.length > 96 ? `${input.subtitle.slice(0, 93)}...` : input.subtitle;
  ctx.fillText(truncatedSub, 40, stageHeight + 80);

  const meta = `${input.personLabel} · ${profile.label} · ${new Date().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  const metaW = ctx.measureText(meta).width;
  ctx.fillStyle = profile.secondaryHex;
  ctx.fillText(meta, width - metaW - 40, stageHeight + 48);

  ctx.font = '500 13px "IBM Plex Mono", monospace';
  const brand = 'PERSONA GATE';
  const brandW = ctx.measureText(brand).width;
  ctx.fillStyle = '#64748B';
  ctx.fillText(brand, width - brandW - 40, stageHeight + 80);

  return canvas.toDataURL('image/png');
}
