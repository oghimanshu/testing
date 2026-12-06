import { BookOpen, HardDrive, Image as ImageIcon, Library, PlayCircle } from 'lucide-react';
import type { AppView } from '../types/portal';

interface MobileBottomNavProps {
  activeView: AppView;
  offlineCount: number;
  onSelectView: (view: AppView) => void;
}

export function MobileBottomNav({
  activeView,
  offlineCount,
  onSelectView,
}: MobileBottomNavProps) {
  const tabs: Array<{
    id: AppView;
    label: string;
    icon: typeof BookOpen;
  }> = [
    { id: 'learn', label: 'Learn', icon: BookOpen },
    {
      id: 'offline',
      label: offlineCount > 0 ? `Vault (${offlineCount})` : 'Offline',
      icon: HardDrive,
    },
    { id: 'practice', label: 'Practice', icon: PlayCircle },
    { id: 'diagrams', label: 'Diagrams', icon: ImageIcon },
    { id: 'library', label: 'Library', icon: Library },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="glass-bar fixed right-0 bottom-0 left-0 z-40 border-t pb-safe md:hidden"
    >
      <div className="grid h-14 grid-cols-5 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectView(tab.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
              <span className="max-w-full truncate px-1 text-[10px] font-medium tracking-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
