import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Image as ImageIcon,
  Loader2,
  Lock,
  Moon,
  NotebookPen,
  PlayCircle,
  Search,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import type {
  CourseEntry,
  FlattenedFigureRef,
  FlattenedUnitRef,
  OfflineChapterRecord,
  UnitHighlight,
} from '../types/portal';
import {
  cleanInvisibleChars,
  cleanSubjectName,
  extractCourseCode,
  formatFileSize,
  getCourseShortLabel,
  getUnitId,
  resolveAssetUrl,
  searchCatalog,
} from '../utils/portalHelpers';
import { PWAInstallButton } from './PWAInstallButton';

interface StudyWorkspaceProps {
  catalog: CourseEntry[];
  allUnits: FlattenedUnitRef[];
  activeCourseIdx: number;
  activeModuleIdx: number;
  completedUnits: Set<string>;
  bookmarkedUnits: Set<string>;
  recentUnitIds: string[];
  offlineRecords: Record<string, OfflineChapterRecord>;
  downloadProgress: Record<string, number>;
  highlightsByUnit: Record<string, UnitHighlight[]>;
  marginNotesByUnit: Record<string, string>;
  theme: 'light' | 'dark';
  facultyUnlocked: boolean;
  isOnline: boolean;
  onSelectCourse: (courseIdx: number) => void;
  onSelectModule: (moduleIdx: number) => void;
  onToggleComplete: (uid: string) => void;
  onToggleBookmark: (uid: string) => void;
  onOpenReader: (unitRef: FlattenedUnitRef) => void;
  onSaveOffline: (unitRef: FlattenedUnitRef) => void;
  onRemoveOffline: (uid: string) => void;
  onSaveModuleOffline: (courseIdx: number, moduleIdx: number) => void;
  onPracticeChapter: (unitRef: FlattenedUnitRef) => void;
  onPracticeModule: (courseIdx: number, moduleIdx: number) => void;
  onOpenLightbox: (figures: FlattenedFigureRef[], index: number) => void;
  onToggleTheme: () => void;
  onFacultyAction: () => void;
}

const TOPIC_FILTERS = [
  'Elasticity',
  'Keynesian',
  'Perfect Competition',
  'Money Multiplier',
  'Comparative Advantage',
  'Tariffs',
];

