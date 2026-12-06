import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Download, WifiOff } from 'lucide-react';
import catalogRaw from './data/catalog.json';
import booksRaw from './data/books.json';
import type {
  AppView,
  BookItem,
  CourseEntry,
  FlattenedFigureRef,
  FlattenedUnitRef,
  OfflineChapterRecord,
} from './types/portal';
import {
  extractAllQuizQuestions,
  flattenFigures,
  flattenUnits,
  getUnitId,
} from './utils/portalHelpers';
import {
  clearOfflineVault,
  downloadChapterToVault,
  getAllOfflineChapters,
  removeOfflineChapter,
} from './services/offlineVault';
import { useLearningProfile } from './hooks/useLearningProfile';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useAppUpdater } from './hooks/useAppUpdater';
import { LiquidGlassCanvas } from './components/LiquidGlassCanvas';
import { PortalHeader } from './components/PortalHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { LearningDashboardHero } from './components/LearningDashboardHero';
import { ProgrammeDirectory } from './components/ProgrammeDirectory';
import { StudyWorkspace } from './components/StudyWorkspace';
import { OfflineVaultView } from './components/OfflineVaultView';
import { MCQPracticeLab } from './components/MCQPracticeLab';
import { DiagramAtlas } from './components/DiagramAtlas';
import { ReferenceLibrary } from './components/ReferenceLibrary';
import { ChapterReaderModal } from './components/ChapterReaderModal';
import { DiagramLightbox } from './components/DiagramLightbox';
import { CommandPalette } from './components/CommandPalette';
import { FacultyModal } from './components/FacultyModal';
import { PortalFooter } from './components/PortalFooter';

const CATALOG = catalogRaw as CourseEntry[];
const BOOKS = booksRaw as BookItem[];

const COURSE_STORAGE_KEY = 'econ_portal_active_course';
const THEME_STORAGE_KEY = 'econ_portal_theme';
const FACULTY_SESSION_KEY = 'econ_faculty_unlocked';

