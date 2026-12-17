import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} from 'electron';
import fs from 'fs';
import path from 'path';
import { LocalStorageManager } from './storage';
import { AppSettings, BackupPayload, DisplayInfo, StickyNote } from '../shared/types';

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

let storage: LocalStorageManager;
let tray: Tray | null = null;
let dashboardWin: BrowserWindow | null = null;
let quickPanelWin: BrowserWindow | null = null;
const noteWindows = new Map<string, BrowserWindow>();
const boundsTimers = new Map<string, NodeJS.Timeout>();
let isQuitting = false;

function getAssetPath(filename: string): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar', 'assets', filename);
  }
  return path.join(__dirname, '..', '..', 'assets', filename);
}

function getAppIcon(): Electron.NativeImage {
  const pngPath = getAssetPath('icon.png');
  if (fs.existsSync(pngPath)) {
    return nativeImage.createFromPath(pngPath);
  }
  const icoPath = getAssetPath('icon.ico');
  if (fs.existsSync(icoPath)) {
    return nativeImage.createFromPath(icoPath);
  }
  return nativeImage.createEmpty();
}

function getRendererUrl(query: Record<string, string>): string {
  const params = new URLSearchParams(query).toString();
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl}?${params}`;
  }
  const indexPath = path.join(__dirname, '..', '..', 'dist', 'index.html');
  return `file://${indexPath}?${params}`;
}

function getPreloadPath(): string {
  return path.join(__dirname, 'preload.js');
}

function broadcastToAll(channel: string, ...args: unknown[]): void {
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.webContents.send(channel, ...args);
  }
  if (quickPanelWin && !quickPanelWin.isDestroyed()) {
    quickPanelWin.webContents.send(channel, ...args);
  }
  for (const win of noteWindows.values()) {
    if (!win.isDestroyed()) {
      win.webContents.send(channel, ...args);
    }
  }
}

function ensureNoteBoundsOnScreen(note: StickyNote): { x: number; y: number; width: number; height: number; displayId: number } {
  const displays = screen.getAllDisplays();
  let targetDisplay =
    (note.displayId ? displays.find((d) => d.id === note.displayId) : undefined) ||
    screen.getDisplayMatching({ x: note.x, y: note.y, width: note.width, height: note.height }) ||
    screen.getPrimaryDisplay();

  const wa = targetDisplay.workArea;
  const width = Math.max(220, Math.min(note.width, wa.width));
  const height = Math.max(190, Math.min(note.height, wa.height));

  let x = note.x;
  let y = note.y;

  // Keep at least 60px visible on screen
  if (x + width < wa.x + 60 || x > wa.x + wa.width - 60) {
    x = wa.x + 60;
  }
  if (y + 40 < wa.y || y > wa.y + wa.height - 60) {
    y = wa.y + 60;
  }

  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height), displayId: targetDisplay.id };
}

function applyWindowStateFromNote(win: BrowserWindow, note: StickyNote, settings: AppSettings): void {
  if (win.isDestroyed()) return;

  win.setAlwaysOnTop(note.alwaysOnTop, 'floating');
  win.setVisibleOnAllWorkspaces(note.visibleOnAllWorkspaces, { visibleOnFullScreen: true });

  const locked = note.isLocked || settings.lockAllNotes;
  win.setMovable(!locked);
  win.setResizable(!locked);

  const clickThrough = note.isClickThrough || settings.clickThroughMode;
  win.setIgnoreMouseEvents(clickThrough, { forward: true });

  win.setOpacity(Math.max(0.35, Math.min(1, settings.opacity)));

  if (note.isVisible) {
    if (!win.isVisible()) win.showInactive();
  } else {
    if (win.isVisible()) win.hide();
  }
}

function createOrShowNoteWindow(note: StickyNote): BrowserWindow {
  const existing = noteWindows.get(note.id);
  const settings = storage.getSettings();

  if (existing && !existing.isDestroyed()) {
    applyWindowStateFromNote(existing, note, settings);
    return existing;
  }

  const safeBounds = ensureNoteBoundsOnScreen(note);

  const win = new BrowserWindow({
    x: safeBounds.x,
    y: safeBounds.y,
    width: safeBounds.width,
    height: safeBounds.height,
    minWidth: 220,
    minHeight: 190,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: !(note.isLocked || settings.lockAllNotes),
    movable: !(note.isLocked || settings.lockAllNotes),
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: note.alwaysOnTop,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  noteWindows.set(note.id, win);

  win.loadURL(getRendererUrl({ view: 'note', id: note.id }));

  win.once('ready-to-show', () => {
    const latest = storage.getNote(note.id) ?? note;
    applyWindowStateFromNote(win, latest, storage.getSettings());
  });

  const scheduleBoundsSave = () => {
    if (win.isDestroyed()) return;
    const prevTimer = boundsTimers.get(note.id);
    if (prevTimer) clearTimeout(prevTimer);

    const timer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const b = win.getBounds();
      const matchedDisplay = screen.getDisplayMatching(b);
      const updated = storage.updateNote(note.id, {
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        displayId: matchedDisplay.id,
      });
      if (updated) {
        broadcastToAll('event:notesChanged', storage.getNotes());
      }
    }, 200);
    boundsTimers.set(note.id, timer);
  };

  win.on('move', scheduleBoundsSave);
  win.on('resize', scheduleBoundsSave);

  win.on('closed', () => {
    const timer = boundsTimers.get(note.id);
    if (timer) clearTimeout(timer);
    boundsTimers.delete(note.id);
    noteWindows.delete(note.id);
  });

  return win;
}

