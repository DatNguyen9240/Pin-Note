export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'white';

export type StudyStatus = 'unlearned' | 'review' | 'mastered';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface StickyNote {
  id: string;
  title: string;
  frontContent: string;
  backContent: string;
  backExample: string;
  color: NoteColor;
  tags: string[];
  collectionId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  alwaysOnTop: boolean;
  isVisible: boolean;
  isFlipped: boolean;
  isLocked: boolean;
  isClickThrough: boolean;
  visibleOnAllWorkspaces: boolean;
  displayId: number | null;
  studyStatus: StudyStatus;
  // SM-2 Spaced Repetition
  repetitions: number;
  interval: number;
  easeFactor: number;
  nextReviewAt: number;
  lastReviewedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  color: NoteColor;
  createdAt: number;
}

export interface ReviewLog {
  id: string;
  noteId: string;
  rating: ReviewRating;
  reviewedAt: number;
  previousInterval: number;
  newInterval: number;
}

export interface AppSettings {
  defaultAlwaysOnTop: boolean;
  autoStart: boolean;
  defaultColor: NoteColor;
  defaultWidth: number;
  defaultHeight: number;
  shortcuts: {
    newNote: string;
    toggleAll: string;
    quickPanel: string;
  };
  opacity: number;
  theme: 'light' | 'dark';
  preferredDisplayId: number | null;
  lockAllNotes: boolean;
  clickThroughMode: boolean;
  visibleOnAllWorkspaces: boolean;
}

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  isPrimary: boolean;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  notes: StickyNote[];
  collections: Collection[];
  reviewLogs: ReviewLog[];
  settings: AppSettings;
}

export const NOTE_COLOR_THEMES: Record<
  NoteColor,
  {
    name: string;
    bg: string;
    bgBack: string;
    header: string;
    border: string;
    text: string;
    subtext: string;
    accent: string;
    swatch: string;
  }
> = {
  yellow: {
    name: 'Yellow',
    bg: '#FEF9C3',
    bgBack: '#FEF08A',
    header: '#FDE047',
    border: 'rgba(234, 179, 8, 0.35)',
    text: '#422006',
    subtext: '#713F12',
    accent: '#CA8A04',
    swatch: '#FDE047',
  },
  pink: {
    name: 'Pink',
    bg: '#FCE7F3',
    bgBack: '#FBCFE8',
    header: '#F9A8D4',
    border: 'rgba(236, 72, 153, 0.30)',
    text: '#500724',
    subtext: '#831843',
    accent: '#DB2777',
    swatch: '#F9A8D4',
  },
  blue: {
    name: 'Blue',
    bg: '#E0F2FE',
    bgBack: '#BAE6FD',
    header: '#7DD3FC',
    border: 'rgba(14, 165, 233, 0.30)',
    text: '#082F49',
    subtext: '#0C4A6E',
    accent: '#0284C7',
    swatch: '#7DD3FC',
  },
  green: {
    name: 'Green',
    bg: '#DCFCE7',
    bgBack: '#BBF7D0',
    header: '#86EFAC',
    border: 'rgba(34, 197, 94, 0.30)',
    text: '#052E16',
    subtext: '#14532D',
    accent: '#16A34A',
    swatch: '#86EFAC',
  },
  purple: {
    name: 'Purple',
    bg: '#F3E8FF',
    bgBack: '#E9D5FF',
    header: '#D8B4FE',
    border: 'rgba(168, 85, 247, 0.30)',
    text: '#3B0764',
    subtext: '#581C87',
    accent: '#9333EA',
    swatch: '#D8B4FE',
  },
  white: {
    name: 'White',
    bg: '#FFFFFF',
    bgBack: '#F8FAFC',
    header: '#F1F5F9',
    border: 'rgba(148, 163, 184, 0.35)',
    text: '#0F172A',
    subtext: '#475569',
    accent: '#334155',
    swatch: '#F1F5F9',
  },
};

export interface PinNoteAPI {
  // Notes
  getNotes: () => Promise<StickyNote[]>;
  getNote: (id: string) => Promise<StickyNote | null>;
  createNote: (partial?: Partial<StickyNote>) => Promise<StickyNote>;
  updateNote: (id: string, patch: Partial<StickyNote>) => Promise<StickyNote | null>;
  deleteNote: (id: string) => Promise<boolean>;
  focusNote: (id: string) => Promise<void>;
  showAllNotes: () => Promise<void>;
  hideAllNotes: () => Promise<void>;
  pinAllNotes: (pinned: boolean) => Promise<void>;
  setNoteIgnoreMouseEvents: (id: string, ignore: boolean) => Promise<void>;

  // Collections
  getCollections: () => Promise<Collection[]>;
  createCollection: (data: { name: string; description?: string; color: NoteColor }) => Promise<Collection>;
  updateCollection: (id: string, patch: Partial<Collection>) => Promise<Collection | null>;
  deleteCollection: (id: string) => Promise<boolean>;

  // Review & SM-2
  submitReview: (noteId: string, rating: ReviewRating) => Promise<{ note: StickyNote; log: ReviewLog } | null>;
  getReviewLogs: () => Promise<ReviewLog[]>;

  // Settings & Displays
  getSettings: () => Promise<AppSettings>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  getDisplays: () => Promise<DisplayInfo[]>;

  // Windows
  openDashboard: (tab?: string) => Promise<void>;
  openQuickPanel: () => Promise<void>;
  closeQuickPanel: () => Promise<void>;
  minimizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;

  // Backup / Restore
  exportBackup: () => Promise<boolean>;
  importBackup: () => Promise<{ success: boolean; count?: number; error?: string }>;

  // Events from Main -> Renderer
  onNotesChanged: (cb: (notes: StickyNote[]) => void) => () => void;
  onNoteUpdated: (cb: (note: StickyNote) => void) => () => void;
  onSettingsChanged: (cb: (settings: AppSettings) => void) => () => void;
  onNavigateTab: (cb: (tab: string) => void) => () => void;
}

declare global {
  interface Window {
    pinnote: PinNoteAPI;
  }
}