export function StudyWorkspace({
  catalog,
  allUnits,
  activeCourseIdx,
  activeModuleIdx,
  completedUnits,
  bookmarkedUnits,
  recentUnitIds,
  offlineRecords,
  downloadProgress,
  highlightsByUnit,
  marginNotesByUnit,
  theme,
  facultyUnlocked,
  isOnline,
  onSelectCourse,
  onSelectModule,
  onToggleComplete,
  onToggleBookmark,
  onOpenReader,
  onSaveOffline,
  onRemoveOffline,
  onSaveModuleOffline,
  onPracticeChapter,
  onPracticeModule,
  onOpenLightbox,
  onToggleTheme,
  onFacultyAction,
}: StudyWorkspaceProps) {
  const [inlineQuery, setInlineQuery] = useState('');
  const [stageTab, setStageTab] = useState<'units' | 'diagrams'>('units');
  const [expandedOutlines, setExpandedOutlines] = useState<Record<string, boolean>>({});
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [mobileModulesOpen, setMobileModulesOpen] = useState(false);

  const course = catalog[activeCourseIdx] || catalog[0];
  const activeModule = course.modules[activeModuleIdx] || course.modules[0];
  const courseCode = extractCourseCode(course.subject);

  const inlineResults = useMemo(
    () => (inlineQuery.trim() ? searchCatalog(catalog, inlineQuery, 10) : []),
    [catalog, inlineQuery]
  );

  const moduleFigures: FlattenedFigureRef[] = useMemo(
    () =>
      (activeModule.figures || []).map((figure, figIdx) => ({
        fid: `c${activeCourseIdx}-m${activeModuleIdx}-f${figIdx}`,
        courseIdx: activeCourseIdx,
        moduleIdx: activeModuleIdx,
        figIdx,
        course,
        module: activeModule,
        figure,
      })),
    [activeCourseIdx, activeModuleIdx, course, activeModule]
  );

  const unitMap = useMemo(() => {
    const map = new Map<string, FlattenedUnitRef>();
    allUnits.forEach((u) => map.set(u.uid, u));
    return map;
  }, [allUnits]);

  const savedList = useMemo(
    () =>
      Array.from(bookmarkedUnits)
        .map((uid) => unitMap.get(uid))
        .filter((x): x is FlattenedUnitRef => Boolean(x)),
    [bookmarkedUnits, unitMap]
  );

  const recentList = useMemo(
    () =>
      recentUnitIds
        .map((uid) => unitMap.get(uid))
        .filter((x): x is FlattenedUnitRef => Boolean(x))
        .slice(0, 4),
    [recentUnitIds, unitMap]
  );

  const moduleCompletedCount = activeModule.units.reduce(
    (sum, _, uIdx) =>
      completedUnits.has(getUnitId(activeCourseIdx, activeModuleIdx, uIdx))
        ? sum + 1
        : sum,
    0
  );

  const moduleOfflineCount = activeModule.units.reduce(
    (sum, _, uIdx) =>
      offlineRecords[getUnitId(activeCourseIdx, activeModuleIdx, uIdx)]
        ? sum + 1
        : sum,
    0
  );

  return (
    <section id="workspace" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-2xl p-5 sm:p-7">
        {/* Workspace Utility Header */}
        <div className="flex flex-col gap-5 border-b border-slate-200/70 pb-6 dark:border-slate-700/60">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                Course Workspace{courseCode ? ` · ${courseCode}` : ''}
              </p>
              <h2 className="mt-1 font-editorial text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
                {cleanSubjectName(course.subject)}
              </h2>
            </div>

            {/* Utility Controls: Bookmarks, Light/Dark Glass Toggle, PWA Install, Faculty */}
            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton />

              <button
                type="button"
                onClick={() => setShowSavedDrawer((v) => !v)}
                aria-expanded={showSavedDrawer}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showSavedDrawer
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#93C5FD]'
                    : 'border-slate-300/70 bg-white/70 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Saved ({savedList.length})</span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/70 bg-white/70 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Light Glass</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Dark Glass</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onFacultyAction}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  facultyUnlocked
                    ? 'border-emerald-600/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-300/70 bg-white/70 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                {facultyUnlocked ? (
                  <>
                    <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Faculty Unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Faculty Notes</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Programme Segmented Switch */}
          <div className="glass-inset flex items-center gap-1 overflow-x-auto rounded-xl p-1 no-scrollbar">
            {catalog.map((c, idx) => {
              const active = idx === activeCourseIdx;
              return (
                <button
                  key={`${c.className}-${c.semester}`}
                  type="button"
                  onClick={() => {
                    onSelectCourse(idx);
                    setStageTab('units');
                  }}
                  aria-pressed={active}
                  className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {getCourseShortLabel(c)}
                </button>
              );
            })}
          </div>

          {/* Inline Fuzzy Search + Topic Quick Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={inlineQuery}
                onChange={(e) => setInlineQuery(e.target.value)}
                placeholder="Search any unit, syllabus topic, formula, or diagram across all programmes..."
                aria-label="Search syllabus units and diagrams"
                className="glass-inset w-full rounded-xl py-2.5 pr-10 pl-10 text-sm text-slate-950 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#60A5FA]"
              />
              {inlineQuery && (
                <button
                  type="button"
                  onClick={() => setInlineQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                Quick topics:
              </span>
              {TOPIC_FILTERS.map((topic) => {
                const selected = inlineQuery.toLowerCase() === topic.toLowerCase();
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setInlineQuery(selected ? '' : topic)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]'
                        : 'border-slate-300/70 bg-white/60 text-slate-700 hover:border-slate-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inline Search Results */}
          {inlineQuery.trim() && (
            <div className="glass-inset rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5 dark:border-slate-700/60">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {inlineResults.length} matches for “{inlineQuery.trim()}”
                </span>
                <button
                  type="button"
                  onClick={() => setInlineQuery('')}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline dark:text-[#60A5FA] cursor-pointer"
                >
                  Close
                </button>
              </div>
              {inlineResults.length === 0 ? (
                <p className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                  No syllabus topics matched that query.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                  {inlineResults.map((res) => (
                    <li
                      key={`${res.kind}-${res.courseIdx}-${res.moduleIdx}-${res.unitIdx ?? res.figIdx}`}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {res.breadcrumb}
                        </div>
                        <div className="mt-0.5 text-sm font-medium text-slate-950 dark:text-slate-100">
                          {res.title}
                        </div>
                        {res.matchedHeading && (
                          <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            Section: {res.matchedHeading}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {res.kind === 'unit' && res.unitIdx !== undefined ? (
                          <button
                            type="button"
                            onClick={() => {
                              const ref = unitMap.get(
                                getUnitId(res.courseIdx, res.moduleIdx, res.unitIdx!)
                              );
                              if (ref) onOpenReader(ref);
                            }}
                            className="min-h-9 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Read Chapter
                          </button>
                        ) : (
                          res.figIdx !== undefined && (
                            <button
                              type="button"
                              onClick={() => {
                                const figs = (res.module.figures || []).map((figure, idx) => ({
                                  fid: `c${res.courseIdx}-m${res.moduleIdx}-f${idx}`,
                                  courseIdx: res.courseIdx,
                                  moduleIdx: res.moduleIdx,
                                  figIdx: idx,
                                  course: res.course,
                                  module: res.module,
                                  figure,
                                }));
                                onOpenLightbox(figs, res.figIdx!);
                              }}
                              className="min-h-9 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Inspect Diagram
                            </button>
                          )
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Bookmarks & Recent Drawer */}
          {showSavedDrawer && (
            <div className="glass-inset rounded-xl p-5">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Bookmarked Chapters ({savedList.length})
                  </h3>
                  {savedList.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Bookmark any chapter to pin it here for exam-night revision.
                    </p>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                      {savedList.map((item) => (
                        <li
                          key={item.uid}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenReader(item)}
                            className="min-w-0 text-left hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] cursor-pointer"
                          >
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {getCourseShortLabel(item.course)}
                            </div>
                            <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                              {item.unit.title}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBookmark(item.uid)}
                            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-200/70 pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-slate-700/60">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                    Recently Read ({recentList.length})
                  </h3>
                  {recentList.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Chapters you open in the reader appear here for quick continuation.
                    </p>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                      {recentList.map((item) => (
                        <li key={item.uid} className="py-2">
                          <button
                            type="button"
                            onClick={() => onOpenReader(item)}
                            className="w-full text-left hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] cursor-pointer"
                          >
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {getCourseShortLabel(item.course)}
                            </div>
                            <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                              {item.unit.title}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Two-Column Study Desk: Module Rail + Active Module Stage */}
        <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Module Index Rail (Collapsible Accordion on Mobile, Sticky Rail on Desktop) */}
          <aside className="lg:col-span-4" aria-label="Course modules">
            <div className="space-y-2.5 lg:sticky lg:top-20">
              <button
                type="button"
                onClick={() => setMobileModulesOpen((v) => !v)}
                aria-expanded={mobileModulesOpen}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-300/80 bg-white/80 px-4 py-2.5 text-left lg:hidden dark:border-slate-700 dark:bg-slate-800/80 cursor-pointer"
              >
                <div className="min-w-0 pr-2">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Active Module ({activeModuleIdx + 1}/{course.modules.length})
                  </div>
                  <div className="truncate text-xs font-semibold text-slate-950 dark:text-slate-100">
                    {activeModule.module}
                  </div>
                </div>
                {mobileModulesOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                )}
              </button>

              <div className="hidden items-center justify-between px-1 pb-1 lg:flex">
                <span className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                  Modules ({course.modules.length})
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {course.semester}
                </span>
              </div>

              <div className={`${mobileModulesOpen ? 'block' : 'hidden'} space-y-2.5 lg:block`}>
                {course.modules.map((mod, mIdx) => {
                  const isSelected = mIdx === activeModuleIdx;
                  const modDone = mod.units.reduce(
                    (s, _, uIdx) =>
                      completedUnits.has(getUnitId(activeCourseIdx, mIdx, uIdx))
                        ? s + 1
                        : s,
                    0
                  );
                  const pct = mod.units.length
                    ? Math.round((modDone / mod.units.length) * 100)
                    : 0;

                  return (
                    <button
                      key={mod.module}
                      type="button"
                      onClick={() => {
                        onSelectModule(mIdx);
                        setStageTab('units');
                        setMobileModulesOpen(false);
                        document
                          .getElementById('workspace-stage')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`w-full rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? 'border-[#1D4ED8]/60 bg-white/85 shadow-xs dark:border-[#60A5FA]/60 dark:bg-slate-800/80'
                          : 'border-slate-200/70 bg-white/45 hover:bg-white/75 dark:border-slate-700/50 dark:bg-slate-900/40 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                          {String(mIdx + 1).padStart(2, '0')}.
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {modDone}/{mod.units.length} revised
                        </span>
                      </div>

                      <div
                        className={`mt-1.5 text-sm font-semibold leading-snug ${
                          isSelected
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {mod.module.replace(/^Module\s+\d+\s*[-–:]\s*/i, '')}
                      </div>

                      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {mod.units.length} units · {mod.figures?.length || 0} diagrams
                      </div>

                      <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            pct === 100
                              ? 'bg-emerald-600 dark:bg-emerald-500'
                              : 'bg-[#1D4ED8] dark:bg-[#3B82F6]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Main Study Canvas */}
          <div id="workspace-stage" className="scroll-mt-20 lg:col-span-8">
            <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700/60">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {getCourseShortLabel(course)} · {moduleCompletedCount}/
                    {activeModule.units.length} revised · {moduleOfflineCount} saved offline
                  </p>
                  <h3 className="mt-1 font-editorial text-xl font-semibold leading-snug text-slate-950 sm:text-2xl dark:text-slate-50">
                    {activeModule.module}
                  </h3>
                </div>

                {/* Segmented Stage Switch */}
                <div className="glass-inset flex items-center gap-1 self-start rounded-xl p-1 sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setStageTab('units')}
                    className={`min-h-8 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stageTab === 'units'
                        ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Chapters ({activeModule.units.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageTab('diagrams')}
                    className={`min-h-8 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stageTab === 'diagrams'
                        ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Diagrams ({moduleFigures.length})
                  </button>
                </div>
              </div>

              {/* Module-level quick actions: Save Module Offline + Module MCQ Drill */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!isOnline || moduleOfflineCount === activeModule.units.length}
                  onClick={() => onSaveModuleOffline(activeCourseIdx, activeModuleIdx)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300/70 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-white disabled:opacity-55 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {moduleOfflineCount === activeModule.units.length ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>All Module Chapters Saved Offline</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Save Entire Module Offline</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onPracticeModule(activeCourseIdx, activeModuleIdx)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#1D4ED8]/35 bg-[#1D4ED8]/10 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:bg-[#1D4ED8]/15 dark:border-[#60A5FA]/40 dark:bg-[#60A5FA]/15 dark:text-[#93C5FD] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Practice Module MCQs</span>
                </button>
              </div>
            </div>

            {stageTab === 'units' ? (
              <div className="mt-5 space-y-4">
                {activeModule.units.map((unit, uIdx) => {
                  const uid = getUnitId(activeCourseIdx, activeModuleIdx, uIdx);
                  const unitRef = unitMap.get(uid)!;
                  const isDone = completedUnits.has(uid);
                  const isSaved = bookmarkedUnits.has(uid);
                  const offlineRec = offlineRecords[uid];
                  const dlPct = downloadProgress[uid];
                  const isDlBusy = dlPct !== undefined && dlPct > 0 && dlPct < 100;
                  const outlineOpen = Boolean(expandedOutlines[uid]);
                  const hlCount = (highlightsByUnit[uid] || []).length;
                  const hasNote = Boolean((marginNotesByUnit[uid] || '').trim());
                  const validQuizCount = (unit.preview?.quiz || []).filter(
                    (q) => cleanInvisibleChars(q.q).length > 0
                  ).length;

                  return (
                    <article
                      key={uid}
                      className="glass-card rounded-2xl p-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          {/* Clean unboxed metadata row */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">
                              {formatFileSize(unit.size_kb)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {unit.headings?.length || 0} sections
                            </span>
                            {validQuizCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {validQuizCount} MCQs
                                </span>
                              </>
                            )}
                            {offlineRec && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Saved Offline
                                </span>
                              </>
                            )}
                            {(hlCount > 0 || hasNote) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[#1D4ED8] dark:text-[#60A5FA]">
                                  <NotebookPen className="h-3 w-3" aria-hidden="true" />
                                  {hlCount > 0 ? `${hlCount} highlights` : 'Has notes'}
                                </span>
                              </>
                            )}
                          </div>

                          <h4 className="mt-2 font-editorial text-lg font-semibold leading-snug text-slate-950 dark:text-slate-50">
                            {unit.title}
                          </h4>
                        </div>

                        {/* Mark Revised + Bookmark */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleComplete(uid)}
                            aria-pressed={isDone}
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isDone
                                ? 'border-emerald-600/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : 'border-slate-300/70 bg-white/70 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isDone ? 'Revised' : 'Mark Revised'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleBookmark(uid)}
                            aria-pressed={isSaved}
                            aria-label={isSaved ? 'Remove bookmark' : 'Bookmark chapter'}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              isSaved
                                ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#93C5FD]'
                                : 'border-slate-300/70 bg-white/70 text-slate-500 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400'
                            }`}
                          >
                            <Bookmark
                              className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Syllabus Outline */}
                      {unit.headings && unit.headings.length > 0 && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOutlines((prev) => ({
                                ...prev,
                                [uid]: !prev[uid],
                              }))
                            }
                            aria-expanded={outlineOpen}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                          >
                            {outlineOpen ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Hide syllabus outline</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  View syllabus outline ({unit.headings.length} headings)
                                </span>
                              </>
                            )}
                          </button>

                          {outlineOpen && (
                            <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 border-t border-slate-200/70 pt-3 text-xs text-slate-600 sm:grid-cols-2 dark:border-slate-700/60 dark:text-slate-300">
                              {unit.headings.map((h, hIdx) => (
                                <li key={hIdx} className="leading-relaxed">
                                  {h}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Primary Learning Actions */}
                      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-4 dark:border-slate-700/60">
                        <button
                          type="button"
                          onClick={() => onOpenReader(unitRef)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{offlineRec ? 'Read Offline' : 'Read in App'}</span>
                        </button>

                        {offlineRec ? (
                          <button
                            type="button"
                            onClick={() => onRemoveOffline(uid)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Saved in App</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isDlBusy || !isOnline}
                            onClick={() => onSaveOffline(unitRef)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/75 px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/75 dark:text-slate-200 dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isDlBusy ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                <span className="font-mono tabular-nums">{dlPct}%</span>
                              </>
                            ) : (
                              <>
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Save Offline</span>
                              </>
                            )}
                          </button>
                        )}

                        {validQuizCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onPracticeChapter(unitRef)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/70 bg-white/60 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-white hover:text-[#1D4ED8] dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Practice MCQs</span>
                          </button>
                        )}

                        {facultyUnlocked && unit.lecture_url && (
                          <a
                            href={resolveAssetUrl(unit.lecture_url)}
                            download
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Lecture Notes</span>
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              /* Module Diagrams Gallery */
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {moduleFigures.map((item, idx) => (
                  <button
                    key={item.fid}
                    type="button"
                    onClick={() => onOpenLightbox(moduleFigures, idx)}
                    className="glass-card glass-card-interactive group flex flex-col overflow-hidden rounded-2xl text-left cursor-pointer"
                  >
                    <div className="flex h-52 items-center justify-center bg-white p-4">
                      <img
                        src={resolveAssetUrl(item.figure.url)}
                        alt={item.figure.caption || item.figure.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between border-t border-slate-200/70 p-4 dark:border-slate-700/60">
                      <div>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.figure.unitTitle || activeModule.module}
                        </p>
                        <h4 className="mt-1 text-sm font-semibold leading-snug text-slate-900 group-hover:text-[#1D4ED8] dark:text-slate-100 dark:group-hover:text-[#60A5FA]">
                          {item.figure.title}
                        </h4>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Inspect &amp; zoom</span>
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
