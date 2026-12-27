import { FolderOpen, RefreshCw, ScanFace, User } from 'lucide-react';
import { useState } from 'react';
import type { EnrolledFace } from '../types';

interface RosterPanelProps {
  enrolled: EnrolledFace[];
  folder: string;
  rosterPath: string;
  rosterError: string | null;
  lastScannedAt: string | null;
  loading: boolean;
  testingId: string | null;
  onReload: () => void;
  onTestPortrait: (entry: EnrolledFace) => void;
  onOpenSetup: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function PortraitCard({
  entry,
  testing,
  onTest,
}: {
  entry: EnrolledFace;
  testing: boolean;
  onTest: () => void;
}) {
  const [imgError, setImgError] = useState(false);

  const statusText =
    entry.status === 'ready'
      ? 'Descriptor ready'
      : entry.status === 'pending'
        ? 'Extracting face'
        : entry.status === 'no-face'
          ? 'No face detected'
          : 'Load error';

  const statusColor =
    entry.status === 'ready'
      ? 'text-[#38BDF8]'
      : entry.status === 'pending'
        ? 'text-[#94A3B8]'
        : 'text-[#F43F5E]';

  const customCount = entry.person.emotionMessages
    ? Object.keys(entry.person.emotionMessages).length
    : 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-[#1F2733] bg-[#10151D] transition-colors hover:border-[#2C3849]">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#151C26]">
        {!imgError ? (
          <img
            src={entry.person.url}
            alt={`Authorized portrait for ${entry.person.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-[50%_32%]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#151C26] text-[#64748B]">
            <User className="h-8 w-8" />
            <span className="text-xs font-mono">{entry.person.file}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090C11]/90 via-[#090C11]/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="font-mono text-[11px] text-[#CBD5E1] tabular-nums">
            {entry.person.clearance} · {formatBytes(entry.person.sizeBytes)}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-base font-semibold text-[#F1F5F9]">
            {entry.person.name}
          </h3>
          <p className="mt-0.5 text-sm text-[#94A3B8]">
            {entry.person.role}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className={`font-medium ${statusColor}`}>{statusText}</span>
          {typeof entry.detectionScore === 'number' && (
            <>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className="font-mono text-[#94A3B8] tabular-nums">
                {(entry.detectionScore * 100).toFixed(1)}% face clarity
              </span>
            </>
          )}
        </div>

        {entry.errorMessage && (
          <p className="text-xs leading-relaxed text-[#FDA4AF]">
            {entry.errorMessage}
          </p>
        )}

        <div className="mt-auto border-t border-[#1F2733] pt-3">
          <p className="truncate font-mono text-[11px] text-[#64748B]" title={entry.person.projectPath}>
            {entry.person.projectPath}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {entry.person.configuredInRoster
              ? `Custom profile${customCount > 0 ? ` · ${customCount} tailored message${customCount > 1 ? 's' : ''}` : ''}`
              : 'Auto-enrolled from filename'}
          </p>

          <button
            type="button"
            disabled={entry.status !== 'ready' || testing}
            onClick={onTest}
            className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2C3849] bg-[#151C26] px-3 py-2 text-xs font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ScanFace className="h-3.5 w-3.5" />
            {testing ? 'Verifying...' : 'Run Match Check'}
          </button>
        </div>
      </div>
    </article>
  );
}

export function RosterPanel({
  enrolled,
  folder,
  rosterPath,
  rosterError,
  lastScannedAt,
  loading,
  testingId,
  onReload,
  onTestPortrait,
  onOpenSetup,
}: RosterPanelProps) {
  const readyCount = enrolled.filter((item) => item.status === 'ready').length;

  return (
    <section className="mx-auto max-w-[1440px] px-6 py-8 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#1F2733] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Authorized Roster
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
            Access is granted strictly from portrait images stored inside{' '}
            <code className="font-mono text-xs text-[#CBD5E1]">{folder}/</code>.
            There is no UI photo upload—add or delete files directly in your project directory, then reload.
          </p>
          <p className="mt-2 font-mono text-xs text-[#64748B] tabular-nums">
            {readyCount} of {enrolled.length} ready
            {lastScannedAt ? ` · Last read ${new Date(lastScannedAt).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSetup}
            className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#1F2733] px-4 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#2C3849] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Folder Guide
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onReload}
            className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#090C11] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Reloading...' : 'Reload Files'}
          </button>
        </div>
      </div>

      {rosterError && (
        <div className="mt-6 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-3 text-sm text-[#FDA4AF]">
          {rosterError} Check <code className="font-mono text-xs">{rosterPath}</code>.
        </div>
      )}

      {enrolled.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-[#2C3849] bg-[#10151D] px-6 py-16 text-center">
          <p className="text-base font-medium text-[#F1F5F9]">
            No portrait files found in {folder}/
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">
            Place one or more clear front-facing photos (.jpg, .png, or .webp) into the folder, then click Reload Files.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {enrolled.map((entry) => (
            <PortraitCard
              key={entry.person.file}
              entry={entry}
              testing={testingId === entry.person.id}
              onTest={() => onTestPortrait(entry)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
