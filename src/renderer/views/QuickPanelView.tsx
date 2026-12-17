import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  FolderKanban,
  Lock,
  MousePointerClick,
  Pin,
  PinOff,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { AppSettings, StickyNote } from '../../shared/types';

export const QuickPanelView: React.FC = () => {
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    const load = async () => {
      const [n, s] = await Promise.all([
        window.pinnote.getNotes(),
        window.pinnote.getSettings(),
      ]);
      setNotes(n);
      setSettings(s);
    };
    load();

    const unsubNotes = window.pinnote.onNotesChanged(setNotes);
    const unsubSettings = window.pinnote.onSettingsChanged(setSettings);
    return () => {
      unsubNotes();
      unsubSettings();
    };
  }, []);

  const now = Date.now();
  const visibleCount = notes.filter((n) => n.isVisible).length;
  const dueCount = notes.filter((n) => n.nextReviewAt <= now).length;
  const isDark = settings?.theme === 'dark';

  const openTab = async (tab: string) => {
    await window.pinnote.openDashboard(tab);
    await window.pinnote.closeQuickPanel();
  };

  return (
    <div className="h-full w-full p-2.5 bg-transparent">
      <div
        className={`h-full w-full rounded-2xl shadow-sticky border flex flex-col overflow-hidden ${
          isDark
            ? 'bg-slate-900/95 border-slate-700/80 text-slate-100'
            : 'bg-white/95 border-slate-200/90 text-slate-800'
        } backdrop-blur-xl`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200/60 dark:border-slate-800 flex items-center justify-between app-drag">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-400/20 text-amber-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">PinNote Quick Control</div>
              <div className="text-[11px] opacity-60">
                {visibleCount}/{notes.length} đang hiện • {dueCount} cần ôn
              </div>
            </div>
          </div>
          <button
            onClick={() => window.pinnote.closeQuickPanel()}
            className="p-1 rounded-lg hover:bg-slate-500/10 app-no-drag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Actions */}
        <div className="p-3 space-y-2 flex-1 overflow-y-auto">
          <button
            onClick={async () => {
              await window.pinnote.createNote();
              await window.pinnote.closeQuickPanel();
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-amber-400 dark:text-slate-950 text-white font-semibold text-xs flex items-center justify-between hover:opacity-95 transition-opacity"
          >
            <span className="flex items-center gap-2">
              <Plus className="w-4 h-4" /> Create Note
            </span>
            <span className="text-[10px] opacity-70 font-mono">Ctrl+Shift+N</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => window.pinnote.showAllNotes()}
              className="py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-500" /> Show All Notes
            </button>
            <button
              onClick={() => window.pinnote.hideAllNotes()}
              className="py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <EyeOff className="w-3.5 h-3.5 text-slate-400" /> Hide All Notes
            </button>
            <button
              onClick={() => window.pinnote.pinAllNotes(true)}
              className="py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <Pin className="w-3.5 h-3.5 text-amber-500" /> Pin All
            </button>
            <button
              onClick={() => window.pinnote.pinAllNotes(false)}
              className="py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <PinOff className="w-3.5 h-3.5 text-slate-400" /> Unpin All
            </button>
          </div>

          {/* Desktop Toggles */}
          {settings && (
            <div className="pt-1 space-y-1.5">
              <button
                onClick={() =>
                  window.pinnote.updateSettings({ lockAllNotes: !settings.lockAllNotes })
                }
                className="w-full py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Lock className="w-3.5 h-3.5" /> Khóa vị trí tất cả Note
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    settings.lockAllNotes
                      ? 'bg-amber-500/20 text-amber-600'
                      : 'bg-slate-500/10 opacity-60'
                  }`}
                >
                  {settings.lockAllNotes ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                onClick={() =>
                  window.pinnote.updateSettings({ clickThroughMode: !settings.clickThroughMode })
                }
                className="w-full py-2 px-3 rounded-xl border border-slate-200/70 dark:border-slate-700 hover:bg-slate-500/10 text-xs flex items-center justify-between"
              >
                <span className="flex items-center gap-2 font-medium">
                  <MousePointerClick className="w-3.5 h-3.5" /> Click-through Mode
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    settings.clickThroughMode
                      ? 'bg-blue-500/20 text-blue-600'
                      : 'bg-slate-500/10 opacity-60'
                  }`}
                >
                  {settings.clickThroughMode ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {/* Navigation */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-1">
            <button
              onClick={() => openTab('review')}
              className="w-full py-2 px-3 rounded-xl hover:bg-slate-500/10 text-xs font-medium flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-indigo-500" /> Open Review
              </span>
              {dueCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-500 text-white text-[10px] font-bold">
                  {dueCount}
                </span>
              )}
            </button>

            <button
              onClick={() => openTab('collections')}
              className="w-full py-2 px-3 rounded-xl hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <FolderKanban className="w-3.5 h-3.5 text-emerald-500" /> Open Collections
            </button>

            <button
              onClick={() => openTab('settings')}
              className="w-full py-2 px-3 rounded-xl hover:bg-slate-500/10 text-xs font-medium flex items-center gap-2"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" /> Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
