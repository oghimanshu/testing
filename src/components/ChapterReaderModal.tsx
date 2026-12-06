import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Highlighter,
  Image as ImageIcon,
  Loader2,
  NotebookPen,
  PlayCircle,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  FlattenedFigureRef,
  FlattenedUnitRef,
  HighlightColor,
  OfflineChapterRecord,
  UnitHighlight,
} from '../types/portal';
import {
  fetchAndConvertDocx,
  formatBytes,
  getCachedDiagramUrl,
  getOfflineChapter,
  renderKatexInHtml,
} from '../services/offlineVault';
import {
  cleanInvisibleChars,
  formatFileSize,
  getCourseShortLabel,
  isMetadataBannerText,
  resolveAssetUrl,
} from '../utils/portalHelpers';

interface ChapterReaderModalProps {
  unitRef: FlattenedUnitRef | null;
  offlineRecord: OfflineChapterRecord | null;
  downloadProgress?: number;
  isCompleted: boolean;
  isBookmarked: boolean;
  facultyUnlocked: boolean;
  highlights: UnitHighlight[];
  marginNote: string;
  onSaveOffline: (unitRef: FlattenedUnitRef) => void;
  onRemoveOffline: (uid: string) => void;
  onToggleComplete: (uid: string) => void;
  onToggleBookmark: (uid: string) => void;
  onAddHighlight: (uid: string, quote: string, color: HighlightColor) => void;
  onRemoveHighlight: (uid: string, id: string) => void;
  onChangeMarginNote: (uid: string, text: string) => void;
  onPracticeChapter: (unitRef: FlattenedUnitRef) => void;
  onOpenFigure: (figures: FlattenedFigureRef[], index: number) => void;
  onClose: () => void;
}

function applyHighlightsToHtml(html: string, highlights: UnitHighlight[]): string {
  if (!html || !highlights.length) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const hl of highlights) {
    const target = hl.quote.trim();
    if (target.length < 3) continue;
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const matches: Text[] = [];
    let node = walker.nextNode();
    while (node) {
      if (node.nodeValue && node.nodeValue.includes(target)) {
        matches.push(node as Text);
        break;
      }
      node = walker.nextNode();
    }
    for (const textNode of matches) {
      const val = textNode.nodeValue || '';
      const idx = val.indexOf(target);
      if (idx === -1) continue;
      const before = doc.createTextNode(val.slice(0, idx));
      const mark = doc.createElement('mark');
      mark.className = `econ-hl-${hl.color}`;
      mark.textContent = target;
      const after = doc.createTextNode(val.slice(idx + target.length));
      const frag = doc.createDocumentFragment();
      frag.append(before, mark, after);
      textNode.parentNode?.replaceChild(frag, textNode);
    }
  }
  return doc.body.innerHTML;
}

