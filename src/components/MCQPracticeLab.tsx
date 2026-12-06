import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import type {
  CourseEntry,
  FlattenedUnitRef,
  QuizMasteryState,
  QuizQuestionItem,
} from '../types/portal';
import { getCourseShortLabel, getUnitId } from '../utils/portalHelpers';

interface MCQPracticeLabProps {
  catalog: CourseEntry[];
  allUnits: FlattenedUnitRef[];
  allQuestions: QuizQuestionItem[];
  quizMastery: QuizMasteryState;
  initialScope?: { courseIdx: number; moduleIdx?: number; unitIdx?: number } | null;
  onRecordAnswer: (qKey: string, isCorrect: boolean, liveStreak: number) => void;
  onRecordExamAttempt: (attempt: {
    scopeLabel: string;
    score: number;
    total: number;
    durationSec: number;
  }) => void;
  onOpenReader: (unitRef: FlattenedUnitRef) => void;
}

type PracticeMode = 'live' | 'exam';

function formatClock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MCQPracticeLab({
  catalog,
  allUnits,
  allQuestions,
  quizMastery,
  initialScope,
  onRecordAnswer,
  onRecordExamAttempt,
  onOpenReader,
}: MCQPracticeLabProps) {
  const [courseFilter, setCourseFilter] = useState<number | 'all' | 'mistakes'>(
    initialScope ? initialScope.courseIdx : 0
  );
  const [moduleFilter, setModuleFilter] = useState<number | 'all'>(
    initialScope?.moduleIdx !== undefined ? initialScope.moduleIdx : 'all'
  );
  const [unitFilter, setUnitFilter] = useState<number | 'all'>(
    initialScope?.unitIdx !== undefined ? initialScope.unitIdx : 'all'
  );
  const [mode, setMode] = useState<PracticeMode>('live');

  // Active session state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [liveStreak, setLiveStreak] = useState(0);
  const [showConceptHint, setShowConceptHint] = useState(false);

  // Timed Exam Mode state
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examTotalSec, setExamTotalSec] = useState(0);

  // Sync incoming chapter deep-link scope
  useEffect(() => {
    if (!initialScope) return;
    setCourseFilter(initialScope.courseIdx);
    setModuleFilter(initialScope.moduleIdx !== undefined ? initialScope.moduleIdx : 'all');
    setUnitFilter(initialScope.unitIdx !== undefined ? initialScope.unitIdx : 'all');
    setMode('live');
    setCurrentIdx(0);
    setAnswers({});
    setExamStarted(false);
    setExamSubmitted(false);
    setShowConceptHint(false);
  }, [initialScope]);

  const unitMap = useMemo(() => {
    const map = new Map<string, FlattenedUnitRef>();
    allUnits.forEach((u) => map.set(u.uid, u));
    return map;
  }, [allUnits]);

  const mistakeSet = useMemo(
    () => new Set(quizMastery.mistakeKeys),
    [quizMastery.mistakeKeys]
  );

  const deck = useMemo(() => {
    if (courseFilter === 'mistakes') {
      return allQuestions.filter((q) => mistakeSet.has(q.qKey));
    }
    return allQuestions.filter((q) => {
      if (courseFilter !== 'all' && q.courseIdx !== courseFilter) return false;
      if (moduleFilter !== 'all' && q.moduleIdx !== moduleFilter) return false;
      if (unitFilter !== 'all' && q.unitIdx !== unitFilter) return false;
      return true;
    });
  }, [allQuestions, courseFilter, moduleFilter, unitFilter, mistakeSet]);

  const scopeLabel = useMemo(() => {
    if (courseFilter === 'mistakes') return 'Mistakes Review Deck';
    if (courseFilter === 'all') return 'All Programmes Combined';
    const c = catalog[courseFilter];
    if (!c) return 'Selected Programme';
    if (moduleFilter === 'all') return getCourseShortLabel(c);
    const m = c.modules[moduleFilter];
    if (!m) return getCourseShortLabel(c);
    if (unitFilter === 'all') return `${getCourseShortLabel(c)} · ${m.module.split(' - ')[0]}`;
    const u = m.units[unitFilter];
    return u ? u.title : m.module;
  }, [catalog, courseFilter, moduleFilter, unitFilter]);

  const resetSession = (nextMode: PracticeMode = mode) => {
    setCurrentIdx(0);
    setAnswers({});
    setLiveStreak(0);
    setShowConceptHint(false);
    setExamStarted(false);
    setExamSubmitted(false);
    setMode(nextMode);
  };

  // Exam countdown timer
  useEffect(() => {
    if (mode !== 'exam' || !examStarted || examSubmitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, examStarted, examSubmitted]);

  // Auto-submit exam on timeout
  useEffect(() => {
    if (mode === 'exam' && examStarted && !examSubmitted && secondsLeft === 0 && examTotalSec > 0) {
      finishExam();
    }
  }, [secondsLeft, mode, examStarted, examSubmitted, examTotalSec]);

  const currentQuestion = deck[currentIdx] || null;
  const activeCourse =
    typeof courseFilter === 'number' ? catalog[courseFilter] : null;
  const activeModule =
    activeCourse && typeof moduleFilter === 'number'
      ? activeCourse.modules[moduleFilter]
      : null;

  const sessionAnsweredCount = deck.reduce(
    (sum, q) => (answers[q.qKey] !== undefined ? sum + 1 : sum),
    0
  );
  const sessionCorrectCount = deck.reduce(
    (sum, q) => (answers[q.qKey] === q.answer ? sum + 1 : sum),
    0
  );
  const liveAccuracy =
    sessionAnsweredCount > 0
      ? Math.round((sessionCorrectCount / sessionAnsweredCount) * 100)
      : 0;

  const startExam = () => {
    const duration = Math.max(120, deck.length * 60);
    setAnswers({});
    setCurrentIdx(0);
    setExamTotalSec(duration);
    setSecondsLeft(duration);
    setExamStarted(true);
    setExamSubmitted(false);
  };

  const finishExam = () => {
    if (examSubmitted) return;
    setExamSubmitted(true);
    let score = 0;
    let streakRun = 0;
    for (const q of deck) {
      const chosen = answers[q.qKey];
      const ok = chosen === q.answer;
      if (ok) {
        score++;
        streakRun++;
      } else {
        streakRun = 0;
      }
      if (chosen !== undefined) {
        onRecordAnswer(q.qKey, ok, streakRun);
      }
    }
    onRecordExamAttempt({
      scopeLabel,
      score,
      total: deck.length,
      durationSec: Math.max(1, examTotalSec - secondsLeft),
    });
  };

  const handleSelectOption = (q: QuizQuestionItem, optionIdx: number) => {
    if (mode === 'live') {
      if (answers[q.qKey] !== undefined) return;
      const isRight = optionIdx === q.answer;
      const nextStreak = isRight ? liveStreak + 1 : 0;
      setAnswers((prev) => ({ ...prev, [q.qKey]: optionIdx }));
      setLiveStreak(nextStreak);
      onRecordAnswer(q.qKey, isRight, nextStreak);
    } else {
      if (examSubmitted) return;
      setAnswers((prev) => ({ ...prev, [q.qKey]: optionIdx }));
    }
  };

  const openUnitReaderByUid = (uid: string) => {
    const ref = unitMap.get(uid);
    if (ref) onOpenReader(ref);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Scope Controls Panel */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Active Recall Engine · {allQuestions.length} Syllabus MCQs
            </p>
            <h1 className="mt-1.5 font-editorial text-balance text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl dark:text-slate-50">
              Chapter MCQ Practice &amp; Exam Lab
            </h1>
          </div>

          {/* Mode Toggle */}
          <div className="glass-inset flex items-center gap-1 self-start rounded-xl p-1 lg:self-auto">
            <button
              type="button"
              onClick={() => resetSession('live')}
              className={`min-h-9 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'live'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Live Feedback Practice
            </button>
            <button
              type="button"
              onClick={() => resetSession('exam')}
              className={`min-h-9 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'exam'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Timed Exam Mode
            </button>
          </div>
        </div>

        {/* Programme, Module & Chapter Selectors */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label
              htmlFor="mcq-course"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Programme / Deck
            </label>
            <select
              id="mcq-course"
              value={String(courseFilter)}
              onChange={(e) => {
                const v = e.target.value;
                setCourseFilter(
                  v === 'all' || v === 'mistakes' ? v : Number(v)
                );
                setModuleFilter('all');
                setUnitFilter('all');
                resetSession(mode);
              }}
              className="glass-inset mt-1.5 w-full min-h-10 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100"
            >
              <option value="all">All Programmes ({allQuestions.length} MCQs)</option>
              <option value="mistakes">
                Mistakes Review ({quizMastery.mistakeKeys.length} to retry)
              </option>
              {catalog.map((c, idx) => (
                <option key={`${c.className}-${c.semester}`} value={idx}>
                  {getCourseShortLabel(c)} — {c.subject.split('(')[0].trim()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="mcq-module"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Module
            </label>
            <select
              id="mcq-module"
              disabled={!activeCourse}
              value={String(moduleFilter)}
              onChange={(e) => {
                const v = e.target.value;
                setModuleFilter(v === 'all' ? 'all' : Number(v));
                setUnitFilter('all');
                resetSession(mode);
              }}
              className="glass-inset mt-1.5 w-full min-h-10 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 disabled:opacity-50 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100"
            >
              <option value="all">All Modules in Programme</option>
              {activeCourse?.modules.map((m, idx) => (
                <option key={m.module} value={idx}>
                  {m.module}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="mcq-unit"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Chapter / Unit
            </label>
            <select
              id="mcq-unit"
              disabled={!activeModule}
              value={String(unitFilter)}
              onChange={(e) => {
                const v = e.target.value;
                setUnitFilter(v === 'all' ? 'all' : Number(v));
                resetSession(mode);
              }}
              className="glass-inset mt-1.5 w-full min-h-10 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 disabled:opacity-50 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100"
            >
              <option value="all">All Chapters in Module</option>
              {activeModule?.units.map((u, idx) => (
                <option key={getUnitId(courseFilter as number, moduleFilter as number, idx)} value={idx}>
                  {u.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Telemetry HUD Strip (zero-pill tabular metrics) */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200/70 pt-5 sm:grid-cols-4 dark:border-slate-700/60">
          <div>
            <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              {deck.length}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Questions in Scope
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-mono text-xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              <Target className="h-4 w-4 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>{liveAccuracy}%</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Session Accuracy ({sessionCorrectCount}/{sessionAnsweredCount})
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-mono text-xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{liveStreak}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Live Answer Streak (Best {quizMastery.bestQuizStreak})
            </div>
          </div>
          <div>
            <div className="font-mono text-xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              {quizMastery.correctKeys.length}/{allQuestions.length}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Syllabus Mastered
            </div>
          </div>
        </div>
      </div>

      {/* Main Arena Stage */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {deck.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center">
              <CheckCircle2
                className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <h2 className="mt-3 font-editorial text-xl font-semibold text-slate-950 dark:text-slate-50">
                {courseFilter === 'mistakes'
                  ? 'Zero pending mistakes to review'
                  : 'No MCQs available in this selection'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {courseFilter === 'mistakes'
                  ? 'Every previously missed question has been mastered. Pick a course module to practice new chapters.'
                  : 'Choose a broader module or programme above to begin practicing.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCourseFilter(0);
                  setModuleFilter('all');
                  setUnitFilter('all');
                }}
                className="mt-5 min-h-10 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                Practice FYBCom Sem II
              </button>
            </div>
          ) : mode === 'exam' && !examStarted ? (
            /* Timed Exam Briefing Screen */
            <div className="glass-panel rounded-2xl p-7 sm:p-8">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Timed NEP-2020 Internal Assessment Simulation
              </p>
              <h2 className="mt-1.5 font-editorial text-2xl font-semibold text-slate-950 dark:text-slate-50">
                {scopeLabel}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Answer all <strong className="font-semibold">{deck.length} questions</strong>{' '}
                within{' '}
                <strong className="font-mono font-semibold">
                  {formatClock(Math.max(120, deck.length * 60))}
                </strong>
                . Correct answers stay hidden until you submit, then you will receive a full
                question-by-question breakdown with direct links to weak chapters.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={startExam}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>Start Timed Exam</span>
                </button>
                <button
                  type="button"
                  onClick={() => resetSession('live')}
                  className="min-h-11 rounded-lg border border-slate-300/70 bg-white/70 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 cursor-pointer"
                >
                  Switch to Live Feedback Mode
                </button>
              </div>
            </div>
          ) : mode === 'exam' && examSubmitted ? (
            /* Timed Exam Scorecard & Breakdown */
            <div className="space-y-6">
              <div className="glass-panel rounded-2xl p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Exam Complete · {scopeLabel}
                    </p>
                    <h2 className="mt-1 font-editorial text-3xl font-semibold text-slate-950 dark:text-slate-50">
                      {sessionCorrectCount} / {deck.length} Correct (
                      {Math.round((sessionCorrectCount / deck.length) * 100)}%)
                    </h2>
                    <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Time taken: {formatClock(Math.max(1, examTotalSec - secondsLeft))}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startExam}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retake Exam</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {deck.map((q, idx) => {
                  const chosen = answers[q.qKey];
                  const isRight = chosen === q.answer;
                  return (
                    <div key={q.qKey} className="glass-card rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-slate-950 dark:text-slate-100">
                          <span className="mr-2 font-mono text-xs text-slate-500">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          {q.question}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isRight
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {isRight ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Correct
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              {chosen === undefined ? 'Unanswered' : 'Incorrect'}
                            </>
                          )}
                        </span>
                      </div>

                      <div className="mt-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        {chosen !== undefined && !isRight && (
                          <p className="text-red-700 dark:text-red-400">
                            Your answer: {'ABCD'[chosen]}. {q.options[chosen]}
                          </p>
                        )}
                        <p className="font-medium text-emerald-800 dark:text-emerald-300">
                          Correct answer: {'ABCD'[q.answer]}. {q.options[q.answer]}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs text-slate-500 dark:border-slate-700/50 dark:text-slate-400">
                        <span className="truncate">{q.unitTitle}</span>
                        <button
                          type="button"
                          onClick={() => openUnitReaderByUid(q.uid)}
                          className="font-semibold text-[#1D4ED8] hover:underline dark:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Review Chapter
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Active Question Card (Live Feedback OR Active Exam) */
            currentQuestion && (
              <div className="glass-panel rounded-2xl p-6 sm:p-8">
                {/* Progress & Timer Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      Question {currentIdx + 1} of {deck.length}
                    </span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>{currentQuestion.courseLabel}</span>
                  </div>

                  {mode === 'exam' ? (
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      <Clock className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>{formatClock(secondsLeft)}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => resetSession('live')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Session</span>
                    </button>
                  )}
                </div>

                {/* Live Progress Bar */}
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-[#1D4ED8] transition-all duration-200 dark:bg-[#3B82F6]"
                    style={{
                      width: `${Math.round(((currentIdx + 1) / deck.length) * 100)}%`,
                    }}
                  />
                </div>

                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  {currentQuestion.unitTitle}
                </p>

                <h2 className="mt-2 font-editorial text-xl font-semibold leading-snug text-slate-950 sm:text-2xl dark:text-slate-50">
                  {currentQuestion.question}
                </h2>

                {/* Options */}
                <div className="mt-6 space-y-2.5">
                  {currentQuestion.options.map((opt, oi) => {
                    const chosen = answers[currentQuestion.qKey];
                    const hasAnswered = chosen !== undefined;
                    const isSelected = chosen === oi;
                    const letter = 'ABCD'[oi] || String(oi + 1);

                    let optionStyle =
                      'border-slate-200/90 bg-white/75 text-slate-800 hover:border-[#1D4ED8]/60 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/60 dark:text-slate-100 dark:hover:border-[#60A5FA]/60';

                    if (mode === 'live' && hasAnswered) {
                      if (oi === currentQuestion.answer) {
                        optionStyle =
                          'border-emerald-600 bg-emerald-500/15 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
                      } else if (isSelected) {
                        optionStyle =
                          'border-red-500 bg-red-500/15 text-red-950 dark:border-red-500 dark:bg-red-950/60 dark:text-red-100';
                      } else {
                        optionStyle =
                          'border-slate-200/60 bg-white/35 text-slate-400 dark:border-slate-800 dark:bg-slate-900/30 dark:text-slate-500';
                      }
                    } else if (mode === 'exam' && isSelected) {
                      optionStyle =
                        'border-[#1D4ED8] bg-[#1D4ED8]/12 text-slate-950 ring-1 ring-[#1D4ED8]/30 dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-white';
                    }

                    return (
                      <button
                        key={oi}
                        type="button"
                        disabled={mode === 'live' && hasAnswered}
                        onClick={() => handleSelectOption(currentQuestion, oi)}
                        className={`flex min-h-12 w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-relaxed transition-colors ${optionStyle} ${
                          mode === 'live' && hasAnswered
                            ? 'cursor-default'
                            : 'cursor-pointer'
                        }`}
                      >
                        <span className="mt-0.5 font-mono text-xs font-semibold shrink-0">
                          {letter}.
                        </span>
                        <span className="flex-1">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Instant Live Feedback Banner */}
                {mode === 'live' && answers[currentQuestion.qKey] !== undefined && (
                  <div
                    className={`mt-5 rounded-xl border p-4 ${
                      answers[currentQuestion.qKey] === currentQuestion.answer
                        ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-950 dark:border-emerald-500/40 dark:text-emerald-100'
                        : 'border-red-500/40 bg-red-500/10 text-red-950 dark:border-red-500/40 dark:text-red-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        {answers[currentQuestion.qKey] === currentQuestion.answer ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span>
                              Correct! {liveStreak >= 2 ? `${liveStreak} in a row.` : ''}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                            <span>
                              Incorrect — Correct option is {'ABCD'[currentQuestion.answer]}:{' '}
                              {currentQuestion.options[currentQuestion.answer]}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openUnitReaderByUid(currentQuestion.uid)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-[#93C5FD] cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Read Chapter Notes</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Chapter Concept & Formula Hint Drawer (Live Mode) */}
                {mode === 'live' &&
                  (currentQuestion.formulas.length > 0 ||
                    currentQuestion.concepts.length > 0) && (
                    <div className="mt-4">
                      <button
                        type="button"
                        onClick={() => setShowConceptHint((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] dark:text-slate-400 dark:hover:text-[#60A5FA] cursor-pointer"
                      >
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {showConceptHint
                            ? 'Hide Chapter Reference Hint'
                            : 'Show Chapter Formula & Concept Hint'}
                        </span>
                      </button>

                      {showConceptHint && (
                        <div className="glass-inset mt-3 space-y-2.5 rounded-xl p-4 text-xs">
                          {currentQuestion.formulas.slice(0, 3).map((f, idx) => (
                            <div key={idx}>
                              <code className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {f.eq}
                              </code>
                              {f.note && (
                                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                                  {f.note}
                                </p>
                              )}
                            </div>
                          ))}
                          {currentQuestion.concepts.slice(0, 3).map((c, idx) => (
                            <p key={idx} className="text-slate-700 dark:text-slate-300">
                              {c.term && (
                                <strong className="font-mono text-slate-900 dark:text-slate-100">
                                  {c.term}:{' '}
                                </strong>
                              )}
                              {c.def}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                {/* Bottom Question Navigation */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-5 dark:border-slate-700/60">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => {
                      setCurrentIdx((i) => Math.max(0, i - 1));
                      setShowConceptHint(false);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300/70 bg-white/70 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-white disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  {mode === 'exam' && currentIdx === deck.length - 1 ? (
                    <button
                      type="button"
                      onClick={finishExam}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
                    >
                      <span>
                        Submit Exam ({sessionAnsweredCount}/{deck.length})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={currentIdx >= deck.length - 1}
                      onClick={() => {
                        setCurrentIdx((i) => Math.min(deck.length - 1, i + 1));
                        setShowConceptHint(false);
                      }}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-40 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>

        {/* Right Sidebar: Question Navigator & Recent Exam History */}
        <aside className="space-y-5 lg:col-span-4">
          {deck.length > 0 && (mode === 'live' || (examStarted && !examSubmitted)) && (
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                  Question Navigator
                </h3>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {sessionAnsweredCount}/{deck.length} done
                </span>
              </div>

              <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-6">
                {deck.map((q, idx) => {
                  const ans = answers[q.qKey];
                  const isCurrent = idx === currentIdx;
                  let cls =
                    'border-slate-200/80 bg-white/70 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300';
                  if (ans !== undefined) {
                    if (mode === 'live') {
                      cls =
                        ans === q.answer
                          ? 'border-emerald-600/60 bg-emerald-500/20 text-emerald-900 dark:text-emerald-200'
                          : 'border-red-500/60 bg-red-500/20 text-red-900 dark:text-red-200';
                    } else {
                      cls =
                        'border-[#1D4ED8]/60 bg-[#1D4ED8]/15 text-[#1D4ED8] dark:text-[#93C5FD]';
                    }
                  }
                  return (
                    <button
                      key={q.qKey}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setShowConceptHint(false);
                      }}
                      className={`h-9 rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${cls} ${
                        isCurrent ? 'ring-2 ring-[#1D4ED8] dark:ring-[#60A5FA]' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {mode === 'exam' && (
                <button
                  type="button"
                  onClick={finishExam}
                  className="mt-4 w-full min-h-10 rounded-lg border border-[#1D4ED8]/40 bg-[#1D4ED8]/10 text-xs font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8]/15 dark:border-[#60A5FA]/40 dark:text-[#93C5FD] cursor-pointer"
                >
                  Finish &amp; Grade Exam
                </button>
              )}
            </div>
          )}

          {/* Recent Exam History */}
          <div className="glass-card rounded-2xl p-5">
            <h3 className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
              Recent Exam Attempts
            </h3>
            {quizMastery.attempts.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Complete a Timed Exam to log your score history and track exam readiness.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200/70 dark:divide-slate-700/60">
                {quizMastery.attempts.slice(0, 5).map((att) => {
                  const pct = att.total ? Math.round((att.score / att.total) * 100) : 0;
                  return (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {att.scopeLabel}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {formatClock(att.durationSec)}
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100 whitespace-nowrap shrink-0">
                        {att.score}/{att.total} ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