export default function App() {
  const isOnline = useOnlineStatus();
  const profile = useLearningProfile();
  const updater = useAppUpdater();

  const [activeView, setActiveView] = useState<AppView>('learn');

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  const [activeCourseIdx, setActiveCourseIdx] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(COURSE_STORAGE_KEY));
      if (!Number.isNaN(saved) && saved >= 0 && saved < CATALOG.length) return saved;
    } catch {}
    return 0;
  });
  const [activeModuleIdx, setActiveModuleIdx] = useState<number>(0);

  const [facultyUnlocked, setFacultyUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(FACULTY_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Offline Vault state (IndexedDB + Tauri Rust native mirror)
  const [offlineRecords, setOfflineRecords] = useState<
    Record<string, OfflineChapterRecord>
  >({});
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Active modals & scoped practice jump
  const [readerUnit, setReaderUnit] = useState<FlattenedUnitRef | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    figures: FlattenedFigureRef[];
    index: number | null;
  }>({ figures: [], index: null });
  const [practiceScope, setPracticeScope] = useState<{
    courseIdx: number;
    moduleIdx?: number;
    unitIdx?: number;
  } | null>(null);

  const allUnits = useMemo(() => flattenUnits(CATALOG), []);
  const allFigures = useMemo(() => flattenFigures(CATALOG), []);
  const allQuestions = useMemo(() => extractAllQuizQuestions(CATALOG), []);

  const unitMap = useMemo(() => {
    const map = new Map<string, FlattenedUnitRef>();
    allUnits.forEach((u) => map.set(u.uid, u));
    return map;
  }, [allUnits]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Hydrate offline vault index from IndexedDB / Tauri native storage on boot
  useEffect(() => {
    let mounted = true;
    getAllOfflineChapters(unitMap).then((list) => {
      if (!mounted) return;
      const map: Record<string, OfflineChapterRecord> = {};
      list.forEach((rec) => {
        map[rec.uid] = rec;
      });
      setOfflineRecords(map);
    });
    return () => {
      mounted = false;
    };
  }, [unitMap]);

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  // Persist active semester
  useEffect(() => {
    try {
      localStorage.setItem(COURSE_STORAGE_KEY, String(activeCourseIdx));
    } catch {}
  }, [activeCourseIdx]);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const scrollToWorkspace = useCallback(() => {
    window.setTimeout(() => {
      document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 70);
  }, []);

  const handleToggleTheme = () => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  };

  const handleSelectCourse = (cIdx: number) => {
    setActiveCourseIdx(cIdx);
    setActiveModuleIdx(0);
    setActiveView('learn');
    scrollToWorkspace();
  };

  const handleJumpToMapping = (cIdx: number, mIdx: number) => {
    setActiveCourseIdx(cIdx);
    setActiveModuleIdx(mIdx);
    setActiveView('learn');
    scrollToWorkspace();
  };

  const handleOpenReader = useCallback(
    (unitRef: FlattenedUnitRef) => {
      setReaderUnit(unitRef);
      profile.touchRecent(unitRef.uid);
    },
    [profile]
  );

  const handleSaveOffline = useCallback(
    async (unitRef: FlattenedUnitRef) => {
      setDownloadProgress((prev) => ({ ...prev, [unitRef.uid]: 10 }));
      try {
        const rec = await downloadChapterToVault(unitRef, (pct) => {
          setDownloadProgress((prev) => ({ ...prev, [unitRef.uid]: pct }));
        });
        setOfflineRecords((prev) => ({ ...prev, [rec.uid]: rec }));
        profile.recordStudyActivity();
        showToast(
          rec.sourceMode === 'full-docx'
            ? `Saved “${unitRef.unit.title.split(' - ')[0]}” to Offline Vault`
            : `Saved structured offline notes for ${unitRef.unit.title.split(' - ')[0]}`
        );
      } catch {
        showToast('Could not save offline right now. Check connection and retry.');
      } finally {
        setTimeout(() => {
          setDownloadProgress((prev) => {
            const copy = { ...prev };
            delete copy[unitRef.uid];
            return copy;
          });
        }, 400);
      }
    },
    [profile, showToast]
  );

  const handleSaveModuleOffline = useCallback(
    async (courseIdx: number, moduleIdx: number) => {
      const mod = CATALOG[courseIdx]?.modules[moduleIdx];
      if (!mod) return;
      let savedCount = 0;
      for (let uIdx = 0; uIdx < mod.units.length; uIdx++) {
        const uid = getUnitId(courseIdx, moduleIdx, uIdx);
        if (offlineRecords[uid]) continue;
        const unitRef = unitMap.get(uid);
        if (!unitRef) continue;
        await handleSaveOffline(unitRef);
        savedCount++;
      }
      if (savedCount > 0) {
        showToast(`Saved ${savedCount} chapters from ${mod.module.split(' - ')[0]} offline`);
      }
    },
    [offlineRecords, unitMap, handleSaveOffline, showToast]
  );

  const handleRemoveOffline = useCallback(
    async (uid: string) => {
      await removeOfflineChapter(uid);
      setOfflineRecords((prev) => {
        const copy = { ...prev };
        delete copy[uid];
        return copy;
      });
      showToast('Removed chapter from Offline Vault');
    },
    [showToast]
  );

  const handleClearVault = useCallback(async () => {
    await clearOfflineVault();
    setOfflineRecords({});
    showToast('Cleared all offline chapters from app vault');
  }, [showToast]);

  const handlePracticeChapter = useCallback((unitRef: FlattenedUnitRef) => {
    setPracticeScope({
      courseIdx: unitRef.courseIdx,
      moduleIdx: unitRef.moduleIdx,
      unitIdx: unitRef.unitIdx,
    });
    setActiveView('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePracticeModule = useCallback((courseIdx: number, moduleIdx: number) => {
    setPracticeScope({ courseIdx, moduleIdx });
    setActiveView('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleFacultyAction = () => {
    if (facultyUnlocked) {
      setFacultyUnlocked(false);
      try {
        sessionStorage.removeItem(FACULTY_SESSION_KEY);
      } catch {}
      showToast('Faculty session locked');
    } else {
      setFacultyModalOpen(true);
    }
  };

  const handleUnlockFaculty = () => {
    setFacultyUnlocked(true);
    try {
      sessionStorage.setItem(FACULTY_SESSION_KEY, '1');
    } catch {}
    showToast('Faculty Lecture Notes unlocked');
  };

  const resumeUnits = useMemo(() => {
    const ids =
      profile.recentUnitIds.length > 0
        ? profile.recentUnitIds
        : Array.from(profile.bookmarkedUnits);
    const resolved = ids
      .map((uid) => unitMap.get(uid))
      .filter((x): x is FlattenedUnitRef => Boolean(x));
    if (resolved.length > 0) return resolved;
    // Default helpful starting chapters for active course
    const firstUid = getUnitId(activeCourseIdx, 0, 0);
    const secondUid = getUnitId(activeCourseIdx, 0, 1);
    return [unitMap.get(firstUid), unitMap.get(secondUid)].filter(
      (x): x is FlattenedUnitRef => Boolean(x)
    );
  }, [profile.recentUnitIds, profile.bookmarkedUnits, unitMap, activeCourseIdx]);

  const offlineCount = Object.keys(offlineRecords).length;

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* GPU-Accelerated WebGL2 Fluid Caustic Liquid Glass Backdrop */}
      <LiquidGlassCanvas theme={theme} />

      {/* Floating 3-Zone Liquid Glass Header */}
      <PortalHeader
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenSearch={() => setSearchOpen(true)}
      />

      {/* In-App APK Update Checker Notice (shown when a newer GitHub Release is available) */}
      {updater.hasUpdate && (
        <div className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <Download className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>
                Update available: <strong className="font-mono">v{updater.latestVersion}</strong>{' '}
                (current <span className="font-mono">v{updater.currentVersion}</span>)
              </span>
            </div>
            <a
              href={updater.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline dark:text-[#60A5FA] whitespace-nowrap shrink-0"
            >
              <span>Download Latest APK</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'learn' && (
          <>
            <LearningDashboardHero
              totalUnits={allUnits.length}
              completedCount={profile.completedUnits.size}
              offlineCount={offlineCount}
              streak={profile.streak}
              quizMastery={profile.quizMastery}
              resumeUnits={resumeUnits}
              onOpenReader={handleOpenReader}
              onGoToPractice={() => {
                setPracticeScope({ courseIdx: activeCourseIdx });
                setActiveView('practice');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToOffline={() => {
                setActiveView('offline');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />

            <ProgrammeDirectory
              catalog={CATALOG}
              activeCourseIdx={activeCourseIdx}
              completedUnits={profile.completedUnits}
              offlineRecords={offlineRecords}
              onSelectCourse={handleSelectCourse}
            />

            <StudyWorkspace
              catalog={CATALOG}
              allUnits={allUnits}
              activeCourseIdx={activeCourseIdx}
              activeModuleIdx={activeModuleIdx}
              completedUnits={profile.completedUnits}
              bookmarkedUnits={profile.bookmarkedUnits}
              recentUnitIds={profile.recentUnitIds}
              offlineRecords={offlineRecords}
              downloadProgress={downloadProgress}
              highlightsByUnit={profile.highlightsByUnit}
              marginNotesByUnit={profile.marginNotesByUnit}
              theme={theme}
              facultyUnlocked={facultyUnlocked}
              isOnline={isOnline}
              onSelectCourse={(idx) => {
                setActiveCourseIdx(idx);
                setActiveModuleIdx(0);
              }}
              onSelectModule={setActiveModuleIdx}
              onToggleComplete={profile.toggleComplete}
              onToggleBookmark={profile.toggleBookmark}
              onOpenReader={handleOpenReader}
              onSaveOffline={handleSaveOffline}
              onRemoveOffline={handleRemoveOffline}
              onSaveModuleOffline={handleSaveModuleOffline}
              onPracticeChapter={handlePracticeChapter}
              onPracticeModule={handlePracticeModule}
              onOpenLightbox={(figures, index) => setLightboxState({ figures, index })}
              onToggleTheme={handleToggleTheme}
              onFacultyAction={handleFacultyAction}
            />
          </>
        )}

        {activeView === 'offline' && (
          <OfflineVaultView
            catalog={CATALOG}
            allUnits={allUnits}
            offlineRecords={offlineRecords}
            downloadProgress={downloadProgress}
            isOnline={isOnline}
            onSaveUnit={handleSaveOffline}
            onSaveModule={handleSaveModuleOffline}
            onRemoveUnit={handleRemoveOffline}
            onClearAll={handleClearVault}
            onOpenReader={handleOpenReader}
            onPracticeUnit={handlePracticeChapter}
          />
        )}

        {activeView === 'practice' && (
          <MCQPracticeLab
            catalog={CATALOG}
            allUnits={allUnits}
            allQuestions={allQuestions}
            quizMastery={profile.quizMastery}
            initialScope={practiceScope}
            onRecordAnswer={profile.recordQuizAnswer}
            onRecordExamAttempt={profile.recordExamAttempt}
            onOpenReader={handleOpenReader}
          />
        )}

        {activeView === 'diagrams' && (
          <DiagramAtlas
            catalog={CATALOG}
            allFigures={allFigures}
            onOpenLightbox={(figures, index) => setLightboxState({ figures, index })}
          />
        )}

        {activeView === 'library' && (
          <ReferenceLibrary
            books={BOOKS}
            catalog={CATALOG}
            onJumpToMapping={handleJumpToMapping}
          />
        )}
      </main>

      <PortalFooter />

      {/* Mobile Ergonomic Thumb Navigation Bar */}
      <MobileBottomNav
        activeView={activeView}
        offlineCount={offlineCount}
        onSelectView={setActiveView}
      />

      {/* Offline Connectivity Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/90 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-md md:bottom-5"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>Offline Mode · {offlineCount} saved chapters ready</span>
        </div>
      )}

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="glass-modal fixed right-4 bottom-16 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 md:bottom-5"
        >
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Immersive Full-DOCX Chapter Reader & Notes Modal */}
      <ChapterReaderModal
        unitRef={readerUnit}
        offlineRecord={readerUnit ? offlineRecords[readerUnit.uid] || null : null}
        downloadProgress={readerUnit ? downloadProgress[readerUnit.uid] : undefined}
        isCompleted={readerUnit ? profile.completedUnits.has(readerUnit.uid) : false}
        isBookmarked={readerUnit ? profile.bookmarkedUnits.has(readerUnit.uid) : false}
        facultyUnlocked={facultyUnlocked}
        highlights={readerUnit ? profile.highlightsByUnit[readerUnit.uid] || [] : []}
        marginNote={readerUnit ? profile.marginNotesByUnit[readerUnit.uid] || '' : ''}
        onSaveOffline={handleSaveOffline}
        onRemoveOffline={handleRemoveOffline}
        onToggleComplete={profile.toggleComplete}
        onToggleBookmark={profile.toggleBookmark}
        onAddHighlight={profile.addHighlight}
        onRemoveHighlight={profile.removeHighlight}
        onChangeMarginNote={profile.setMarginNote}
        onPracticeChapter={handlePracticeChapter}
        onOpenFigure={(figures, index) => setLightboxState({ figures, index })}
        onClose={() => setReaderUnit(null)}
      />

      {/* Zoomable Diagram Studio Lightbox */}
      <DiagramLightbox
        figures={lightboxState.figures}
        activeIndex={lightboxState.index}
        onChangeIndex={(nextIdx) =>
          setLightboxState((prev) => ({ ...prev, index: nextIdx }))
        }
        onClose={() => setLightboxState({ figures: [], index: null })}
      />

      {/* Fuzzy Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette
        open={searchOpen}
        catalog={CATALOG}
        onClose={() => setSearchOpen(false)}
        onSelectUnit={(cIdx, mIdx, uIdx) => {
          setActiveCourseIdx(cIdx);
          setActiveModuleIdx(mIdx);
          const ref = unitMap.get(getUnitId(cIdx, mIdx, uIdx));
          if (ref) handleOpenReader(ref);
        }}
        onSelectFigure={(cIdx, mIdx, fIdx) => {
          const course = CATALOG[cIdx];
          const mod = course?.modules[mIdx];
          if (!course || !mod) return;
          const figs = (mod.figures || []).map((figure, idx) => ({
            fid: `c${cIdx}-m${mIdx}-f${idx}`,
            courseIdx: cIdx,
            moduleIdx: mIdx,
            figIdx: idx,
            course,
            module: mod,
            figure,
          }));
          setLightboxState({ figures: figs, index: fIdx });
        }}
      />

      {/* Faculty Staffroom Access Modal */}
      <FacultyModal
        open={facultyModalOpen}
        onClose={() => setFacultyModalOpen(false)}
        onUnlock={handleUnlockFaculty}
      />
    </div>
  );
}