function syncAllNoteWindows(): void {
  const notes = storage.getNotes();
  const settings = storage.getSettings();
  const activeIds = new Set(notes.map((n) => n.id));

  // Close windows for deleted notes
  for (const [id, win] of noteWindows.entries()) {
    if (!activeIds.has(id)) {
      if (!win.isDestroyed()) win.close();
      noteWindows.delete(id);
    }
  }

  // Create or update visible/existing note windows
  for (const note of notes) {
    if (note.isVisible) {
      createOrShowNoteWindow(note);
    } else {
      const win = noteWindows.get(note.id);
      if (win && !win.isDestroyed()) {
        applyWindowStateFromNote(win, note, settings);
      }
    }
  }
}

function createOrShowDashboard(tab?: string): void {
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    if (dashboardWin.isMinimized()) dashboardWin.restore();
    dashboardWin.show();
    dashboardWin.focus();
    if (tab) {
      dashboardWin.webContents.send('event:navigateTab', tab);
    }
    return;
  }

  dashboardWin = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 900,
    minHeight: 620,
    frame: false,
    title: 'PinNote Desktop',
    icon: getAppIcon(),
    backgroundColor: '#f8fafc',
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  dashboardWin.loadURL(getRendererUrl({ view: 'dashboard', tab: tab || 'dashboard' }));

  dashboardWin.once('ready-to-show', () => {
    dashboardWin?.show();
    dashboardWin?.focus();
  });

  dashboardWin.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      dashboardWin?.hide();
    }
  });

  dashboardWin.on('closed', () => {
    dashboardWin = null;
  });
}

