import { app } from 'electron';
import Store from 'electron-store';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AppSettings,
  BackupPayload,
  Collection,
  ReviewLog,
  ReviewRating,
  StickyNote,
} from '../shared/types';
import { calculateSM2 } from '../shared/sm2';

interface DatabaseSchema {
  notes: StickyNote[];
  collections: Collection[];
  reviewLogs: ReviewLog[];
}

const DEFAULT_SETTINGS: AppSettings = {
  defaultAlwaysOnTop: true,
  autoStart: false,
  defaultColor: 'yellow',
  defaultWidth: 300,
  defaultHeight: 280,
  shortcuts: {
    newNote: 'CommandOrControl+Shift+N',
    toggleAll: 'CommandOrControl+Shift+H',
    quickPanel: 'CommandOrControl+Shift+P',
  },
  opacity: 0.98,
  theme: 'light',
  preferredDisplayId: null,
  lockAllNotes: false,
  clickThroughMode: false,
  visibleOnAllWorkspaces: true,
};

export class LocalStorageManager {
  private settingsStore: Store<AppSettings>;
  private dbPath: string;
  private db: DatabaseSchema;

  constructor() {
    this.settingsStore = new Store<AppSettings>({
      name: 'pinnote-settings',
      defaults: DEFAULT_SETTINGS,
    });

    const userDataDir = app.getPath('userData');
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    this.dbPath = path.join(userDataDir, 'pinnote-db.json');
    this.db = this.loadDatabase();
  }

