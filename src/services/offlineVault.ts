import DOMPurify from 'dompurify';
import katex from 'katex';
import mammoth from 'mammoth';
import type { FlattenedUnitRef, OfflineChapterRecord } from '../types/portal';
import {
  cleanInvisibleChars,
  getCourseShortLabel,
  isMetadataBannerText,
  resolveAssetUrl,
} from '../utils/portalHelpers';

const DB_NAME = 'econ_offline_vault';
const DB_VERSION = 1;
const CHAPTERS_STORE = 'chapters';
const DIAGRAMS_STORE = 'diagrams';

interface DiagramBlobRecord {
  url: string;
  blob: Blob;
  byteSize: number;
  savedAt: number;
}

interface TauriCachedEntry {
  uid: string;
  byte_size: number;
  downloaded_at: number;
}

export function isTauriNative(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI__?.core?.invoke);
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!window.__TAURI__?.core?.invoke) {
    throw new Error('Tauri invoke bridge unavailable');
  }
  return window.__TAURI__.core.invoke<T>(cmd, args);
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CHAPTERS_STORE)) {
        db.createObjectStore(CHAPTERS_STORE, { keyPath: 'uid' });
      }
      if (!db.objectStoreNames.contains(DIAGRAMS_STORE)) {
        db.createObjectStore(DIAGRAMS_STORE, { keyPath: 'url' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders KaTeX equations ($...$ and $$...$$) inside sanitized chapter HTML.
 * Supports Word OMML equations converted by the Rust backend as well as inline math strings.
 */
export function renderKatexInHtml(html: string): string {
  if (!html || !html.includes('$')) return html;

  // Block math $$...$$
  let out = html.replace(/\$\$([\s\S]+?)\$\$/g, (_match, expr: string) => {
    try {
      return katex.renderToString(expr.trim(), {
        displayMode: true,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return `<code>${escapeHtml(expr)}</code>`;
    }
  });

  // Inline math $...$ (avoid matching currency like $100 or $5,000)
  out = out.replace(/(?<!\$)\$(?!\s*\d)(?!\$)([^$\n<>]{1,180}?)\$(?!\$)/g, (_match, expr: string) => {
    const trimmed = expr.trim();
    if (!trimmed) return _match;
    try {
      return katex.renderToString(trimmed, {
        displayMode: false,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return `<code>${escapeHtml(trimmed)}</code>`;
    }
  });

  return out;
}

export function buildStructuredFallbackHtml(unitRef: FlattenedUnitRef): string {
  const { unit, course, module } = unitRef;
  const p = unit.preview;
  const parts: string[] = [];

  parts.push(`<h1>${escapeHtml(unit.title)}</h1>`);
  parts.push(
    `<p><strong>${escapeHtml(course.className)} (${escapeHtml(course.semester)})</strong> · ${escapeHtml(module.module)}</p>`
  );

  if (p?.intuition && !isMetadataBannerText(p.intuition)) {
    parts.push(`<h2>Core Intuition</h2>`);
    parts.push(`<p>${escapeHtml(p.intuition)}</p>`);
  }

  const concepts = (p?.concepts || [])
    .map((c) => ({
      term: cleanInvisibleChars(c.term),
      def: cleanInvisibleChars(c.def),
    }))
    .filter((c) => c.term || c.def);

  if (concepts.length > 0) {
    parts.push(`<h2>Key Concepts &amp; Notation</h2><ul>`);
    for (const c of concepts) {
      parts.push(
        c.term
          ? `<li><strong>${escapeHtml(c.term)}:</strong> ${escapeHtml(c.def)}</li>`
          : `<li>${escapeHtml(c.def)}</li>`
      );
    }
    parts.push(`</ul>`);
  }

  const formulas = (p?.formulas || [])
    .map((f) => ({
      eq: cleanInvisibleChars(f.eq),
      note: cleanInvisibleChars(f.note),
    }))
    .filter((f) => f.eq);

  if (formulas.length > 0) {
    parts.push(`<h2>Key Formulas &amp; Identities</h2><ul>`);
    for (const f of formulas) {
      parts.push(
        `<li><code>${escapeHtml(f.eq)}</code>${f.note ? ` (${escapeHtml(f.note)})` : ''}</li>`
      );
    }
    parts.push(`</ul>`);
  }

  if (unit.headings?.length) {
    parts.push(`<h2>Syllabus Outline</h2><ol>`);
    for (const h of unit.headings) {
      parts.push(`<li>${escapeHtml(h)}</li>`);
    }
    parts.push(`</ol>`);
  }

  return DOMPurify.sanitize(parts.join('\n'));
}

export async function fetchAndConvertDocx(
  unitRef: FlattenedUnitRef
): Promise<{ htmlContent: string; sourceMode: 'full-docx' | 'structured-fallback'; byteSize: number }> {
  const docxUrl = resolveAssetUrl(unitRef.unit.url);

  // Use native Rust zip + quick-xml OMML parser when running in the Tauri Android app
  if (isTauriNative()) {
    try {
      await tauriInvoke('download_and_cache_docx', { url: docxUrl, uid: unitRef.uid });
      const rawHtml = await tauriInvoke<string>('render_docx_to_html', { uid: unitRef.uid });
      const sanitized = DOMPurify.sanitize(rawHtml, {
        USE_PROFILES: { html: true },
        ADD_ATTR: ['colspan', 'rowspan'],
      });
      if (sanitized && sanitized.trim().length > 40) {
        return {
          htmlContent: sanitized,
          sourceMode: 'full-docx',
          byteSize: new Blob([sanitized]).size,
        };
      }
    } catch {
      // Fall through to browser mammoth path
    }
  }

  try {
    const res = await fetch(docxUrl, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arrayBuffer = await res.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const sanitized = DOMPurify.sanitize(result.value, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['colspan', 'rowspan'],
    });

    if (!sanitized || sanitized.trim().length < 40) {
      throw new Error('Empty DOCX conversion');
    }

    const htmlBytes = new Blob([sanitized]).size;
    return {
      htmlContent: sanitized,
      sourceMode: 'full-docx',
      byteSize: Math.max(htmlBytes, arrayBuffer.byteLength),
    };
  } catch {
    const fallback = buildStructuredFallbackHtml(unitRef);
    return {
      htmlContent: fallback,
      sourceMode: 'structured-fallback',
      byteSize: new Blob([fallback]).size,
    };
  }
}

export async function getAllOfflineChapters(
  unitLookup?: Map<string, FlattenedUnitRef>
): Promise<OfflineChapterRecord[]> {
  try {
    const db = await openVaultDb();
    const idbList = await new Promise<OfflineChapterRecord[]>((resolve, reject) => {
      const tx = db.transaction(CHAPTERS_STORE, 'readonly');
      const req = tx.objectStore(CHAPTERS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineChapterRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (isTauriNative() && unitLookup) {
      try {
        const nativeList = await tauriInvoke<TauriCachedEntry[]>('list_cached_docx');
        const map = new Map<string, OfflineChapterRecord>();
        idbList.forEach((r) => map.set(r.uid, r));
        for (const item of nativeList) {
          if (!map.has(item.uid)) {
            const ref = unitLookup.get(item.uid);
            if (ref) {
              map.set(item.uid, {
                uid: item.uid,
                courseIdx: ref.courseIdx,
                moduleIdx: ref.moduleIdx,
                unitIdx: ref.unitIdx,
                title: ref.unit.title,
                courseLabel: getCourseShortLabel(ref.course),
                moduleName: ref.module.module,
                htmlContent: '',
                sourceMode: 'full-docx',
                byteSize: item.byte_size,
                diagramUrls: [],
                downloadedAt: item.downloaded_at * 1000,
              });
            }
          }
        }
        return Array.from(map.values()).sort((a, b) => b.downloadedAt - a.downloadedAt);
      } catch {
        // Return IndexedDB records
      }
    }

    idbList.sort((a, b) => b.downloadedAt - a.downloadedAt);
    return idbList;
  } catch {
    return [];
  }
}

export async function getOfflineChapter(
  uid: string
): Promise<OfflineChapterRecord | null> {
  try {
    if (isTauriNative()) {
      try {
        const rawHtml = await tauriInvoke<string>('render_docx_to_html', { uid });
        if (rawHtml && rawHtml.trim().length > 40) {
          const sanitized = DOMPurify.sanitize(rawHtml, {
            USE_PROFILES: { html: true },
            ADD_ATTR: ['colspan', 'rowspan'],
          });
          const existing = await getOfflineChapterFromIdb(uid);
          if (existing) {
            return { ...existing, htmlContent: sanitized, sourceMode: 'full-docx' };
          }
        }
      } catch {
        // Fall back to IndexedDB
      }
    }
    return await getOfflineChapterFromIdb(uid);
  } catch {
    return null;
  }
}

async function getOfflineChapterFromIdb(
  uid: string
): Promise<OfflineChapterRecord | null> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CHAPTERS_STORE, 'readonly');
    const req = tx.objectStore(CHAPTERS_STORE).get(uid);
    req.onsuccess = () => resolve((req.result as OfflineChapterRecord) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedDiagramUrl(relativeUrl: string): Promise<string | null> {
  const fullUrl = resolveAssetUrl(relativeUrl);
  try {
    const db = await openVaultDb();
    const record = await new Promise<DiagramBlobRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(DIAGRAMS_STORE, 'readonly');
      const req = tx.objectStore(DIAGRAMS_STORE).get(fullUrl);
      req.onsuccess = () => resolve(req.result as DiagramBlobRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (record?.blob) {
      return URL.createObjectURL(record.blob);
    }
    return null;
  } catch {
    return null;
  }
}

export async function downloadChapterToVault(
  unitRef: FlattenedUnitRef,
  onProgress?: (pct: number) => void
): Promise<OfflineChapterRecord> {
  onProgress?.(18);
  const { htmlContent, sourceMode, byteSize } = await fetchAndConvertDocx(unitRef);
  onProgress?.(64);

  const unitPrefix = unitRef.unit.title.split(' - ')[0].trim().toLowerCase();
  const unitFigures = (unitRef.module.figures || []).filter((f) => {
    const ut = (f.unitTitle || '').toLowerCase();
    return ut === unitRef.unit.title.toLowerCase() || (unitPrefix && ut.startsWith(unitPrefix));
  });

  const savedDiagramUrls: string[] = [];
  let diagramBytes = 0;
  const db = await openVaultDb();

  for (const fig of unitFigures) {
    const fullUrl = resolveAssetUrl(fig.url);
    try {
      const r = await fetch(fullUrl, { mode: 'cors' });
      if (r.ok) {
        const blob = await r.blob();
        diagramBytes += blob.size;
        savedDiagramUrls.push(fullUrl);
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(DIAGRAMS_STORE, 'readwrite');
          tx.objectStore(DIAGRAMS_STORE).put({
            url: fullUrl,
            blob,
            byteSize: blob.size,
            savedAt: Date.now(),
          } satisfies DiagramBlobRecord);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      }
    } catch {
      // Skip diagram blob if offline
    }
  }

  onProgress?.(92);

  const record: OfflineChapterRecord = {
    uid: unitRef.uid,
    courseIdx: unitRef.courseIdx,
    moduleIdx: unitRef.moduleIdx,
    unitIdx: unitRef.unitIdx,
    title: unitRef.unit.title,
    courseLabel: getCourseShortLabel(unitRef.course),
    moduleName: unitRef.module.module,
    htmlContent,
    sourceMode,
    byteSize: byteSize + diagramBytes,
    diagramUrls: savedDiagramUrls,
    downloadedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAPTERS_STORE, 'readwrite');
    tx.objectStore(CHAPTERS_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  onProgress?.(100);
  return record;
}

export async function removeOfflineChapter(uid: string): Promise<void> {
  if (isTauriNative()) {
    try {
      await tauriInvoke('delete_cached_docx', { uid });
    } catch {}
  }
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(CHAPTERS_STORE, 'readwrite');
    tx.objectStore(CHAPTERS_STORE).delete(uid);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearOfflineVault(): Promise<void> {
  if (isTauriNative()) {
    try {
      const list = await tauriInvoke<TauriCachedEntry[]>('list_cached_docx');
      for (const item of list) {
        await tauriInvoke('delete_cached_docx', { uid: item.uid });
      }
    } catch {}
  }
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([CHAPTERS_STORE, DIAGRAMS_STORE], 'readwrite');
    tx.objectStore(CHAPTERS_STORE).clear();
    tx.objectStore(DIAGRAMS_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
