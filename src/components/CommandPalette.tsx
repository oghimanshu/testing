import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Image as ImageIcon, Search, X } from 'lucide-react';
import type { CourseEntry, SearchResultItem } from '../types/portal';
import { searchCatalog } from '../utils/portalHelpers';

interface CommandPaletteProps {
  open: boolean;
  catalog: CourseEntry[];
  onClose: () => void;
  onSelectUnit: (courseIdx: number, moduleIdx: number, unitIdx: number, openPreview: boolean) => void;
  onSelectFigure: (courseIdx: number, moduleIdx: number, figIdx: number) => void;
}

const SUGGESTED_QUERIES = [
  'Elasticity',
  'Keynesian',
  'Comparative Advantage',
  'Money Multiplier',
  'Perfect Competition',
  'Offer Curves',
];

function highlightMatch(text: string, query: string) {
  const cleanQ = query.trim();
  if (!cleanQ) return text;
  const tokens = cleanQ
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!tokens.length) return text;
  const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded-xs bg-[#1D4ED8]/15 px-0.5 text-[#1D4ED8] dark:bg-[#60A5FA]/25 dark:text-[#93C5FD]"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function CommandPalette({
  open,
  catalog,
  onClose,
  onSelectUnit,
  onSelectFigure,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchCatalog(catalog, query, 16), [catalog, query]);

  useEffect(() => {
    if (open) {
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) =>
          results.length ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        handlePick(results[activeIdx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIdx]);

  if (!open) return null;

  const handlePick = (item: SearchResultItem) => {
    onClose();
    if (item.kind === 'unit' && item.unitIdx !== undefined) {
      onSelectUnit(item.courseIdx, item.moduleIdx, item.unitIdx, true);
    } else if (item.kind === 'figure' && item.figIdx !== undefined) {
      onSelectFigure(item.courseIdx, item.moduleIdx, item.figIdx);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search syllabus and diagrams"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 px-4 pt-16 sm:pt-24 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-modal flex max-h-[76vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input bar */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search
            className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any unit, syllabus heading, formula topic, or diagram..."
            className="w-full bg-transparent text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-slate-50 dark:placeholder:text-slate-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results or suggested queries */}
        <div className="flex-1 overflow-y-auto p-3">
          {!query.trim() ? (
            <div className="p-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Try a syllabus topic (typo-tolerant fuzzy search)
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
              <p className="mt-6 text-xs text-slate-400 dark:text-slate-500">
                Covers all 52 study units, full section outlines, and 79 diagrams across UG
                and PG Economics.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No syllabus topics matched “{query}”
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try broader economic terms such as inflation, tariffs, monopoly, or IS-LM.
              </p>
            </div>
          ) : (
            <ul role="listbox" className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {results.map((item, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <li key={`${item.kind}-${item.courseIdx}-${item.moduleIdx}-${item.unitIdx ?? item.figIdx}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => handlePick(item)}
                      className={`flex w-full items-start justify-between gap-4 rounded-lg px-3.5 py-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-100 dark:bg-slate-800/90'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 text-slate-400 dark:text-slate-500 shrink-0">
                          {item.kind === 'unit' ? (
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ImageIcon className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {item.breadcrumb}
                          </div>
                          <div className="mt-0.5 text-sm font-medium text-slate-950 dark:text-slate-100">
                            {highlightMatch(item.title, query)}
                          </div>
                          {item.matchedHeading && (
                            <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                              Section: {highlightMatch(item.matchedHeading, query)}
                            </div>
                          )}
                        </div>
                      </div>
                      <ArrowRight
                        className={`mt-1 h-4 w-4 shrink-0 transition-opacity ${
                          isSelected
                            ? 'text-[#1D4ED8] opacity-100 dark:text-[#60A5FA]'
                            : 'opacity-0'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
          <span>↑↓ Navigate · Enter to open · Esc to close</span>
          <span className="font-mono tabular-nums">
            {query.trim() ? `${results.length} matches` : 'Fuzzy Search Ready'}
          </span>
        </div>
      </div>
    </div>
  );
}