export function ChapterReaderModal({
  unitRef,
  offlineRecord,
  downloadProgress,
  isCompleted,
  isBookmarked,
  facultyUnlocked,
  highlights,
  marginNote,
  onSaveOffline,
  onRemoveOffline,
  onToggleComplete,
  onToggleBookmark,
  onAddHighlight,
  onRemoveHighlight,
  onChangeMarginNote,
  onPracticeChapter,
  onOpenFigure,
  onClose,
}: ChapterReaderModalProps) {
  const [readerTab, setReaderTab] = useState<'document' | 'summary'>('document');
  const [showNotesPanel, setShowNotesPanel] = useState(true);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docHtml, setDocHtml] = useState<string>('');
  const [docSource, setDocSource] = useState<'full-docx' | 'structured-fallback'>('full-docx');
  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [cachedFigUrls, setCachedFigUrls] = useState<Record<string, string>>({});
  const proseRef = useRef<HTMLDivElement>(null);

  const relatedFigures: FlattenedFigureRef[] = useMemo(() => {
    if (!unitRef) return [];
    const { course, module, unit, courseIdx, moduleIdx } = unitRef;
    const unitPrefix = unit.title.split(' - ')[0].trim().toLowerCase();
    return (module.figures || [])
      .map((figure, figIdx) => ({
        fid: `c${courseIdx}-m${moduleIdx}-f${figIdx}`,
        courseIdx,
        moduleIdx,
        figIdx,
        course,
        module,
        figure,
      }))
      .filter((item) => {
        const ut = (item.figure.unitTitle || '').toLowerCase();
        return ut === unit.title.toLowerCase() || (unitPrefix && ut.startsWith(unitPrefix));
      });
  }, [unitRef]);

  useEffect(() => {
    if (!unitRef) return;
    let cancelled = false;
    setSelectedQuote('');
    setReaderTab('document');

    const load = async () => {
      // Instant load from IndexedDB vault if already saved offline
      if (offlineRecord) {
        setDocHtml(offlineRecord.htmlContent);
        setDocSource(offlineRecord.sourceMode);
        setLoadingDoc(false);
        return;
      }
      const stored = await getOfflineChapter(unitRef.uid);
      if (cancelled) return;
      if (stored) {
        setDocHtml(stored.htmlContent);
        setDocSource(stored.sourceMode);
        setLoadingDoc(false);
        return;
      }
      setLoadingDoc(true);
      const live = await fetchAndConvertDocx(unitRef);
      if (cancelled) return;
      setDocHtml(live.htmlContent);
      setDocSource(live.sourceMode);
      setLoadingDoc(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [unitRef?.uid, offlineRecord?.downloadedAt]);

  // Resolve offline-cached diagram blobs if available
  useEffect(() => {
    let active = true;
    const objectUrls: string[] = [];
    const hydrate = async () => {
      const next: Record<string, string> = {};
      for (const item of relatedFigures) {
        const objUrl = await getCachedDiagramUrl(item.figure.url);
        if (objUrl) {
          objectUrls.push(objUrl);
          next[item.fid] = objUrl;
        }
      }
      if (active) setCachedFigUrls(next);
    };
    hydrate();
    return () => {
      active = false;
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [relatedFigures]);

  useEffect(() => {
    if (!unitRef) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [unitRef, onClose]);

  const highlightedHtml = useMemo(
    () => renderKatexInHtml(applyHighlightsToHtml(docHtml, highlights)),
    [docHtml, highlights]
  );

  if (!unitRef) return null;

  const { unit, course, module, uid } = unitRef;
  const preview = unit.preview;
  const hasNarrativeIntuition =
    preview?.intuition && !isMetadataBannerText(preview.intuition);
  const concepts = (preview?.concepts || [])
    .map((c) => ({
      term: cleanInvisibleChars(c.term),
      def: cleanInvisibleChars(c.def),
    }))
    .filter((c) => c.term || c.def);
  const formulas = (preview?.formulas || [])
    .map((f) => ({
      eq: cleanInvisibleChars(f.eq),
      note: cleanInvisibleChars(f.note),
    }))
    .filter((f) => f.eq);
  const quizCount = (preview?.quiz || []).filter(
    (q) => cleanInvisibleChars(q.q).length > 0
  ).length;
  const isDownloading =
    downloadProgress !== undefined && downloadProgress > 0 && downloadProgress < 100;

  const handleMouseUpSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectedQuote('');
      return;
    }
    const text = sel.toString().trim();
    if (
      text.length >= 4 &&
      text.length <= 280 &&
      proseRef.current?.contains(sel.anchorNode)
    ) {
      setSelectedQuote(text);
    } else {
      setSelectedQuote('');
    }
  };

  const commitHighlight = (color: HighlightColor) => {
    if (!selectedQuote) return;
    onAddHighlight(uid, selectedQuote, color);
    setSelectedQuote('');
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chapter-reader-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        className="glass-modal flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Reader Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 px-4 py-3.5 sm:px-6 dark:border-slate-700/60">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {getCourseShortLabel(course)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{module.module.split(' - ')[0]}</span>
              {offlineRecord && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved Offline ({formatBytes(offlineRecord.byteSize)})
                  </span>
                </>
              )}
            </div>
            <h2
              id="chapter-reader-title"
              className="mt-0.5 truncate font-editorial text-lg font-semibold text-slate-950 sm:text-xl dark:text-slate-50"
            >
              {unit.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* YouTube-style Save Offline inside App button */}
            {offlineRecord ? (
              <button
                type="button"
                onClick={() => onRemoveOffline(uid)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
                title="Remove from in-app offline vault"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved in App</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => onSaveOffline(unitRef)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{downloadProgress}%</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Offline</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleComplete(uid)}
              aria-pressed={isCompleted}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCompleted
                  ? 'border-emerald-600/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-300/70 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
              }`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isCompleted ? 'Revised' : 'Mark Revised'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(uid)}
              aria-pressed={isBookmarked}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark chapter'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:border-[#60A5FA] dark:text-[#93C5FD]'
                  : 'border-slate-300/70 bg-white/60 text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => setShowNotesPanel((v) => !v)}
              aria-pressed={showNotesPanel}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showNotesPanel
                  ? 'border-[#1D4ED8]/50 bg-[#1D4ED8]/10 text-[#1D4ED8] dark:border-[#60A5FA]/50 dark:text-[#93C5FD]'
                  : 'border-slate-300/70 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
              }`}
            >
              <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Notes ({highlights.length})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close chapter reader"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300/70 bg-white/60 text-slate-600 hover:bg-white hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Sub-bar: Reader Tabs + Highlight Selection Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 bg-white/40 px-4 py-2 sm:px-6 dark:border-slate-700/50 dark:bg-slate-900/40">
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/60 p-0.5 dark:bg-slate-800/70">
            <button
              type="button"
              onClick={() => setReaderTab('document')}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                readerTab === 'document'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Full Chapter Notes
            </button>
            <button
              type="button"
              onClick={() => setReaderTab('summary')}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                readerTab === 'summary'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Formulas &amp; Diagrams ({relatedFigures.length})
            </button>
          </div>

          {/* Selection-to-highlight quick bar */}
          {selectedQuote ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#1D4ED8]/30 bg-white/90 px-3 py-1 text-xs shadow-sm dark:border-[#60A5FA]/30 dark:bg-slate-800">
              <Highlighter className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
              <span className="text-slate-700 dark:text-slate-200">Highlight selection:</span>
              <button
                type="button"
                onClick={() => commitHighlight('gold')}
                className="rounded px-2 py-0.5 font-medium bg-amber-300/70 text-slate-900 hover:bg-amber-300 cursor-pointer"
              >
                Gold
              </button>
              <button
                type="button"
                onClick={() => commitHighlight('azure')}
                className="rounded px-2 py-0.5 font-medium bg-sky-300/70 text-slate-900 hover:bg-sky-300 cursor-pointer"
              >
                Azure
              </button>
              <button
                type="button"
                onClick={() => commitHighlight('mint')}
                className="rounded px-2 py-0.5 font-medium bg-emerald-300/70 text-slate-900 hover:bg-emerald-300 cursor-pointer"
              >
                Mint
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="hidden md:inline">
                Select any sentence below to highlight it
              </span>
              {quizCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPracticeChapter(unitRef);
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] hover:underline dark:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Practice {quizCount} Chapter MCQs</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Main Body: Split Reader + Personal Margin Notes & Highlights Drawer */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Primary Reading Column */}
          <div
            className={`min-h-0 overflow-y-auto px-5 py-6 sm:px-8 ${
              showNotesPanel ? 'lg:col-span-8' : 'lg:col-span-12'
            }`}
          >
            {readerTab === 'document' ? (
              <div className="mx-auto max-w-3xl">
                {loadingDoc ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                      Rendering full chapter study guide inside app...
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Save Offline once to open instantly anytime without internet.
                    </p>
                  </div>
                ) : (
                  <>
                    {docSource === 'structured-fallback' && (
                      <div className="mb-5 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          Showing structured offline study notes. Connect online and tap Save
                          Offline to cache the complete full-length document.
                        </span>
                      </div>
                    )}
                    <div
                      ref={proseRef}
                      onMouseUp={handleMouseUpSelection}
                      className="docx-prose"
                      dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                    />
                  </>
                )}
              </div>
            ) : (
              /* Quick Summary, Formulas & Diagrams View */
              <div className="mx-auto max-w-3xl space-y-7">
                {hasNarrativeIntuition && (
                  <section>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      Core Intuition
                    </h3>
                    <p className="mt-2 font-serif text-base leading-relaxed text-slate-800 dark:text-slate-200">
                      {preview?.intuition}
                    </p>
                  </section>
                )}

                {formulas.length > 0 && (
                  <section>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      Key Formulas &amp; Identities
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {formulas.map((f, idx) => (
                        <div key={idx} className="glass-inset rounded-xl px-4 py-3">
                          <code className="block overflow-x-auto font-mono text-sm font-medium text-slate-950 dark:text-slate-100">
                            {f.eq}
                          </code>
                          {f.note && (
                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                              {f.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {concepts.length > 0 && (
                  <section>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      Key Notation &amp; Definitions
                    </h3>
                    <dl className="glass-inset mt-3 divide-y divide-slate-200/70 rounded-xl dark:divide-slate-700/60">
                      {concepts.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4"
                        >
                          {c.term && (
                            <dt className="font-mono text-xs font-semibold text-slate-900 sm:w-44 shrink-0 dark:text-slate-100">
                              {c.term}
                            </dt>
                          )}
                          <dd className="text-sm text-slate-700 dark:text-slate-300">
                            {c.def}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {relatedFigures.length > 0 && (
                  <section>
                    <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      Chapter Diagrams ({relatedFigures.length})
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {relatedFigures.map((item, idx) => (
                        <button
                          key={item.fid}
                          type="button"
                          onClick={() => onOpenFigure(relatedFigures, idx)}
                          className="glass-card glass-card-interactive overflow-hidden rounded-xl text-left cursor-pointer"
                        >
                          <div className="flex h-44 items-center justify-center bg-white p-3">
                            <img
                              src={cachedFigUrls[item.fid] || resolveAssetUrl(item.figure.url)}
                              alt={item.figure.title}
                              referrerPolicy="no-referrer"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-3.5 py-2.5 dark:border-slate-700/60">
                            <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                              {item.figure.title}
                            </span>
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          {/* Right Personal Margin Notes & Saved Highlights Panel */}
          {showNotesPanel && (
            <aside className="flex min-h-0 flex-col border-t border-slate-200/70 bg-white/45 lg:col-span-4 lg:border-t-0 lg:border-l dark:border-slate-700/60 dark:bg-slate-900/45">
              <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
                <div>
                  <label
                    htmlFor="chapter-margin-notes"
                    className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300"
                  >
                    Personal Margin Notes
                  </label>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-saved privately on this device for exam revision.
                  </p>
                  <textarea
                    id="chapter-margin-notes"
                    rows={6}
                    value={marginNote}
                    onChange={(e) => onChangeMarginNote(uid, e.target.value)}
                    placeholder="Write key exam takeaways, numerical shortcuts, or questions to ask in class..."
                    className="glass-inset mt-2.5 w-full resize-none rounded-xl p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#60A5FA]"
                  />
                </div>

                <div className="border-t border-slate-200/70 pt-4 dark:border-slate-700/60">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                      Saved Highlights ({highlights.length})
                    </h3>
                  </div>

                  {highlights.length === 0 ? (
                    <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Select any line in Full Chapter Notes to highlight definitions or
                      formulas.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {highlights.map((hl) => (
                        <li
                          key={hl.id}
                          className="glass-inset flex items-start justify-between gap-2 rounded-xl p-3"
                        >
                          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                            <span className={`econ-hl-${hl.color}`}>{hl.quote}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemoveHighlight(uid, hl.id)}
                            aria-label="Delete highlight"
                            className="shrink-0 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Quiet Footer Export Options (never cluttering device unless explicitly clicked) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 px-4 py-3 text-[11px] text-slate-500 dark:border-slate-700/60 dark:text-slate-400">
                <a
                  href={resolveAssetUrl(unit.url)}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span>Export .docx ({formatFileSize(unit.size_kb)})</span>
                </a>

                {facultyUnlocked && unit.lecture_url && (
                  <a
                    href={resolveAssetUrl(unit.lecture_url)}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>Lecture Notes</span>
                  </a>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
