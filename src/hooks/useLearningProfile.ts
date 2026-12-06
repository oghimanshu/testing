import { useCallback, useEffect, useState } from 'react';
import type {
  ExamAttemptRecord,
  HighlightColor,
  QuizMasteryState,
  StudyStreakState,
  UnitHighlight,
} from '../types/portal';

const KEYS = {
  completed: 'econ_portal_completed_v2',
  bookmarks: 'econ_portal_bookmarks_v2',
  recent: 'econ_portal_recent_v2',
  streak: 'econ_portal_streak_v2',
  highlights: 'econ_portal_highlights_v2',
  notes: 'econ_portal_notes_v2',
  quiz: 'econ_portal_quiz_v2',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DEFAULT_STREAK: StudyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastActiveDate: null,
  activeDays: [],
};

const DEFAULT_QUIZ: QuizMasteryState = {
  correctKeys: [],
  mistakeKeys: [],
  totalAnswered: 0,
  totalCorrect: 0,
  bestQuizStreak: 0,
  attempts: [],
};

export function useLearningProfile() {
  const [completedUnits, setCompletedUnits] = useState<Set<string>>(
    () => new Set(readJson<string[]>(KEYS.completed, []))
  );
  const [bookmarkedUnits, setBookmarkedUnits] = useState<Set<string>>(
    () => new Set(readJson<string[]>(KEYS.bookmarks, []))
  );
  const [recentUnitIds, setRecentUnitIds] = useState<string[]>(() =>
    readJson<string[]>(KEYS.recent, [])
  );
  const [streak, setStreak] = useState<StudyStreakState>(() =>
    readJson<StudyStreakState>(KEYS.streak, DEFAULT_STREAK)
  );
  const [highlightsByUnit, setHighlightsByUnit] = useState<
    Record<string, UnitHighlight[]>
  >(() => readJson<Record<string, UnitHighlight[]>>(KEYS.highlights, {}));
  const [marginNotesByUnit, setMarginNotesByUnit] = useState<
    Record<string, string>
  >(() => readJson<Record<string, string>>(KEYS.notes, {}));
  const [quizMastery, setQuizMastery] = useState<QuizMasteryState>(() =>
    readJson<QuizMasteryState>(KEYS.quiz, DEFAULT_QUIZ)
  );

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.completed, JSON.stringify(Array.from(completedUnits)));
    } catch {}
  }, [completedUnits]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.bookmarks, JSON.stringify(Array.from(bookmarkedUnits)));
    } catch {}
  }, [bookmarkedUnits]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.recent, JSON.stringify(recentUnitIds));
    } catch {}
  }, [recentUnitIds]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.streak, JSON.stringify(streak));
    } catch {}
  }, [streak]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.highlights, JSON.stringify(highlightsByUnit));
    } catch {}
  }, [highlightsByUnit]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.notes, JSON.stringify(marginNotesByUnit));
    } catch {}
  }, [marginNotesByUnit]);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.quiz, JSON.stringify(quizMastery));
    } catch {}
  }, [quizMastery]);

  const recordStudyActivity = useCallback(() => {
    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    setStreak((prev) => {
      if (prev.lastActiveDate === today) return prev;
      const nextCurrent =
        prev.lastActiveDate === yesterday ? prev.currentStreak + 1 : 1;
      const nextBest = Math.max(prev.bestStreak, nextCurrent);
      const nextDays = Array.from(new Set([...prev.activeDays, today])).slice(-28);
      return {
        currentStreak: nextCurrent,
        bestStreak: nextBest,
        lastActiveDate: today,
        activeDays: nextDays,
      };
    });
  }, []);

  const toggleComplete = useCallback(
    (uid: string) => {
      setCompletedUnits((prev) => {
        const next = new Set(prev);
        if (next.has(uid)) next.delete(uid);
        else next.add(uid);
        return next;
      });
      recordStudyActivity();
    },
    [recordStudyActivity]
  );

  const toggleBookmark = useCallback((uid: string) => {
    setBookmarkedUnits((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }, []);

  const touchRecent = useCallback(
    (uid: string) => {
      setRecentUnitIds((prev) => [uid, ...prev.filter((id) => id !== uid)].slice(0, 8));
      recordStudyActivity();
    },
    [recordStudyActivity]
  );

  const addHighlight = useCallback(
    (uid: string, quote: string, color: HighlightColor) => {
      const clean = quote.trim();
      if (!clean || clean.length < 3) return;
      setHighlightsByUnit((prev) => {
        const existing = prev[uid] || [];
        if (existing.some((h) => h.quote === clean && h.color === color)) return prev;
        const nextItem: UnitHighlight = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          quote: clean,
          color,
          createdAt: Date.now(),
        };
        return { ...prev, [uid]: [nextItem, ...existing] };
      });
      recordStudyActivity();
    },
    [recordStudyActivity]
  );

  const removeHighlight = useCallback((uid: string, highlightId: string) => {
    setHighlightsByUnit((prev) => {
      const list = (prev[uid] || []).filter((h) => h.id !== highlightId);
      return { ...prev, [uid]: list };
    });
  }, []);

  const setMarginNote = useCallback(
    (uid: string, note: string) => {
      setMarginNotesByUnit((prev) => ({ ...prev, [uid]: note }));
      if (note.trim().length > 0) recordStudyActivity();
    },
    [recordStudyActivity]
  );

  const recordQuizAnswer = useCallback(
    (qKey: string, isCorrect: boolean, liveStreak: number) => {
      setQuizMastery((prev) => {
        const correctSet = new Set(prev.correctKeys);
        const mistakeSet = new Set(prev.mistakeKeys);
        if (isCorrect) {
          correctSet.add(qKey);
          mistakeSet.delete(qKey);
        } else {
          mistakeSet.add(qKey);
        }
        return {
          ...prev,
          correctKeys: Array.from(correctSet),
          mistakeKeys: Array.from(mistakeSet),
          totalAnswered: prev.totalAnswered + 1,
          totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
          bestQuizStreak: Math.max(prev.bestQuizStreak, liveStreak),
        };
      });
      recordStudyActivity();
    },
    [recordStudyActivity]
  );

  const recordExamAttempt = useCallback(
    (attempt: Omit<ExamAttemptRecord, 'id' | 'completedAt'>) => {
      setQuizMastery((prev) => ({
        ...prev,
        attempts: [
          {
            ...attempt,
            id: `${Date.now()}`,
            completedAt: Date.now(),
          },
          ...prev.attempts,
        ].slice(0, 12),
      }));
      recordStudyActivity();
    },
    [recordStudyActivity]
  );

  return {
    completedUnits,
    bookmarkedUnits,
    recentUnitIds,
    streak,
    highlightsByUnit,
    marginNotesByUnit,
    quizMastery,
    recordStudyActivity,
    toggleComplete,
    toggleBookmark,
    touchRecent,
    addHighlight,
    removeHighlight,
    setMarginNote,
    recordQuizAnswer,
    recordExamAttempt,
  };
}
