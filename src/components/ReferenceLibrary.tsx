import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { BookItem, BookMapping, CourseEntry } from '../types/portal';

interface ReferenceLibraryProps {
  books: BookItem[];
  catalog: CourseEntry[];
  onJumpToMapping: (courseIdx: number, moduleIdx: number) => void;
}

const ACCESS_FILTERS = [
  'All',
  'Open Access',
  'Institutional Source',
  'Textbook Reference',
] as const;

export function ReferenceLibrary({
  books,
  catalog,
  onJumpToMapping,
}: ReferenceLibraryProps) {
  const [accessFilter, setAccessFilter] = useState<string>('All');
  const [courseClassFilter, setCourseClassFilter] = useState<string>('All');

  const classOptions = useMemo(() => {
    const names = Array.from(new Set(catalog.map((c) => c.className)));
    return ['All', ...names];
  }, [catalog]);

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      if (accessFilter !== 'All' && b.access !== accessFilter) return false;
      if (courseClassFilter !== 'All') {
        const hasMatch = b.mappings.some((m) => m.className === courseClassFilter);
        if (!hasMatch) return false;
      }
      return true;
    });
  }, [books, accessFilter, courseClassFilter]);

  const handleMappingClick = (mapping: BookMapping) => {
    const cIdx = catalog.findIndex(
      (c) => c.className === mapping.className && c.semester === mapping.semester
    );
    if (cIdx === -1) return;
    const modNumMatch = mapping.module.match(/\d+/);
    let mIdx = 0;
    if (modNumMatch) {
      const target = `module ${modNumMatch[0]}`;
      const found = catalog[cIdx].modules.findIndex((m) =>
        m.module.toLowerCase().startsWith(target)
      );
      if (found !== -1) mIdx = found;
    }
    onJumpToMapping(cIdx, mIdx);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Curated Bibliography · {books.length} Sources
            </p>
            <h1 className="mt-1.5 font-editorial text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl dark:text-slate-50">
              Textbooks &amp; Institutional Sources
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="book-class-filter"
              className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
            >
              Programme:
            </label>
            <select
              id="book-class-filter"
              value={courseClassFilter}
              onChange={(e) => setCourseClassFilter(e.target.value)}
              className="glass-inset min-h-10 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-200 dark:focus:border-[#60A5FA]"
            >
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls === 'All' ? 'All Programmes' : cls}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="glass-inset mt-6 flex items-center gap-1 overflow-x-auto rounded-xl p-1 no-scrollbar">
          {ACCESS_FILTERS.map((label) => {
            const count =
              label === 'All'
                ? books.length
                : books.filter((b) => b.access === label).length;
            const active = accessFilter === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setAccessFilter(label)}
                className={`min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredBooks.map((book) => (
          <article
            key={book.id}
            className="glass-card flex flex-col justify-between rounded-2xl p-5"
          >
            <div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={
                    book.access === 'Open Access'
                      ? 'font-medium text-emerald-700 dark:text-emerald-400'
                      : 'font-medium text-slate-700 dark:text-slate-300'
                  }
                >
                  {book.access}
                </span>
                {book.edition && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{book.edition}</span>
                  </>
                )}
                {book.year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{book.year}</span>
                  </>
                )}
              </div>

              <h2 className="mt-2.5 font-editorial text-lg font-semibold leading-snug text-slate-950 dark:text-slate-50">
                {book.title}
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {book.author}
                {book.publisher ? ` · ${book.publisher}` : ''}
              </p>

              {book.mappings.length > 0 && (
                <div className="mt-4 border-t border-slate-200/70 pt-3.5 dark:border-slate-700/60">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Syllabus Mappings
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {book.mappings.map((mp, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => handleMappingClick(mp)}
                          className="w-full rounded-lg px-2 py-1.5 text-left text-xs text-slate-700 transition-colors hover:bg-white/80 hover:text-[#1D4ED8] dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-[#60A5FA] cursor-pointer"
                        >
                          <span className="font-medium">
                            {mp.className} ({mp.semester.replace('Semester ', 'Sem ')},{' '}
                            {mp.module})
                          </span>
                          <span className="mx-1 text-slate-400">→</span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {mp.chapters}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-slate-200/70 pt-3.5 dark:border-slate-700/60">
              <a
                href={book.drive_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-[#60A5FA]"
              >
                <span>Open Reference Source</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
