import { useMemo, useState } from 'react';
import { Maximize2, Search } from 'lucide-react';
import type { CourseEntry, FlattenedFigureRef } from '../types/portal';
import { getCourseShortLabel, resolveAssetUrl } from '../utils/portalHelpers';

interface DiagramAtlasProps {
  catalog: CourseEntry[];
  allFigures: FlattenedFigureRef[];
  onOpenLightbox: (figures: FlattenedFigureRef[], index: number) => void;
}

export function DiagramAtlas({
  catalog,
  allFigures,
  onOpenLightbox,
}: DiagramAtlasProps) {
  const [courseFilter, setCourseFilter] = useState<number | 'all'>('all');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFigures.filter((item) => {
      if (courseFilter !== 'all' && item.courseIdx !== courseFilter) return false;
      if (!q) return true;
      const hay = `${item.figure.title} ${item.figure.caption || ''} ${item.figure.unitTitle || ''} ${item.module.module} ${item.course.className}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allFigures, courseFilter, query]);

  const visible =
    showAll || query.trim() || courseFilter !== 'all'
      ? filtered
      : filtered.slice(0, 12);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Visual Compendium · {allFigures.length} High-Contrast Plates
            </p>
            <h1 className="mt-1.5 font-editorial text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl dark:text-slate-50">
              Economic Diagram Studio
            </h1>
          </div>

          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter diagrams (PPF, IS-LM, Offer Curve)..."
              aria-label="Filter economic diagrams"
              className="glass-inset w-full rounded-xl py-2 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100 dark:focus:border-[#60A5FA]"
            />
          </div>
        </div>

        <div className="glass-inset mt-6 flex items-center gap-1 overflow-x-auto rounded-xl p-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCourseFilter('all')}
            className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              courseFilter === 'all'
                ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            All Programmes ({allFigures.length})
          </button>
          {catalog.map((course, idx) => {
            const count = allFigures.filter((f) => f.courseIdx === idx).length;
            return (
              <button
                key={`${course.className}-${course.semester}`}
                type="button"
                onClick={() => setCourseFilter(idx)}
                className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  courseFilter === idx
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {getCourseShortLabel(course)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card mt-8 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No diagrams matched “{query}”
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCourseFilter('all');
            }}
            className="mt-3 text-xs font-medium text-[#1D4ED8] hover:underline dark:text-[#60A5FA] cursor-pointer"
          >
            Reset diagram filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visible.map((item, idx) => (
              <button
                key={item.fid}
                type="button"
                onClick={() => onOpenLightbox(filtered, idx)}
                className="glass-card glass-card-interactive group flex flex-col overflow-hidden rounded-2xl text-left cursor-pointer"
              >
                {/* Solid white plate preserves crisp black-ink graph readability in dark glass mode */}
                <div className="relative flex h-44 items-center justify-center bg-white p-3.5">
                  {!failedMap[item.fid] ? (
                    <img
                      src={resolveAssetUrl(item.figure.url)}
                      alt={item.figure.caption || item.figure.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedMap((prev) => ({ ...prev, [item.fid]: true }))
                      }
                      className="max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center text-xs text-slate-400">
                      <span>Diagram plate</span>
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 bottom-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-900/75 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between border-t border-slate-200/70 p-4 dark:border-slate-700/60">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {getCourseShortLabel(item.course)}
                    </div>
                    <h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-900 group-hover:text-[#1D4ED8] dark:text-slate-100 dark:group-hover:text-[#60A5FA]">
                      {item.figure.title}
                    </h3>
                  </div>
                  {item.figure.unitTitle && (
                    <p className="mt-2 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {item.figure.unitTitle}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>

          {!query.trim() && courseFilter === 'all' && filtered.length > 12 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="glass-card min-h-10 rounded-xl px-5 py-2 text-xs font-medium text-slate-800 hover:border-[#1D4ED8]/50 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAll
                  ? 'Show Featured Diagrams (12)'
                  : `Browse All ${filtered.length} Diagrams`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
