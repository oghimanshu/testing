import type {
  CourseEntry,
  FlattenedFigureRef,
  FlattenedUnitRef,
  SearchResultItem,
} from '../types/portal';

export const REPO_PAGES_BASE =
  'https://oghimanshu.github.io/Study-Materials-for-Economics/';
export const REPO_GITHUB_URL =
  'https://github.com/oghimanshu/Study-Materials-for-Economics';
export const REPO_LLMS_URL = `${REPO_PAGES_BASE}llms.txt`;
export const REPO_AI_CONTEXT_URL = `${REPO_GITHUB_URL}/blob/main/AI_CONTEXT.md`;
export const REPO_CATALOG_URL = `${REPO_PAGES_BASE}catalog.json`;

// Matches the SHA-256 verification hashes stored in the repository's original portal
const FAC_U_B64 = 'jZEJdNZfGQorupJ/5CqlRuzGaDsTJnlcIurjTuVXZe4=';
const FAC_P_B64 = 'YC82d6lpAnNNoya3CYjsZkUIyc34dUlFCQ4GIzDYkRo=';

export function resolveAssetUrl(relativePath: string): string {
  if (!relativePath) return '#';
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const clean = relativePath.replace(/^\/+/, '');
  return REPO_PAGES_BASE + encodeURI(clean);
}

export function getUnitId(courseIdx: number, moduleIdx: number, unitIdx: number): string {
  return `c${courseIdx}-m${moduleIdx}-u${unitIdx}`;
}

export function getCourseShortLabel(course: CourseEntry): string {
  const semShort = course.semester.replace('Semester ', 'Sem ');
  if (course.className.startsWith('MA ')) {
    return `MA Econ · ${semShort}`;
  }
  return `${course.className} · ${semShort}`;
}

export function extractCourseCode(subject: string): string | null {
  const match = subject.match(/\(([A-Z0-9-]+)\)/);
  return match ? match[1] : null;
}

export function cleanSubjectName(subject: string): string {
  return subject.replace(/\s*\([A-Z0-9-]+\)\s*$/, '').trim();
}