  private loadDatabase(): DatabaseSchema {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        return {
          notes: Array.isArray(parsed.notes) ? parsed.notes : [],
          collections: Array.isArray(parsed.collections) ? parsed.collections : [],
          reviewLogs: Array.isArray(parsed.reviewLogs) ? parsed.reviewLogs : [],
        };
      }
    } catch (err) {
      console.error('Failed to read pinnote-db.json, initializing fresh DB:', err);
    }

    const seeded = this.createSeedData();
    this.db = seeded;
    this.saveDatabase();
    return seeded;
  }

  private createSeedData(): DatabaseSchema {
    const now = Date.now();
    const generalId = 'col-general';
    const vocabId = 'col-vocab';

    const collections: Collection[] = [
      {
        id: generalId,
        name: 'General',
        description: 'Ghi chú nhanh hàng ngày trên Desktop',
        color: 'yellow',
        createdAt: now,
      },
      {
        id: vocabId,
        name: 'Vocabulary',
        description: 'Thẻ ghi nhớ từ vựng & kiến thức SM-2',
        color: 'blue',
        createdAt: now,
      },
    ];

    const notes: StickyNote[] = [
      {
        id: crypto.randomUUID(),
        title: 'Chào mừng đến với PinNote',
        frontContent: 'Ghi chú luôn nổi trên mọi cửa sổ Windows.\n\nNhấn nút Lật (↻) để xem mặt sau!',
        backContent: 'Mặt sau: Bạn có thể kéo thả tự do, đổi màu pastel, khóa vị trí, hoặc bật Click-through.',
        backExample: 'Phím tắt: Ctrl+Shift+N (Tạo note) • Ctrl+Shift+H (Ẩn/Hiện) • Ctrl+Shift+P (Quick Panel)',
        color: 'yellow',
        tags: ['guide', 'desktop'],
        collectionId: generalId,
        x: 80,
        y: 90,
        width: 310,
        height: 290,
        alwaysOnTop: true,
        isVisible: true,
        isFlipped: false,
        isLocked: false,
        isClickThrough: false,
        visibleOnAllWorkspaces: true,
        displayId: null,
        studyStatus: 'review',
        repetitions: 0,
        interval: 0,
        easeFactor: 2.5,
        nextReviewAt: now,
        lastReviewedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        title: 'Ubiquitous (adj)',
        frontContent: 'Ubiquitous\n/juːˈbɪk.wɪ.təs/',
        backContent: 'Có mặt ở khắp mọi nơi, phổ biến rộng rãi.',
        backExample: 'Smartphones have become ubiquitous in modern life.',
        color: 'blue',
        tags: ['english', 'ielts'],
        collectionId: vocabId,
        x: 420,
        y: 120,
        width: 300,
        height: 275,
        alwaysOnTop: true,
        isVisible: true,
        isFlipped: false,
        isLocked: false,
        isClickThrough: false,
        visibleOnAllWorkspaces: true,
        displayId: null,
        studyStatus: 'unlearned',
        repetitions: 0,
        interval: 0,
        easeFactor: 2.5,
        nextReviewAt: now,
        lastReviewedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    return { notes, collections, reviewLogs: [] };
  }

  private saveDatabase(): void {
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  // Settings
  getSettings(): AppSettings {
    return { ...DEFAULT_SETTINGS, ...this.settingsStore.store };
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const next: AppSettings = {
      ...current,
      ...patch,
      shortcuts: {
        ...current.shortcuts,
        ...(patch.shortcuts || {}),
      },
    };
    this.settingsStore.store = next;
    return next;
  }

  // Notes
  getNotes(): StickyNote[] {
    return this.db.notes;
  }

  getNote(id: string): StickyNote | null {
    return this.db.notes.find((n) => n.id === id) ?? null;
  }

  createNote(partial: Partial<StickyNote> = {}, defaultBounds?: { x: number; y: number; displayId: number | null }): StickyNote {
    const settings = this.getSettings();
    const now = Date.now();
    const defaultCol = this.db.collections[0]?.id ?? 'col-general';

    const note: StickyNote = {
      id: crypto.randomUUID(),
      title: partial.title ?? 'Ghi chú mới',
      frontContent: partial.frontContent ?? '',
      backContent: partial.backContent ?? '',
      backExample: partial.backExample ?? '',
      color: partial.color ?? settings.defaultColor,
      tags: partial.tags ?? [],
      collectionId: partial.collectionId ?? defaultCol,
      x: partial.x ?? defaultBounds?.x ?? 120,
      y: partial.y ?? defaultBounds?.y ?? 120,
      width: partial.width ?? settings.defaultWidth,
      height: partial.height ?? settings.defaultHeight,
      alwaysOnTop: partial.alwaysOnTop ?? settings.defaultAlwaysOnTop,
      isVisible: partial.isVisible ?? true,
      isFlipped: partial.isFlipped ?? false,
      isLocked: partial.isLocked ?? settings.lockAllNotes,
      isClickThrough: partial.isClickThrough ?? settings.clickThroughMode,
      visibleOnAllWorkspaces: partial.visibleOnAllWorkspaces ?? settings.visibleOnAllWorkspaces,
      displayId: partial.displayId ?? defaultBounds?.displayId ?? settings.preferredDisplayId,
      studyStatus: partial.studyStatus ?? 'unlearned',
      repetitions: 0,
      interval: 0,
      easeFactor: 2.5,
      nextReviewAt: now,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.db.notes.push(note);
    this.saveDatabase();
    return note;
  }

  updateNote(id: string, patch: Partial<StickyNote>): StickyNote | null {
    const idx = this.db.notes.findIndex((n) => n.id === id);
    if (idx === -1) return null;

    const updated: StickyNote = {
      ...this.db.notes[idx],
      ...patch,
      id,
      updatedAt: Date.now(),
    };
    this.db.notes[idx] = updated;
    this.saveDatabase();
    return updated;
  }

  deleteNote(id: string): boolean {
    const before = this.db.notes.length;
    this.db.notes = this.db.notes.filter((n) => n.id !== id);
    if (this.db.notes.length !== before) {
      this.saveDatabase();
      return true;
    }
    return false;
  }

  // Collections
  getCollections(): Collection[] {
    return this.db.collections;
  }

  createCollection(data: { name: string; description?: string; color: Collection['color'] }): Collection {
    const col: Collection = {
      id: crypto.randomUUID(),
      name: data.name.trim() || 'Untitled Collection',
      description: data.description?.trim() ?? '',
      color: data.color,
      createdAt: Date.now(),
    };
    this.db.collections.push(col);
    this.saveDatabase();
    return col;
  }

  updateCollection(id: string, patch: Partial<Collection>): Collection | null {
    const idx = this.db.collections.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    this.db.collections[idx] = { ...this.db.collections[idx], ...patch, id };
    this.saveDatabase();
    return this.db.collections[idx];
  }

  deleteCollection(id: string): boolean {
    if (this.db.collections.length <= 1) return false;
    const fallbackId = this.db.collections.find((c) => c.id !== id)?.id ?? '';
    this.db.collections = this.db.collections.filter((c) => c.id !== id);
    this.db.notes = this.db.notes.map((n) =>
      n.collectionId === id ? { ...n, collectionId: fallbackId } : n
    );
    this.saveDatabase();
    return true;
  }

  // Review SM-2
  submitReview(noteId: string, rating: ReviewRating): { note: StickyNote; log: ReviewLog } | null {
    const note = this.getNote(noteId);
    if (!note) return null;

    const prevInterval = note.interval ?? 0;
    const sm2 = calculateSM2(note, rating);
    const updated = this.updateNote(noteId, sm2);
    if (!updated) return null;

    const log: ReviewLog = {
      id: crypto.randomUUID(),
      noteId,
      rating,
      reviewedAt: Date.now(),
      previousInterval: prevInterval,
      newInterval: sm2.interval,
    };
    this.db.reviewLogs.push(log);
    this.saveDatabase();

    return { note: updated, log };
  }

  getReviewLogs(): ReviewLog[] {
    return this.db.reviewLogs;
  }

  // Backup / Restore
  exportBackupPayload(): BackupPayload {
    return {
      version: 1,
      exportedAt: Date.now(),
      notes: this.db.notes,
      collections: this.db.collections,
      reviewLogs: this.db.reviewLogs,
      settings: this.getSettings(),
    };
  }

  importBackupPayload(payload: BackupPayload): number {
    if (!payload || !Array.isArray(payload.notes) || !Array.isArray(payload.collections)) {
      throw new Error('Invalid backup format');
    }
    this.db = {
      notes: payload.notes,
      collections: payload.collections,
      reviewLogs: Array.isArray(payload.reviewLogs) ? payload.reviewLogs : [],
    };
    this.saveDatabase();
    if (payload.settings) {
      this.updateSettings(payload.settings);
    }
    return this.db.notes.length;
  }
}
