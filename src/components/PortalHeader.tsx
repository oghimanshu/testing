import { Search } from 'lucide-react';
import type { AppView } from '../types/portal';

interface PortalHeaderProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'learn', label: 'Learn' },
  { id: 'offline', label: 'Offline' },
  { id: 'practice', label: 'Practice' },
  { id: 'diagrams', label: 'Diagrams' },
  { id: 'library', label: 'Library' },
];

export function PortalHeader({
  activeView,
  onSelectView,
  onOpenSearch,
}: PortalHeaderProps) {
  return (
    <header className="glass-bar sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element editorial wordmark */}
        <button
          type="button"
          onClick={() => {
            onSelectView('learn');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-editorial text-lg font-semibold tracking-tight text-slate-950 transition-colors hover:text-[#1D4ED8] dark:text-slate-50 dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Economics Archive
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#1D4ED8] underline decoration-2 underline-offset-8 dark:text-[#60A5FA]'
                    : 'text-slate-600 hover:text-slate-950 hover:underline hover:underline-offset-8 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex min-h-10 items-center gap-2.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#1E40AF] active:scale-[0.99] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Search</span>
            <kbd className="hidden sm:inline font-mono text-[11px] opacity-80">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}
