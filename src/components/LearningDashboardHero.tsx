import { useState } from 'react';
import { ArrowRight, BookOpen, Flame, HardDrive, PlayCircle, Target } from 'lucide-react';
import heroPlateImage from '../assets/images/economics_editorial_hero_1796542322574.jpg';
import type { FlattenedUnitRef, QuizMasteryState, StudyStreakState } from '../types/portal';
import { getCourseShortLabel } from '../utils/portalHelpers';

interface LearningDashboardHeroProps {
  totalUnits: number;
  completedCount: number;
  offlineCount: number;
  streak: StudyStreakState;
  quizMastery: QuizMasteryState;
  resumeUnits: FlattenedUnitRef[];
  onOpenReader: (unitRef: FlattenedUnitRef) => void;
  onGoToPractice: () => void;
  onGoToOffline: () => void;
}

const HERO_IMAGE_SRC = heroPlateImage;

export function LearningDashboardHero({
  totalUnits,
  completedCount,
  offlineCount,
  streak,
  quizMastery,
  resumeUnits,
  onOpenReader,
  onGoToPractice,
  onGoToOffline,
}: LearningDashboardHeroProps) {
  const [imgError, setImgError] = useState(false);

  const masteryPct = totalUnits > 0 ? Math.round((completedCount / totalUnits) * 100) : 0;
  const quizAccuracy =
    quizMastery.totalAnswered > 0
      ? Math.round((quizMastery.totalCorrect / quizMastery.totalAnswered) * 100)
      : 0;

  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 pb-6 sm:px-6 lg:px-8 lg:pt-10">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Left Focal Column */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                Undergraduate &amp; Postgraduate
                <span className="mx-2 opacity-50" aria-hidden="true">
                  ·
                </span>
                NEP-2020 Syllabus
                <span className="mx-2 opacity-50" aria-hidden="true">
                  ·
                </span>
                Offline Learning Studio
              </p>

              <h1 className="mt-3.5 font-editorial text-balance text-3xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl dark:text-slate-50">
                Study Economics offline, practice chapters, and master every curve.
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                Save full study guides directly inside the app without cluttering your
                phone, highlight key definitions with personal margin notes, and drill
                chapter MCQs with instant feedback.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#workspace"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Browse Chapters</span>
                </a>

                <button
                  type="button"
                  onClick={onGoToPractice}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300/80 bg-white/75 px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-white dark:border-slate-700 dark:bg-slate-800/75 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span>Practice MCQs</span>
                </button>
              </div>
            </div>

            {/* Continue Learning Strip */}
            {resumeUnits.length > 0 && (
              <div className="mt-7 border-t border-slate-200/70 pt-5 dark:border-slate-700/60">
                <div className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                  Continue Studying
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {resumeUnits.slice(0, 2).map((ref) => (
                    <button
                      key={ref.uid}
                      type="button"
                      onClick={() => onOpenReader(ref)}
                      className="glass-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:border-[#1D4ED8]/50 dark:hover:border-[#60A5FA]/50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {getCourseShortLabel(ref.course)}
                        </div>
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {ref.unit.title}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Editorial Artwork Plate */}
          <div className="lg:col-span-5">
            <figure className="flex h-full flex-col overflow-hidden rounded-xl border border-white/75 bg-white/70 shadow-sm dark:border-slate-700/60 dark:bg-slate-900/60">
              <div className="relative min-h-[220px] flex-1 bg-white">
                {!imgError ? (
                  <img
                    src={HERO_IMAGE_SRC}
                    alt="Classical supply and demand equilibrium curves and economic balance illustration"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover lg:absolute lg:inset-0"
                  />
                ) : (
                  <div className="flex h-full min-h-[220px] items-center justify-center bg-slate-100 p-6 text-xs text-slate-500">
                    Market Equilibrium &amp; Trade Foundations
                  </div>
                )}
              </div>
              <figcaption className="flex items-center justify-between gap-3 border-t border-slate-200/70 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-700/60 dark:text-slate-300">
                <span className="truncate font-serif italic">
                  Plate I: Market Equilibrium &amp; Trade
                </span>
                <span className="font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0">
                  {masteryPct}% complete
                </span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Full-Width 4-Column Learning Progress Ledger */}
        <div className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-200/70 pt-6 sm:grid-cols-4 dark:border-slate-700/60">
          <div className="pr-3 sm:border-r sm:border-slate-200/70 dark:sm:border-slate-700/60">
            <div className="flex items-center gap-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              <Flame className="h-5 w-5 text-amber-500 shrink-0" aria-hidden="true" />
              <span>{streak.currentStreak}d</span>
            </div>
            <div className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
              Study Streak
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Best: {streak.bestStreak} days
            </div>
          </div>

          <div className="sm:px-3 sm:border-r sm:border-slate-200/70 dark:sm:border-slate-700/60">
            <div className="font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              {completedCount}/{totalUnits}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
              Chapters Revised
            </div>
            <div className="mt-1.5 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#3B82F6]"
                style={{ width: `${masteryPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToPractice}
            className="text-left sm:px-3 sm:border-r sm:border-slate-200/70 hover:opacity-85 dark:sm:border-slate-700/60 cursor-pointer"
          >
            <div className="flex items-center gap-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              <Target className="h-5 w-5 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>{quizMastery.totalAnswered > 0 ? `${quizAccuracy}%` : '--'}</span>
            </div>
            <div className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
              MCQ Accuracy
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {quizMastery.totalAnswered} answered · Practice →
            </div>
          </button>

          <button
            type="button"
            onClick={onGoToOffline}
            className="text-left sm:pl-3 hover:opacity-85 cursor-pointer"
          >
            <div className="flex items-center gap-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums dark:text-slate-50">
              <HardDrive className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{offlineCount}</span>
            </div>
            <div className="mt-1 text-xs font-medium text-slate-800 dark:text-slate-200">
              Offline Vault
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Saved inside app →
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}
