import { ArrowRight, Check } from 'lucide-react';
import type { CourseEntry, OfflineChapterRecord } from '../types/portal';
import {
  cleanSubjectName,
  extractCourseCode,
  getUnitId,
} from '../utils/portalHelpers';

interface ProgrammeDirectoryProps {
  catalog: CourseEntry[];
  activeCourseIdx: number;
  completedUnits: Set<string>;
  offlineRecords: Record<string, OfflineChapterRecord>;
  onSelectCourse: (courseIdx: number) => void;
}

export function ProgrammeDirectory({
  catalog,
  activeCourseIdx,
  completedUnits,
  offlineRecords,
  onSelectCourse,
}: ProgrammeDirectoryProps) {
  return (
    <section
      id="programmes"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
            Curriculum Directory
          </p>
          <h2 className="mt-1 font-editorial text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
            Academic Programmes
          </h2>
        </div>
        <p className="max-w-md text-xs text-slate-600 sm:text-sm dark:text-slate-400">
          Choose your semester to jump straight into its chapters, offline downloads, and
          MCQs.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {catalog.map((course, cIdx) => {
          const isActive = cIdx === activeCourseIdx;
          const code = extractCourseCode(course.subject);
          const cleanTitle = cleanSubjectName(course.subject);
          const totalUnits = course.modules.reduce((s, m) => s + m.units.length, 0);
          const totalFigs = course.modules.reduce(
            (s, m) => s + (m.figures?.length || 0),
            0
          );

          let revised = 0;
          let savedOffline = 0;
          course.modules.forEach((m, mIdx) => {
            m.units.forEach((_, uIdx) => {
              const uid = getUnitId(cIdx, mIdx, uIdx);
              if (completedUnits.has(uid)) revised++;
              if (offlineRecords[uid]) savedOffline++;
            });
          });
          const pct = totalUnits > 0 ? Math.round((revised / totalUnits) * 100) : 0;

          return (
            <button
              key={`${course.className}-${course.semester}`}
              type="button"
              onClick={() => onSelectCourse(cIdx)}
              aria-pressed={isActive}
              className={`glass-card glass-card-interactive group flex flex-col justify-between rounded-2xl p-5 text-left cursor-pointer ${
                isActive
                  ? 'ring-2 ring-[#1D4ED8]/60 dark:ring-[#60A5FA]/60'
                  : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {course.className}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{course.semester}</span>
                    {code && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">{code}</span>
                      </>
                    )}
                  </div>
                  {isActive && (
                    <span className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Active
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 font-editorial text-xl font-semibold leading-snug text-slate-950 transition-colors group-hover:text-[#1D4ED8] dark:text-slate-50 dark:group-hover:text-[#60A5FA]">
                  {cleanTitle}
                </h3>

                <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
                  {course.desc}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-200/70 pt-3.5 dark:border-slate-700/60">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {totalUnits} units · {totalFigs} diagrams
                    {savedOffline > 0 ? ` · ${savedOffline} offline` : ''}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA]"
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        pct === 100
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : 'bg-[#1D4ED8] dark:bg-[#3B82F6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400 whitespace-nowrap shrink-0">
                    {revised}/{totalUnits} revised
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