function toggleQuickPanel(): void {
  if (quickPanelWin && !quickPanelWin.isDestroyed() && quickPanelWin.isVisible()) {
    quickPanelWin.hide();
    return;
  }

  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const wa = display.workArea;
  const panelWidth = 340;
  const panelHeight = 490;

  // Position near bottom-right of current display workArea
  const x = Math.round(wa.x + wa.width - panelWidth - 16);
  const y = Math.round(wa.y + wa.height - panelHeight - 16);

  if (quickPanelWin && !quickPanelWin.isDestroyed()) {
    quickPanelWin.setPosition(x, y);
    quickPanelWin.show();
    quickPanelWin.focus();
    return;
  }

  quickPanelWin = new BrowserWindow({
    x,
    y,
    width: panelWidth,
    height: panelHeight,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  quickPanelWin.loadURL(getRendererUrl({ view: 'quick' }));

  quickPanelWin.once('ready-to-show', () => {
    quickPanelWin?.setAlwaysOnTop(true, 'pop-up-menu');
    quickPanelWin?.show();
    quickPanelWin?.focus();
  });

  quickPanelWin.on('blur', () => {
    if (quickPanelWin && !quickPanelWin.isDestroyed()) {
      quickPanelWin.hide();
    }
  });

  quickPanelWin.on('closed', () => {
    quickPanelWin = null;
  });
}

function createNewStickyNote(partial?: Partial<StickyNote>): StickyNote {
  const settings = storage.getSettings();
  const displays = screen.getAllDisplays();
  const targetDisplay =
    (partial?.displayId ? displays.find((d) => d.id === partial.displayId) : undefined) ||
    (settings.preferredDisplayId ? displays.find((d) => d.id === settings.preferredDisplayId) : undefined) ||
    screen.getPrimaryDisplay();

  const existingCount = storage.getNotes().length;
  const offset = (existingCount % 8) * 28;
  const wa = targetDisplay.workArea;
  const x = Math.min(wa.x + 80 + offset, wa.x + wa.width - settings.defaultWidth - 20);
  const y = Math.min(wa.y + 80 + offset, wa.y + wa.height - settings.defaultHeight - 20);

  const note = storage.createNote(partial, { x, y, displayId: targetDisplay.id });
  createOrShowNoteWindow(note);
  broadcastToAll('event:notesChanged', storage.getNotes());
  return note;
}

function toggleAllNotesVisibility(): void {
  const notes = storage.getNotes();
  const anyVisible = notes.some((n) => n.isVisible);
  const targetVisible = !anyVisible;
  for (const n of notes) {
    storage.updateNote(n.id, { isVisible: targetVisible });
  }
  syncAllNoteWindows();
  broadcastToAll('event:notesChanged', storage.getNotes());
}

function registerGlobalShortcuts(): void {
  globalShortcut.unregisterAll();
  const { shortcuts } = storage.getSettings();

  const safeRegister = (accel: string, cb: () => void) => {
    if (!accel) return;
    try {
      globalShortcut.register(accel, cb);
    } catch (err) {
      console.warn(`Failed to register global shortcut ${accel}:`, err);
    }
  };

  safeRegister(shortcuts.newNote, () => createNewStickyNote());
  safeRegister(shortcuts.toggleAll, () => toggleAllNotesVisibility());
  safeRegister(shortcuts.quickPanel, () => toggleQuickPanel());
}

function setupTray(): void {
  const icon = getAppIcon().resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('PinNote Desktop - Always on Top Sticky Notes');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open PinNote',
      click: () => createOrShowDashboard('dashboard'),
    },
    {
      label: 'New Note',
      click: () => createNewStickyNote(),
    },
    { type: 'separator' },
    {
      label: 'Show All',
      click: () => {
        for (const n of storage.getNotes()) {
          storage.updateNote(n.id, { isVisible: true });
        }
        syncAllNoteWindows();
        broadcastToAll('event:notesChanged', storage.getNotes());
      },
    },
    {
      label: 'Hide All',
      click: () => {
        for (const n of storage.getNotes()) {
          storage.updateNote(n.id, { isVisible: false });
        }
        syncAllNoteWindows();
        broadcastToAll('event:notesChanged', storage.getNotes());
      },
    },
    {
      label: 'Review Today',
      click: () => createOrShowDashboard('review'),
    },
    { type: 'separator' },
    {
      label: 'Quick Control Panel',
      click: () => toggleQuickPanel(),
    },
    {
      label: 'Exit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => toggleQuickPanel());
  tray.on('double-click', () => createOrShowDashboard('dashboard'));
}

function setupIPC(): void {
  ipcMain.handle('notes:getAll', () => storage.getNotes());
  ipcMain.handle('notes:getOne', (_, id: string) => storage.getNote(id));
  ipcMain.handle('notes:create', (_, partial?: Partial<StickyNote>) => createNewStickyNote(partial));

  ipcMain.handle('notes:update', (_, id: string, patch: Partial<StickyNote>) => {
    const updated = storage.updateNote(id, patch);
    if (!updated) return null;

    const win = noteWindows.get(id);
    const settings = storage.getSettings();
    if (win && !win.isDestroyed()) {
      if (patch.displayId !== undefined && patch.displayId !== null) {
        const target = screen.getAllDisplays().find((d) => d.id === patch.displayId);
        if (target) {
          const wa = target.workArea;
          const nx = Math.round(wa.x + 60);
          const ny = Math.round(wa.y + 60);
          win.setPosition(nx, ny);
          storage.updateNote(id, { x: nx, y: ny });
        }
      }
      applyWindowStateFromNote(win, updated, settings);
    } else if (updated.isVisible) {
      createOrShowNoteWindow(updated);
    }

    const latest = storage.getNote(id) ?? updated;
    broadcastToAll('event:noteUpdated', latest);
    broadcastToAll('event:notesChanged', storage.getNotes());
    return latest;
  });

  ipcMain.handle('notes:delete', (_, id: string) => {
    const ok = storage.deleteNote(id);
    const win = noteWindows.get(id);
    if (win && !win.isDestroyed()) {
      win.close();
    }
    broadcastToAll('event:notesChanged', storage.getNotes());
    return ok;
  });

  ipcMain.handle('notes:focus', (_, id: string) => {
    const note = storage.getNote(id);
    if (!note) return;
    const updated = storage.updateNote(id, { isVisible: true });
    const win = createOrShowNoteWindow(updated ?? note);
    win.show();
    win.focus();
    broadcastToAll('event:notesChanged', storage.getNotes());
  });

  ipcMain.handle('notes:showAll', () => {
    for (const n of storage.getNotes()) {
      storage.updateNote(n.id, { isVisible: true });
    }
    syncAllNoteWindows();
    broadcastToAll('event:notesChanged', storage.getNotes());
  });

  ipcMain.handle('notes:hideAll', () => {
    for (const n of storage.getNotes()) {
      storage.updateNote(n.id, { isVisible: false });
    }
    syncAllNoteWindows();
    broadcastToAll('event:notesChanged', storage.getNotes());
  });

  ipcMain.handle('notes:pinAll', (_, pinned: boolean) => {
    for (const n of storage.getNotes()) {
      storage.updateNote(n.id, { alwaysOnTop: pinned });
    }
    syncAllNoteWindows();
    broadcastToAll('event:notesChanged', storage.getNotes());
  });

  ipcMain.handle('notes:setIgnoreMouseEvents', (_, id: string, ignore: boolean) => {
    const win = noteWindows.get(id);
    if (win && !win.isDestroyed()) {
      win.setIgnoreMouseEvents(ignore, { forward: true });
    }
  });

  // Collections
  ipcMain.handle('collections:getAll', () => storage.getCollections());
  ipcMain.handle('collections:create', (_, data) => storage.createCollection(data));
  ipcMain.handle('collections:update', (_, id, patch) => storage.updateCollection(id, patch));
  ipcMain.handle('collections:delete', (_, id) => {
    const ok = storage.deleteCollection(id);
    if (ok) broadcastToAll('event:notesChanged', storage.getNotes());
    return ok;
  });

  // Review SM-2
  ipcMain.handle('review:submit', (_, noteId, rating) => {
    const res = storage.submitReview(noteId, rating);
    if (res) {
      broadcastToAll('event:noteUpdated', res.note);
      broadcastToAll('event:notesChanged', storage.getNotes());
    }
    return res;
  });
  ipcMain.handle('review:getLogs', () => storage.getReviewLogs());

  // Settings & Displays
  ipcMain.handle('settings:get', () => storage.getSettings());
  ipcMain.handle('settings:update', (_, patch: Partial<AppSettings>) => {
    const next = storage.updateSettings(patch);
    if (patch.autoStart !== undefined && app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: next.autoStart });
    } else if (patch.autoStart !== undefined) {
      try {
        app.setLoginItemSettings({ openAtLogin: next.autoStart });
      } catch {
        // Ignore in dev if restricted
      }
    }
    if (patch.shortcuts) {
      registerGlobalShortcuts();
    }
    syncAllNoteWindows();
    broadcastToAll('event:settingsChanged', next);
    return next;
  });

  ipcMain.handle('system:getDisplays', (): DisplayInfo[] => {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d, index) => ({
      id: d.id,
      label: d.label || `Display ${index + 1}${d.id === primaryId ? ' (Primary)' : ''}`,
      bounds: d.bounds,
      workArea: d.workArea,
      isPrimary: d.id === primaryId,
    }));
  });

  // Windows
  ipcMain.handle('window:openDashboard', (_, tab?: string) => createOrShowDashboard(tab));
  ipcMain.handle('window:openQuickPanel', () => toggleQuickPanel());
  ipcMain.handle('window:closeQuickPanel', () => {
    if (quickPanelWin && !quickPanelWin.isDestroyed()) quickPanelWin.hide();
  });
  ipcMain.handle('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });
  ipcMain.handle('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });

  // Backup & Restore
  ipcMain.handle('backup:export', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export PinNote Backup',
      defaultPath: `pinnote-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (canceled || !filePath) return false;
    const payload = storage.exportBackupPayload();
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
    return true;
  });

  ipcMain.handle('backup:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Import PinNote Backup',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || filePaths.length === 0) return { success: false };
    try {
      const raw = fs.readFileSync(filePaths[0], 'utf-8');
      const parsed = JSON.parse(raw) as BackupPayload;
      const count = storage.importBackupPayload(parsed);
      syncAllNoteWindows();
      broadcastToAll('event:notesChanged', storage.getNotes());
      broadcastToAll('event:settingsChanged', storage.getSettings());
      return { success: true, count };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Invalid backup file' };
    }
  });
}

app.on('second-instance', () => {
  createOrShowDashboard('dashboard');
});

app.whenReady().then(() => {
  storage = new LocalStorageManager();
  setupIPC();
  setupTray();
  registerGlobalShortcuts();
  syncAllNoteWindows();

  // Open dashboard on first launch or if no visible notes exist
  const hasVisibleNotes = storage.getNotes().some((n) => n.isVisible);
  if (!hasVisibleNotes) {
    createOrShowDashboard('dashboard');
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  // Flush any pending bounds
  for (const [id, timer] of boundsTimers.entries()) {
    clearTimeout(timer);
    const win = noteWindows.get(id);
    if (win && !win.isDestroyed()) {
      const b = win.getBounds();
      storage.updateNote(id, { x: b.x, y: b.y, width: b.width, height: b.height });
    }
  }
});

// Keep app alive in System Tray even when all windows are closed/hidden
app.on('window-all-closed', () => {
  // Do not quit on Windows; Tray keeps running
});
