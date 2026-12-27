import { Play } from 'lucide-react';
import { EMOTION_ORDER, EMOTION_PROFILES } from '../data/emotions';
import type { EmotionKey } from '../types';

interface ExpressionsGuideProps {
  previewEmotion: EmotionKey | null;
  onPreviewEmotion: (emotion: EmotionKey) => void;
}

export function ExpressionsGuide({
  previewEmotion,
  onPreviewEmotion,
}: ExpressionsGuideProps) {
  return (
    <section className="mx-auto max-w-[1440px] px-6 py-8 lg:px-8">
      <div className="border-b border-[#1F2733] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          Emotion Effects &amp; Messages
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
          Once a recognized person steps in front of the camera, each detected facial expression triggers its own canvas effect, unlocked feature banner, and message. Click any row below to preview it live on the scanner stage.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {EMOTION_ORDER.map((key) => {
          const profile = EMOTION_PROFILES[key];
          const isPreviewing = previewEmotion === key;
          return (
            <article
              key={key}
              className="flex flex-col justify-between rounded-xl border bg-[#10151D] p-5 transition-colors"
              style={{
                borderColor: isPreviewing ? profile.accentHex : '#1F2733',
              }}
            >
              <div>
                <div className="flex items-baseline justify-between gap-4">
                  <h2
                    className="text-lg font-semibold"
                    style={{ color: profile.accentHex }}
                  >
                    {profile.label}
                  </h2>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {profile.effectName}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Trigger: {profile.triggerHint}
                </p>

                <div className="mt-4 border-t border-[#1F2733] pt-4">
                  <p className="text-sm font-medium text-[#F1F5F9]">
                    {profile.defaultTitle}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">
                    {profile.defaultMessage}
                  </p>
                </div>

                <p className="mt-4 text-xs text-[#64748B]">
                  {profile.effectDescription}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#1F2733] pt-3">
                <span className="text-xs font-medium text-[#CBD5E1]">
                  {profile.defaultPerk}
                </span>
                <button
                  type="button"
                  onClick={() => onPreviewEmotion(key)}
                  className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2C3849] bg-[#151C26] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <Play className="h-3 w-3" />
                  Preview Effect
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
