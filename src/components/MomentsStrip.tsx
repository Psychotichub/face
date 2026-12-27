import { Download, Trash2 } from 'lucide-react';
import { EMOTION_PROFILES } from '../data/emotions';
import type { CapturedMoment } from '../types';

interface MomentsStripProps {
  moments: CapturedMoment[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function MomentsStrip({
  moments,
  onDelete,
  onClearAll,
}: MomentsStripProps) {
  if (moments.length === 0) return null;

  return (
    <section className="mt-6 rounded-xl border border-[#1F2733] bg-[#10151D] p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">
            Captured Moments
          </h2>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            {moments.length} saved this session
          </span>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="cursor-pointer whitespace-nowrap text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F43F5E]"
        >
          Clear All
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {moments.map((moment) => {
          const profile = EMOTION_PROFILES[moment.emotion];
          return (
            <article
              key={moment.id}
              className="group overflow-hidden rounded-lg border border-[#1F2733] bg-[#0D1219]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#090C11]">
                <img
                  src={moment.dataUrl}
                  alt={`${moment.title} snapshot`}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F1F5F9]">
                    {moment.title}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[#94A3B8]">
                    <span style={{ color: profile.accentHex }}>
                      {profile.label}
                    </span>
                    {' · '}
                    {moment.timestamp}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <a
                    href={moment.dataUrl}
                    download={`persona-gate-${moment.emotion}-${moment.id}.png`}
                    title="Download PNG"
                    aria-label={`Download ${moment.title}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#2C3849] bg-[#151C26] text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onDelete(moment.id)}
                    title="Remove snapshot"
                    aria-label={`Remove ${moment.title}`}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-[#2C3849] bg-[#151C26] text-[#94A3B8] transition-colors hover:border-[#F43F5E]/60 hover:text-[#FDA4AF]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