export function cleanInvisibleChars(text?: string): string {
  if (!text) return '';
  return text.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

export function isMetadataBannerText(text?: string): boolean {
  if (!text) return true;
  const trimmed = cleanInvisibleChars(text);
  if (!trimmed) return true;
  // Original generator placed uppercase pipe-delimited headers in some intuition fields
  const pipes = (trimmed.match(/\|/g) || []).length;
  return pipes >= 2 && trimmed === trimmed.toUpperCase();
}

export function flattenUnits(catalog: CourseEntry[]): FlattenedUnitRef[] {
  const list: FlattenedUnitRef[] = [];
  catalog.forEach((course, courseIdx) => {
    course.modules.forEach((module, moduleIdx) => {
      module.units.forEach((unit, unitIdx) => {
        list.push({
          uid: getUnitId(courseIdx, moduleIdx, unitIdx),
          courseIdx,
          moduleIdx,
          unitIdx,
          course,
          module,
          unit,
        });
      });
    });
  });
  return list;
}

export function flattenFigures(catalog: CourseEntry[]): FlattenedFigureRef[] {
  const list: FlattenedFigureRef[] = [];
  catalog.forEach((course, courseIdx) => {
    course.modules.forEach((module, moduleIdx) => {
      (module.figures || []).forEach((figure, figIdx) => {
        list.push({
          fid: `c${courseIdx}-m${moduleIdx}-f${figIdx}`,
          courseIdx,
          moduleIdx,
          figIdx,
          course,
          module,
          figure,
        });
      });
    });
  });
  return list;
}

// Lightweight fuzzy subsequence + token scorer supporting minor typos
function tokenFuzzyMatch(token: string, haystack: string): number {
  if (!token) return 0;
  if (haystack.includes(token)) return 10;

  // Allow 1-character typo for tokens length >= 4 via bounded edit check against words
  if (token.length >= 4) {
    const words = haystack.split(/[^a-z0-9]+/);
    for (const w of words) {
      if (Math.abs(w.length - token.length) > 1) continue;
      if (w.startsWith(token.slice(0, 3)) && editDistanceLe1(token, w)) {
        return 6;
      }
    }
  }

  // Ordered subsequence check
  let ti = 0;
  for (let hi = 0; hi < haystack.length && ti < token.length; hi++) {
    if (haystack[hi] === token[ti]) ti++;
  }
  if (ti === token.length && token.length >= 3) return 2;
  return 0;
}

function editDistanceLe1(a: string, b: string): boolean {
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

export function searchCatalog(
  catalog: CourseEntry[],
  rawQuery: string,
  limit = 18
): SearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const results: SearchResultItem[] = [];

  catalog.forEach((course, courseIdx) => {
    const courseMeta = `${course.className} ${course.semester} ${course.subject} ${course.desc}`.toLowerCase();
    course.modules.forEach((mod, moduleIdx) => {
      const modMeta = mod.module.toLowerCase();

      mod.units.forEach((unit, unitIdx) => {
        const titleL = unit.title.toLowerCase();
        const headingsL = (unit.headings || []).map((h) => h.toLowerCase());
        const keywordsL = (
          Array.isArray(unit.keywords)
            ? unit.keywords.join(' ')
            : unit.keywords || ''
        ).toLowerCase();
        const combined = `${titleL} ${modMeta} ${courseMeta} ${headingsL.join(' ')} ${keywordsL}`;

        let score = 0;
        let allMatched = true;
        let matchedHeading: string | undefined;

        for (const tok of tokens) {
          let tokScore = 0;
          if (titleL.includes(tok)) tokScore += 24;
          const hIdx = headingsL.findIndex((h) => h.includes(tok));
          if (hIdx !== -1) {
            tokScore += 14;
            if (!matchedHeading) matchedHeading = unit.headings[hIdx];
          }
          if (keywordsL.includes(tok)) tokScore += 9;
          if (modMeta.includes(tok) || courseMeta.includes(tok)) tokScore += 5;
          if (tokScore === 0) {
            const fuzzy = tokenFuzzyMatch(tok, combined);
            if (fuzzy > 0) tokScore += fuzzy;
          }
          if (tokScore === 0) {
            allMatched = false;
            break;
          }
          score += tokScore;
        }

        if (allMatched && score > 0) {
          if (titleL.includes(q)) score += 30;
          results.push({
            kind: 'unit',
            score,
            courseIdx,
            moduleIdx,
            unitIdx,
            title: unit.title,
            breadcrumb: `${getCourseShortLabel(course)} · ${mod.module.split(' - ')[0]}`,
            matchedHeading,
            unit,
            course,
            module: mod,
          });
        }
      });

      (mod.figures || []).forEach((fig, figIdx) => {
        const figText = `${fig.title} ${fig.caption || ''} ${fig.unitTitle || ''} ${fig.explain || ''} ${modMeta} ${courseMeta}`.toLowerCase();
        let score = 0;
        let allMatched = true;
        for (const tok of tokens) {
          let tokScore = 0;
          if (fig.title.toLowerCase().includes(tok)) tokScore += 20;
          else if ((fig.caption || '').toLowerCase().includes(tok)) tokScore += 12;
          else if (figText.includes(tok)) tokScore += 6;
          else {
            const fuzzy = tokenFuzzyMatch(tok, figText);
            if (fuzzy > 0) tokScore += fuzzy;
          }
          if (tokScore === 0) {
            allMatched = false;
            break;
          }
          score += tokScore;
        }
        if (allMatched && score > 0) {
          results.push({
            kind: 'figure',
            score: score - 2,
            courseIdx,
            moduleIdx,
            figIdx,
            title: fig.title,
            breadcrumb: `${getCourseShortLabel(course)} · Diagram`,
            matchedHeading: fig.unitTitle,
            figure: fig,
            course,
            module: mod,
          });
        }
      });
    });
  });

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

export async function verifyFacultyCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const hashB64 = async (input: string): Promise<string> => {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const bytes = new Uint8Array(digest);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  try {
    const [uHash, pHash] = await Promise.all([
      hashB64(username.trim()),
      hashB64(password),
    ]);
    return uHash === FAC_U_B64 && pHash === FAC_P_B64;
  } catch {
    return false;
  }
}

export function formatFileSize(kb?: number): string {
  if (!kb || Number.isNaN(kb)) return '';
  if (kb >= 1024) return `${(kb / 1024).toFixed(2)} MB`;
  return `${Math.round(kb)} KB`;
}

export function extractAllQuizQuestions(catalog: CourseEntry[]) {
  const questions: import('../types/portal').QuizQuestionItem[] = [];
  catalog.forEach((course, courseIdx) => {
    const courseLabel = getCourseShortLabel(course);
    course.modules.forEach((mod, moduleIdx) => {
      mod.units.forEach((unit, unitIdx) => {
        const uid = getUnitId(courseIdx, moduleIdx, unitIdx);
        const formulas = (unit.preview?.formulas || [])
          .map((f) => ({
            eq: cleanInvisibleChars(f.eq),
            note: cleanInvisibleChars(f.note),
          }))
          .filter((f) => f.eq);
        const concepts = (unit.preview?.concepts || [])
          .map((c) => ({
            term: cleanInvisibleChars(c.term),
            def: cleanInvisibleChars(c.def),
          }))
          .filter((c) => c.term || c.def);

        (unit.preview?.quiz || []).forEach((q, qi) => {
          const cleanQ = cleanInvisibleChars(q.q);
          if (!cleanQ || !q.options || q.options.length < 2) return;
          questions.push({
            qKey: `${uid}-q${qi}`,
            uid,
            courseIdx,
            moduleIdx,
            unitIdx,
            courseLabel,
            moduleName: mod.module,
            unitTitle: unit.title,
            question: cleanQ,
            options: q.options.map((o) => cleanInvisibleChars(o)),
            answer: q.answer,
            formulas,
            concepts,
          });
        });
      });
    });
  });
  return questions;
}

