import { contextBridge, ipcRenderer } from 'electron';
import {
  AppSettings,
  Collection,
  NoteColor,
  PinNoteAPI,
  ReviewRating,
  StickyNote,
} from '../shared/types';

const api: PinNoteAPI = {
  getNotes: () => ipcRenderer.invoke('notes:getAll'),
  getNote: (id: string) => ipcRenderer.invoke('notes:getOne', id),
  createNote: (partial?: Partial<StickyNote>) => ipcRenderer.invoke('notes:create', partial),
  updateNote: (id: string, patch: Partial<StickyNote>) => ipcRenderer.invoke('notes:update', id, patch),
  deleteNote: (id: string) => ipcRenderer.invoke('notes:delete', id),
  focusNote: (id: string) => ipcRenderer.invoke('notes:focus', id),
  showAllNotes: () => ipcRenderer.invoke('notes:showAll'),
  hideAllNotes: () => ipcRenderer.invoke('notes:hideAll'),
  pinAllNotes: (pinned: boolean) => ipcRenderer.invoke('notes:pinAll', pinned),
  setNoteIgnoreMouseEvents: (id: string, ignore: boolean) =>
    ipcRenderer.invoke('notes:setIgnoreMouseEvents', id, ignore),

  getCollections: () => ipcRenderer.invoke('collections:getAll'),
  createCollection: (data: { name: string; description?: string; color: NoteColor }) =>
    ipcRenderer.invoke('collections:create', data),
  updateCollection: (id: string, patch: Partial<Collection>) =>
    ipcRenderer.invoke('collections:update', id, patch),
  deleteCollection: (id: string) => ipcRenderer.invoke('collections:delete', id),

  submitReview: (noteId: string, rating: ReviewRating) =>
    ipcRenderer.invoke('review:submit', noteId, rating),
  getReviewLogs: () => ipcRenderer.invoke('review:getLogs'),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', patch),
  getDisplays: () => ipcRenderer.invoke('system:getDisplays'),

  openDashboard: (tab?: string) => ipcRenderer.invoke('window:openDashboard', tab),
  openQuickPanel: () => ipcRenderer.invoke('window:openQuickPanel'),
  closeQuickPanel: () => ipcRenderer.invoke('window:closeQuickPanel'),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),

  exportBackup: () => ipcRenderer.invoke('backup:export'),
  importBackup: () => ipcRenderer.invoke('backup:import'),

  onNotesChanged: (cb) => {
    const handler = (_: Electron.IpcRendererEvent, notes: StickyNote[]) => cb(notes);
    ipcRenderer.on('event:notesChanged', handler);
    return () => ipcRenderer.removeListener('event:notesChanged', handler);
  },
  onNoteUpdated: (cb) => {
    const handler = (_: Electron.IpcRendererEvent, note: StickyNote) => cb(note);
    ipcRenderer.on('event:noteUpdated', handler);
    return () => ipcRenderer.removeListener('event:noteUpdated', handler);
  },
  onSettingsChanged: (cb) => {
    const handler = (_: Electron.IpcRendererEvent, settings: AppSettings) => cb(settings);
    ipcRenderer.on('event:settingsChanged', handler);
    return () => ipcRenderer.removeListener('event:settingsChanged', handler);
  },
  onNavigateTab: (cb) => {
    const handler = (_: Electron.IpcRendererEvent, tab: string) => cb(tab);
    ipcRenderer.on('event:navigateTab', handler);
    return () => ipcRenderer.removeListener('event:navigateTab', handler);
  },
};

contextBridge.exposeInMainWorld('pinnote', api);
