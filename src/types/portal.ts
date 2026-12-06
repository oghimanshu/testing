export type AppView = 'learn' | 'offline' | 'practice' | 'diagrams' | 'library';

export interface UnitConcept {
  term: string;
  def: string;
}

export interface UnitFormula {
  eq: string;
  note?: string;
}

export interface UnitQuizQuestion {
  q: string;
  options: string[];
  answer: number;
}

export interface UnitPreview {
  intuition?: string;
  concepts?: UnitConcept[];
  formulas?: UnitFormula[];
  quiz?: UnitQuizQuestion[];
}

export interface StudyUnit {
  title: string;
  file: string;
  url: string;
  size_kb: number;
  headings: string[];
  keywords?: string | string[];
  lecture_url?: string;
  lecture_size_kb?: number;
  preview?: UnitPreview;
}

export interface StudyFigure {
  title: string;
  url: string;
  unitTitle?: string;
  caption?: string;
  explain?: string;
}

export interface StudyModule {
  module: string;
  units: StudyUnit[];
  figures: StudyFigure[];
}

export interface CourseEntry {
  className: string;
  semester: string;
  subject: string;
  theme: string;
  desc: string;
  modules: StudyModule[];
}

export interface BookMapping {
  className: string;
  semester: string;
  module: string;
  chapters: string;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  edition?: string;
  year?: number;
  publisher?: string;
  access: string;
  drive_url: string;
  mappings: BookMapping[];
}

export interface FlattenedUnitRef {
  uid: string;
  courseIdx: number;
  moduleIdx: number;
  unitIdx: number;
  course: CourseEntry;
  module: StudyModule;
  unit: StudyUnit;
}

export interface FlattenedFigureRef {
  fid: string;
  courseIdx: number;
  moduleIdx: number;
  figIdx: number;
  course: CourseEntry;
  module: StudyModule;
  figure: StudyFigure;
}

export interface SearchResultItem {
  kind: 'unit' | 'figure';
  score: number;
  courseIdx: number;
  moduleIdx: number;
  unitIdx?: number;
  figIdx?: number;
  title: string;
  breadcrumb: string;
  matchedHeading?: string;
  unit?: StudyUnit;
  figure?: StudyFigure;
  course: CourseEntry;
  module: StudyModule;
}

export type HighlightColor = 'gold' | 'azure' | 'mint';

export interface UnitHighlight {
  id: string;
  quote: string;
  color: HighlightColor;
  createdAt: number;
}

export interface OfflineChapterRecord {
  uid: string;
  courseIdx: number;
  moduleIdx: number;
  unitIdx: number;
  title: string;
  courseLabel: string;
  moduleName: string;
  htmlContent: string;
  sourceMode: 'full-docx' | 'structured-fallback';
  byteSize: number;
  diagramUrls: string[];
  downloadedAt: number;
}

export interface StudyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  activeDays: string[];
}

export interface QuizQuestionItem {
  qKey: string;
  uid: string;
  courseIdx: number;
  moduleIdx: number;
  unitIdx: number;
  courseLabel: string;
  moduleName: string;
  unitTitle: string;
  question: string;
  options: string[];
  answer: number;
  formulas: UnitFormula[];
  concepts: UnitConcept[];
}

export interface ExamAttemptRecord {
  id: string;
  scopeLabel: string;
  score: number;
  total: number;
  durationSec: number;
  completedAt: number;
}

export interface QuizMasteryState {
  correctKeys: string[];
  mistakeKeys: string[];
  totalAnswered: number;
  totalCorrect: number;
  bestQuizStreak: number;
  attempts: ExamAttemptRecord[];
}
