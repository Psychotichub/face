import type { AppSection } from '../types';

interface HeaderProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  cameraActive: boolean;
  cameraBusy: boolean;
  modelsLoading: boolean;
  onToggleCamera: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'scanner', label: 'Scanner' },
  { id: 'authorized', label: 'Authorized' },
  { id: 'expressions', label: 'Expressions' },
  { id: 'setup', label: 'Setup' },
];

export function Header({
  activeSection,
  onSelectSection,
  cameraActive,
  cameraBusy,
  modelsLoading,
  onToggleCamera,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1F2733] bg-[#090C11]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('scanner')}
          className="cursor-pointer whitespace-nowrap shrink-0 text-lg font-semibold tracking-tight text-[#F1F5F9] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090C11]"
        >
          Persona Gate
        </button>

        {/* Zone 2: Clean single-line typography navigation */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 border-b-2 py-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                  active
                    ? 'border-[#38BDF8] text-[#F1F5F9]'
                    : 'border-transparent text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={cameraBusy || modelsLoading}
            onClick={onToggleCamera}
            className={`cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090C11] disabled:cursor-not-allowed disabled:opacity-50 ${
              cameraActive
                ? 'border border-[#2C3849] bg-[#151C26] text-[#F1F5F9] hover:border-[#475569] hover:bg-[#1C2533]'
                : 'bg-[#38BDF8] text-[#06121E] hover:bg-[#7DD3FC]'
            }`}
          >
            {cameraBusy
              ? 'Opening...'
              : modelsLoading
                ? 'Loading Models...'
                : cameraActive
                  ? 'Stop Camera'
                  : 'Start Camera'}
          </button>
        </div>
      </div>
    </header>
  );
}
