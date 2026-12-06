import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FlattenedFigureRef } from '../types/portal';
import { getCourseShortLabel, resolveAssetUrl } from '../utils/portalHelpers';

interface DiagramLightboxProps {
  figures: FlattenedFigureRef[];
  activeIndex: number | null;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export function DiagramLightbox({
  figures,
  activeIndex,
  onChangeIndex,
  onClose,
}: DiagramLightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const isOpen = activeIndex !== null && figures[activeIndex] !== undefined;
  const current = isOpen ? figures[activeIndex] : null;

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImgFailed(false);
  }, [activeIndex, current?.figure.url]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        onChangeIndex((activeIndex - 1 + figures.length) % figures.length);
      } else if (e.key === 'ArrowRight') {
        onChangeIndex((activeIndex + 1) % figures.length);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.25).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, figures.length, onChangeIndex, onClose]);

  if (!isOpen || !current || activeIndex === null) return null;

  const imgSrc = resolveAssetUrl(current.figure.url);

  const handleZoomIn = () =>
    setZoom((z) => Math.min(2.5, Number((z + 0.5).toFixed(2))));

  const handleZoomOut = () =>
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.5).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || zoom <= 1) return;
    setPan({
      x: dragStart.current.panX + (e.clientX - dragStart.current.x),
      y: dragStart.current.panY + (e.clientY - dragStart.current.y),
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.figure.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="glass-modal flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {String(activeIndex + 1).padStart(2, '0')} /{' '}
                {String(figures.length).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {getCourseShortLabel(current.course)} ·{' '}
                {current.module.module.split(' - ')[0]}
              </span>
            </div>
            <h3 className="mt-0.5 truncate font-editorial text-base font-semibold text-slate-950 sm:text-lg dark:text-slate-50">
              {current.figure.title}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="w-11 text-center font-mono text-xs text-slate-700 tabular-nums dark:text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 2.5}
                aria-label="Zoom in"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset zoom"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <a
              href={imgSrc}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Download PNG</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close diagram viewer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Main stage + editorial explanation sidebar */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Crisp pure-white plate guarantees black-ink diagram legibility in dark mode */}
          <div
            className={`relative flex min-h-[300px] items-center justify-center overflow-hidden bg-slate-100 p-4 sm:p-8 lg:col-span-8 dark:bg-slate-950 ${
              zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
            }`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.25 : -0.25;
              setZoom((z) => {
                const next = Math.min(2.5, Math.max(1, Number((z + delta).toFixed(2))));
                if (next === 1) setPan({ x: 0, y: 0 });
                return next;
              });
            }}
            onDoubleClick={() => (zoom > 1 ? handleReset() : setZoom(2))}
          >
            <div className="flex max-h-[64vh] w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800">
              {!imgFailed ? (
                <img
                  src={imgSrc}
                  alt={current.figure.caption || current.figure.title}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => setImgFailed(true)}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  }}
                  className="max-h-[58vh] w-auto max-w-full object-contain transition-transform duration-150 select-none"
                />
              ) : (
                <div className="py-16 text-center text-sm text-slate-500">
                  Diagram preview unavailable. Use Download PNG to open the source file.
                </div>
              )}
            </div>

            {zoom > 1 && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-slate-900/80 px-3 py-1 text-[11px] text-white">
                Drag to pan · Double-click to reset
              </div>
            )}
          </div>

          {/* Curatorial caption & concept explanation */}
          <div className="flex flex-col justify-between border-t border-slate-200 bg-white p-5 sm:p-6 lg:col-span-4 lg:border-t-0 lg:border-l dark:border-slate-800 dark:bg-[#111827]">
            <div className="space-y-5">
              {current.figure.unitTitle && (
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Associated Unit
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {current.figure.unitTitle}
                  </p>
                </div>
              )}

              {current.figure.caption && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Figure Caption
                  </div>
                  <p className="mt-1.5 font-serif text-sm italic leading-relaxed text-slate-700 dark:text-slate-300">
                    {current.figure.caption}
                  </p>
                </div>
              )}

              {current.figure.explain && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    How to Read This Diagram
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {current.figure.explain}
                  </p>
                </div>
              )}
            </div>

            {/* Mobile zoom + prev/next controls */}
            <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  onChangeIndex((activeIndex - 1 + figures.length) % figures.length)
                }
                disabled={figures.length <= 1}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Use ← / → keys
              </span>

              <button
                type="button"
                onClick={() => onChangeIndex((activeIndex + 1) % figures.length)}
                disabled={figures.length <= 1}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
