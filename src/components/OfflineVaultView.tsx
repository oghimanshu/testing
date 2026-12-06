import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  PlayCircle,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type {
  CourseEntry,
  FlattenedUnitRef,
  OfflineChapterRecord,
} from '../types/portal';
import { formatBytes } from '../services/offlineVault';
import { getCourseShortLabel, getUnitId } from '../utils/portalHelpers';

interface OfflineVaultViewProps {
  catalog: CourseEntry[];
  allUnits: FlattenedUnitRef[];
  offlineRecords: Record<string, OfflineChapterRecord>;
  downloadProgress: Record<string, number>;
  isOnline: boolean;
  onSaveUnit: (unitRef: FlattenedUnitRef) => Promise<void>;
  onSaveModule: (courseIdx: number, moduleIdx: number) => Promise<void>;
  onRemoveUnit: (uid: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onOpenReader: (unitRef: FlattenedUnitRef) => void;
  onPracticeUnit: (unitRef: FlattenedUnitRef) => void;
}

export function OfflineVaultView({
  catalog,
  allUnits,
  offlineRecords,
  downloadProgress,
  isOnline,
  onSaveUnit,
  onSaveModule,
  onRemoveUnit,
  onClearAll,
  onOpenReader,
  onPracticeUnit,
}: OfflineVaultViewProps) {
  const [selectedCourseIdx, setSelectedCourseIdx] = useState(0);
  const [busyModule, setBusyModule] = useState<string | null>(null);

  const savedList = useMemo(
    () =>
      Object.values(offlineRecords).sort((a, b) => b.downloadedAt - a.downloadedAt),
    [offlineRecords]
  );

  const totalBytes = useMemo(
    () => savedList.reduce((sum, r) => sum + (r.byteSize || 0), 0),
    [savedList]
  );

  const unitMap = useMemo(() => {
    const map = new Map<string, FlattenedUnitRef>();
    allUnits.forEach((u) => map.set(u.uid, u));
    return map;
  }, [allUnits]);

  const activeCourse = catalog[selectedCourseIdx] || catalog[0];

  const handleBatchModule = async (cIdx: number, mIdx: number) => {
    const key = `${cIdx}-${mIdx}`;
    setBusyModule(key);
    try {
      await onSaveModule(cIdx, mIdx);
    } finally {
      setBusyModule(null);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Vault Overview Panel */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              In-App Offline Vault · Zero Phone Clutter
            </p>
            <h1 className="mt-1.5 font-editorial text-balance text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl dark:text-slate-50">
              Saved Chapters for Offline Study
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Chapters saved here stay privately inside the app, just like YouTube offline
              downloads, so your phone's Downloads folder stays clean and notes open
              instantly even on flights or low-signal commutes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-slate-200/70 pt-4 lg:border-t-0 lg:pt-0 dark:border-slate-700/60">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
                {savedList.length}/{allUnits.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Chapters Saved
              </div>
            </div>
            <div className="border-l border-slate-200/70 pl-6 dark:border-slate-700/60">
              <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
                {formatBytes(totalBytes)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Vault Storage
              </div>
            </div>
            {savedList.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-300/60 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/20 dark:border-red-500/40 dark:text-red-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Vault</span>
              </button>
            )}
          </div>
        </div>

        {!isOnline && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              You are offline. All {savedList.length} saved chapters below remain ready to
              read inside the app.
            </span>
          </div>
        )}
      </div>

      {/* Saved Chapters List */}
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl font-semibold text-slate-950 sm:text-2xl dark:text-slate-50">
            Your Offline Library ({savedList.length})
          </h2>
        </div>

        {savedList.length === 0 ? (
          <div className="glass-card mt-4 rounded-2xl p-8 text-center">
            <HardDrive
              className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              No chapters saved in your offline vault yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Pick a programme below to download an entire module or individual study guides
              directly into the app.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedList.map((rec) => {
              const unitRef = unitMap.get(rec.uid);
              return (
                <article
                  key={rec.uid}
                  className="glass-card flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {rec.courseLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatBytes(rec.byteSize)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {rec.sourceMode === 'full-docx' ? 'Full Chapter' : 'Quick Notes'}
                      </span>
                    </div>

                    <h3 className="mt-2 font-editorial text-lg font-semibold leading-snug text-slate-950 dark:text-slate-50">
                      {rec.title}
                    </h3>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {rec.moduleName}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3.5 dark:border-slate-700/60">
                    {unitRef && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenReader(unitRef)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Read Offline</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onPracticeUnit(unitRef)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/70 bg-white/70 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Practice MCQs</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveUnit(rec.uid)}
                      aria-label={`Remove ${rec.title} from offline vault`}
                      className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Download Modules Directly into App */}
      <div className="mt-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Batch Offline Manager
            </p>
            <h2 className="mt-1 font-editorial text-xl font-semibold text-slate-950 sm:text-2xl dark:text-slate-50">
              Download Chapters by Module
            </h2>
          </div>
        </div>

        <div className="glass-inset mt-5 flex items-center gap-1 overflow-x-auto rounded-xl p-1 no-scrollbar">
          {catalog.map((c, idx) => (
            <button
              key={`${c.className}-${c.semester}`}
              type="button"
              onClick={() => setSelectedCourseIdx(idx)}
              className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                idx === selectedCourseIdx
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {getCourseShortLabel(c)}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {activeCourse.modules.map((mod, mIdx) => {
            const modKey = `${selectedCourseIdx}-${mIdx}`;
            const savedCount = mod.units.reduce(
              (s, _, uIdx) =>
                offlineRecords[getUnitId(selectedCourseIdx, mIdx, uIdx)] ? s + 1 : s,
              0
            );
            const allSaved = savedCount === mod.units.length;
            const isModuleBusy = busyModule === modKey;

            return (
              <div key={mod.module} className="glass-card rounded-2xl p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        {savedCount}/{mod.units.length} saved offline
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {mod.figures?.length || 0} diagrams included
                      </span>
                    </div>
                    <h3 className="mt-1 font-editorial text-lg font-semibold text-slate-950 dark:text-slate-50">
                      {mod.module}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={allSaved || isModuleBusy || !isOnline}
                    onClick={() => handleBatchModule(selectedCourseIdx, mIdx)}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      allSaved
                        ? 'border border-emerald-600/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 cursor-default'
                        : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] cursor-pointer'
                    }`}
                  >
                    {isModuleBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Saving Module...</span>
                      </>
                    ) : allSaved ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Module Saved</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Entire Module</span>
                      </>
                    )}
                  </button>
                </div>

                <ul className="mt-4 divide-y divide-slate-200/60 border-t border-slate-200/70 pt-2 dark:divide-slate-700/50 dark:border-slate-700/60">
                  {mod.units.map((u, uIdx) => {
                    const uid = getUnitId(selectedCourseIdx, mIdx, uIdx);
                    const rec = offlineRecords[uid];
                    const pct = downloadProgress[uid];
                    const busy = pct !== undefined && pct > 0 && pct < 100;
                    const unitRef = unitMap.get(uid);

                    return (
                      <li
                        key={uid}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {u.title}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {Math.round(u.size_kb)} KB
                            {rec ? ` · Cached ${formatBytes(rec.byteSize)}` : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {rec && unitRef ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenReader(unitRef)}
                                className="min-h-9 rounded-lg border border-slate-300/70 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Open Reader
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveUnit(uid)}
                                className="min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 cursor-pointer"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            unitRef && (
                              <button
                                type="button"
                                disabled={busy || !isOnline}
                                onClick={() => onSaveUnit(unitRef)}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/75 dark:text-slate-200 dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {busy ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                    <span className="font-mono tabular-nums">{pct}%</span>
                                  </>
                                ) : (
                                  <>
                                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Save to App</span>
                                  </>
                                )}
                              </button>
                            )
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
