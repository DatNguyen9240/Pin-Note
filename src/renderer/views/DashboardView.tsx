import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FolderKanban,
  LayoutDashboard,
  Lock,
  Minus,
  Monitor,
  MousePointerClick,
  Pin,
  PinOff,
  Plus,
  RotateCw,
  Search,
  Settings,
  Sparkles,
  StickyNote as StickyNoteIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Collection,
  DisplayInfo,
  NOTE_COLOR_THEMES,
  NoteColor,
  ReviewLog,
  ReviewRating,
  StickyNote,
} from '../../shared/types';

type TabKey = 'dashboard' | 'notes' | 'collections' | 'review' | 'statistics' | 'settings';

interface DashboardViewProps {
  initialTab?: string;
}

const COLORS: NoteColor[] = ['yellow', 'pink', 'blue', 'green', 'purple', 'white'];

export const DashboardView: React.FC<DashboardViewProps> = ({ initialTab }) => {
  const [activeTab, setActiveTab] = useState<TabKey>(
    (['dashboard', 'notes', 'collections', 'review', 'statistics', 'settings'].includes(
      initialTab || ''
    )
      ? initialTab
      : 'dashboard') as TabKey
  );
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [reviewLogs, setReviewLogs] = useState<ReviewLog[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);

  // All Notes filters & editor
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCollection, setFilterCollection] = useState<string>('all');
  const [editingNote, setEditingNote] = useState<StickyNote | null>(null);

  // Collections form
  const [newColName, setNewColName] = useState('');
  const [newColColor, setNewColColor] = useState<NoteColor>('blue');

  // Review state
  const [reviewMode, setReviewMode] = useState<'due' | 'unlearned' | 'all' | 'collection'>('due');
  const [reviewCollectionId, setReviewCollectionId] = useState<string>('');
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewFlipped, setReviewFlipped] = useState(false);

  // Backup status message
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadAll = async () => {
      const [n, c, l, s, d] = await Promise.all([
        window.pinnote.getNotes(),
        window.pinnote.getCollections(),
        window.pinnote.getReviewLogs(),
        window.pinnote.getSettings(),
        window.pinnote.getDisplays(),
      ]);
      setNotes(n);
      setCollections(c);
      setReviewLogs(l);
      setSettings(s);
      setDisplays(d);
      if (c.length > 0) setReviewCollectionId(c[0].id);
    };
    loadAll();

    const unsubNotes = window.pinnote.onNotesChanged(setNotes);
    const unsubSettings = window.pinnote.onSettingsChanged(setSettings);
    const unsubNav = window.pinnote.onNavigateTab((tab) => {
      if (['dashboard', 'notes', 'collections', 'review', 'statistics', 'settings'].includes(tab)) {
        setActiveTab(tab as TabKey);
      }
    });

    return () => {
      unsubNotes();
      unsubSettings();
      unsubNav();
    };
  }, []);

  const isDark = settings?.theme === 'dark';

  const now = Date.now();
  const dueNotes = useMemo(() => notes.filter((n) => n.nextReviewAt <= now), [notes, now]);
  const unlearnedNotes = useMemo(() => notes.filter((n) => n.studyStatus === 'unlearned'), [notes]);
  const masteredNotes = useMemo(() => notes.filter((n) => n.studyStatus === 'mastered'), [notes]);
  const visibleNotes = useMemo(() => notes.filter((n) => n.isVisible), [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      const matchesCol = filterCollection === 'all' || n.collectionId === filterCollection;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.frontContent.toLowerCase().includes(q) ||
        n.backContent.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCol && matchesSearch;
    });
  }, [notes, filterCollection, searchQuery]);

  const reviewQueue = useMemo(() => {
    if (reviewMode === 'due') return notes.filter((n) => n.nextReviewAt <= Date.now());
    if (reviewMode === 'unlearned') return notes.filter((n) => n.studyStatus === 'unlearned');
    if (reviewMode === 'collection') return notes.filter((n) => n.collectionId === reviewCollectionId);
    return notes;
  }, [notes, reviewMode, reviewCollectionId]);

  const currentReviewCard = reviewQueue[reviewIndex] ?? null;

  const handleReviewSubmit = async (rating: ReviewRating) => {
    if (!currentReviewCard) return;
    await window.pinnote.submitReview(currentReviewCard.id, rating);
    const logs = await window.pinnote.getReviewLogs();
    setReviewLogs(logs);
    setReviewFlipped(false);
    setReviewIndex((idx) => (idx + 1 >= reviewQueue.length ? 0 : idx));
  };

  const handleCreateNote = async () => {
    const created = await window.pinnote.createNote({
      collectionId: filterCollection !== 'all' ? filterCollection : collections[0]?.id,
    });
    setEditingNote(created);
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    await window.pinnote.createCollection({ name: newColName.trim(), color: newColColor });
    const cols = await window.pinnote.getCollections();
    setCollections(cols);
    setNewColName('');
  };

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'notes', label: 'All Notes', icon: <StickyNoteIcon className="w-4 h-4" />, badge: notes.length },
    { key: 'collections', label: 'Collections', icon: <FolderKanban className="w-4 h-4" /> },
    { key: 'review', label: 'Review', icon: <BookOpen className="w-4 h-4" />, badge: dueNotes.length || undefined },
    { key: 'statistics', label: 'Statistics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  // Last 7 days review counts
  const last7DaysStats = useMemo(() => {
    const days: { label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      const count = reviewLogs.filter((l) => l.reviewedAt >= start && l.reviewedAt < end).length;
      days.push({
        label: d.toLocaleDateString('vi-VN', { weekday: 'short' }),
        count,
      });
    }
    return days;
  }, [reviewLogs]);

  return (
    <div
      className={`h-full w-full flex flex-col overflow-hidden ${
        isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Custom Frameless Titlebar */}
      <div className="h-11 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 app-drag bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-sm tracking-tight">PINNOTE DESKTOP</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-700 dark:text-amber-300 font-medium">
            Always on Top Sticky Notes
          </span>
        </div>

        <div className="flex items-center gap-1 app-no-drag">
          <button
            onClick={() => window.pinnote.minimizeWindow()}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800"
            title="Thu nhỏ"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={() => window.pinnote.closeWindow()}
            className="p-1.5 rounded-lg hover:bg-red-500/15 hover:text-red-500"
            title="Ẩn xuống System Tray"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside className="w-56 border-r border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between bg-white/60 dark:bg-slate-900/50 shrink-0">
          <div className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                  activeTab === item.key
                    ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 shadow-sm'
                    : 'hover:bg-slate-200/60 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full font-bold ${
                      activeTab === item.key
                        ? 'bg-white/20 text-current'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={handleCreateNote}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" /> Tạo Sticky Note mới
            </button>
            <div className="text-[11px] text-center opacity-55">
              Ctrl+Shift+N • Ctrl+Shift+H
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          {statusMsg && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
              {statusMsg}
            </div>
          )}

          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 max-w-5xl">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Tổng quan Desktop</h1>
                <p className="text-sm opacity-65 mt-0.5">
                  Quản lý tất cả Sticky Notes đang ghim trên màn hình Windows của bạn.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="text-xs font-medium opacity-60">Tổng số Notes</div>
                  <div className="text-3xl font-bold mt-1">{notes.length}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="text-xs font-medium opacity-60">Đang hiện trên Desktop</div>
                  <div className="text-3xl font-bold mt-1 text-emerald-500">{visibleNotes.length}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="text-xs font-medium opacity-60">Đến hạn ôn tập</div>
                  <div className="text-3xl font-bold mt-1 text-indigo-500">{dueNotes.length}</div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="text-xs font-medium opacity-60">Đã thuộc</div>
                  <div className="text-3xl font-bold mt-1 text-amber-500">{masteredNotes.length}</div>
                </div>
              </div>

              {/* Quick Desktop Actions */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => window.pinnote.showAllNotes()}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-500" /> Hiện tất cả
                </button>
                <button
                  onClick={() => window.pinnote.hideAllNotes()}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5" /> Ẩn tất cả
                </button>
                <button
                  onClick={() => window.pinnote.pinAllNotes(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Pin className="w-3.5 h-3.5 text-amber-500" /> Ghim Always on Top tất cả
                </button>
                <button
                  onClick={() => window.pinnote.pinAllNotes(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <PinOff className="w-3.5 h-3.5" /> Bỏ ghim tất cả
                </button>
                <button
                  onClick={() => setActiveTab('review')}
                  className="ml-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Ôn tập ngay ({dueNotes.length})
                </button>
              </div>

              {/* Recent Notes Grid */}
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider opacity-60 mb-3">
                  Ghi chú gần đây
                </h2>
                <div className="grid grid-cols-3 gap-4">
                  {notes.slice(0, 6).map((note) => {
                    const theme = NOTE_COLOR_THEMES[note.color];
                    return (
                      <div
                        key={note.id}
                        className="rounded-2xl p-4 border shadow-sm flex flex-col justify-between min-h-[150px]"
                        style={{
                          backgroundColor: theme.bg,
                          borderColor: theme.border,
                          color: theme.text,
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="font-bold text-sm truncate">{note.title}</span>
                            {note.alwaysOnTop && <Pin className="w-3.5 h-3.5 shrink-0" />}
                          </div>
                          <p className="text-xs opacity-80 line-clamp-3 whitespace-pre-wrap">
                            {note.frontContent}
                          </p>
                        </div>
                        <div className="pt-3 flex items-center justify-between">
                          <span className="text-[10px] font-medium opacity-70">
                            {note.isVisible ? 'Đang hiện' : 'Đang ẩn'}
                          </span>
                          <button
                            onClick={() => window.pinnote.focusNote(note.id)}
                            className="px-2.5 py-1 rounded-lg bg-black/10 hover:bg-black/15 text-[11px] font-semibold"
                          >
                            Mở trên Desktop
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ALL NOTES */}
          {activeTab === 'notes' && (
            <div className="space-y-4 max-w-5xl">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm tiêu đề, nội dung, tag..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <select
                  value={filterCollection}
                  onChange={(e) => setFilterCollection(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  <option value="all">Tất cả Collections</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleCreateNote}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-400 dark:text-slate-950 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Tạo Note
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4">
                {filteredNotes.map((note) => {
                  const theme = NOTE_COLOR_THEMES[note.color];
                  return (
                    <div
                      key={note.id}
                      className="rounded-2xl p-4 border shadow-sm flex flex-col justify-between min-h-[175px]"
                      style={{
                        backgroundColor: theme.bg,
                        borderColor: theme.border,
                        color: theme.text,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm truncate">{note.title}</span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() =>
                                window.pinnote.updateNote(note.id, { alwaysOnTop: !note.alwaysOnTop })
                              }
                              className={`p-1 rounded-md hover:bg-black/10 ${
                                note.alwaysOnTop ? 'opacity-100' : 'opacity-40'
                              }`}
                              title="Always on Top"
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                window.pinnote.updateNote(note.id, { isVisible: !note.isVisible })
                              }
                              className="p-1 rounded-md hover:bg-black/10"
                              title={note.isVisible ? 'Ẩn khỏi Desktop' : 'Hiện lên Desktop'}
                            >
                              {note.isVisible ? (
                                <Eye className="w-3.5 h-3.5" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5 opacity-50" />
                              )}
                            </button>
                          </div>
                        </div>
                        <p className="text-xs opacity-85 line-clamp-3 whitespace-pre-wrap">
                          {note.frontContent}
                        </p>
                        {note.backContent && (
                          <p className="text-[11px] opacity-65 mt-2 pt-2 border-t border-black/10 line-clamp-2">
                            {note.backContent}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 flex items-center justify-between">
                        <button
                          onClick={() => setEditingNote(note)}
                          className="px-2.5 py-1 rounded-lg bg-black/10 hover:bg-black/15 text-[11px] font-semibold"
                        >
                          Chỉnh sửa
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => window.pinnote.focusNote(note.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                          >
                            Ghim lên
                          </button>
                          <button
                            onClick={() => window.pinnote.deleteNote(note.id)}
                            className="p-1 rounded-lg hover:bg-red-500/20 text-red-700"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: COLLECTIONS */}
          {activeTab === 'collections' && (
            <div className="space-y-6 max-w-4xl">
              <h1 className="text-2xl font-bold tracking-tight">Collections</h1>

              <form
                onSubmit={handleCreateCollection}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3"
              >
                <input
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Tên collection mới (ví dụ: IELTS, Work, Formulas)..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
                <div className="flex items-center gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setNewColColor(c)}
                      className={`w-6 h-6 rounded-full border ${
                        newColColor === c ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                      style={{ backgroundColor: NOTE_COLOR_THEMES[c].swatch }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-400 dark:text-slate-950 text-white text-sm font-semibold"
                >
                  Thêm
                </button>
              </form>

              <div className="grid grid-cols-2 gap-4">
                {collections.map((col) => {
                  const count = notes.filter((n) => n.collectionId === col.id).length;
                  const theme = NOTE_COLOR_THEMES[col.color];
                  return (
                    <div
                      key={col.id}
                      className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center font-bold"
                          style={{ backgroundColor: theme.swatch, color: theme.text }}
                        >
                          {count}
                        </div>
                        <div>
                          <div className="font-bold">{col.name}</div>
                          <div className="text-xs opacity-60">{count} ghi chú</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setReviewMode('collection');
                            setReviewCollectionId(col.id);
                            setReviewIndex(0);
                            setReviewFlipped(false);
                            setActiveTab('review');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                        >
                          Ôn tập
                        </button>
                        {collections.length > 1 && (
                          <button
                            onClick={async () => {
                              await window.pinnote.deleteCollection(col.id);
                              setCollections(await window.pinnote.getCollections());
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: REVIEW (SM-2) */}
          {activeTab === 'review' && (
            <div className="space-y-6 max-w-3xl mx-auto">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">Ôn tập SM-2 Spaced Repetition</h1>
                  <p className="text-xs opacity-65">
                    Còn {reviewQueue.length} thẻ trong hàng đợi ôn tập.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(
                    [
                      { key: 'due', label: `Đến hạn (${dueNotes.length})` },
                      { key: 'unlearned', label: `Chưa nhớ (${unlearnedNotes.length})` },
                      { key: 'all', label: `Tất cả (${notes.length})` },
                      { key: 'collection', label: 'Theo Collection' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.key}
                      onClick={() => {
                        setReviewMode(m.key);
                        setReviewIndex(0);
                        setReviewFlipped(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        reviewMode === m.key
                          ? 'bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {reviewMode === 'collection' && (
                <select
                  value={reviewCollectionId}
                  onChange={(e) => {
                    setReviewCollectionId(e.target.value);
                    setReviewIndex(0);
                    setReviewFlipped(false);
                  }}
                  className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                >
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              {currentReviewCard ? (
                <div className="space-y-4">
                  <div
                    className="h-80 perspective-1200 cursor-pointer"
                    onClick={() => setReviewFlipped((f) => !f)}
                  >
                    <motion.div
                      className="relative w-full h-full preserve-3d"
                      animate={{ rotateY: reviewFlipped ? 180 : 0 }}
                      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {/* Front */}
                      <div
                        className="absolute inset-0 backface-hidden rounded-3xl p-8 shadow-sticky border flex flex-col justify-between"
                        style={{
                          backgroundColor: NOTE_COLOR_THEMES[currentReviewCard.color].bg,
                          borderColor: NOTE_COLOR_THEMES[currentReviewCard.color].border,
                          color: NOTE_COLOR_THEMES[currentReviewCard.color].text,
                        }}
                      >
                        <div className="flex items-center justify-between text-xs opacity-60 font-semibold">
                          <span>MẶT TRƯỚC • {currentReviewCard.title}</span>
                          <span className="flex items-center gap-1">
                            <RotateCw className="w-3.5 h-3.5" /> Click để lật
                          </span>
                        </div>
                        <div className="text-xl font-medium text-center whitespace-pre-wrap my-auto">
                          {currentReviewCard.frontContent}
                        </div>
                        <div className="text-xs opacity-60 text-center">
                          Interval hiện tại: {currentReviewCard.interval} ngày • Ease:{' '}
                          {currentReviewCard.easeFactor}
                        </div>
                      </div>

                      {/* Back */}
                      <div
                        className="absolute inset-0 backface-hidden rounded-3xl p-8 shadow-sticky border flex flex-col justify-between"
                        style={{
                          transform: 'rotateY(180deg)',
                          backgroundColor: NOTE_COLOR_THEMES[currentReviewCard.color].bgBack,
                          borderColor: NOTE_COLOR_THEMES[currentReviewCard.color].border,
                          color: NOTE_COLOR_THEMES[currentReviewCard.color].text,
                        }}
                      >
                        <div className="text-xs opacity-60 font-semibold">MẶT SAU • ĐÁP ÁN</div>
                        <div className="my-auto text-center space-y-3">
                          <div className="text-xl font-medium whitespace-pre-wrap">
                            {currentReviewCard.backContent || 'Chưa có nội dung mặt sau'}
                          </div>
                          {currentReviewCard.backExample && (
                            <div className="text-sm italic opacity-80 bg-black/5 p-3 rounded-xl">
                              {currentReviewCard.backExample}
                            </div>
                          )}
                        </div>
                        <div className="text-xs opacity-60 text-center">
                          Chọn mức độ ghi nhớ bên dưới
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* SM-2 Rating Buttons */}
                  <div className="grid grid-cols-4 gap-3">
                    <button
                      onClick={() => handleReviewSubmit('again')}
                      className="py-3 px-4 rounded-2xl bg-red-500/15 hover:bg-red-500/25 text-red-600 dark:text-red-400 font-bold text-sm"
                    >
                      Again <span className="block text-[11px] font-normal opacity-75">10 phút</span>
                    </button>
                    <button
                      onClick={() => handleReviewSubmit('hard')}
                      className="py-3 px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 font-bold text-sm"
                    >
                      Hard <span className="block text-[11px] font-normal opacity-75">Ngắn lại</span>
                    </button>
                    <button
                      onClick={() => handleReviewSubmit('good')}
                      className="py-3 px-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 font-bold text-sm"
                    >
                      Good <span className="block text-[11px] font-normal opacity-75">Chuẩn SM-2</span>
                    </button>
                    <button
                      onClick={() => handleReviewSubmit('easy')}
                      className="py-3 px-4 rounded-2xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-700 dark:text-blue-400 font-bold text-sm"
                    >
                      Easy <span className="block text-[11px] font-normal opacity-75">Dài hơn</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
                  <div className="text-lg font-bold">Tuyệt vời! Không còn thẻ nào cần ôn.</div>
                  <p className="text-sm opacity-60">
                    Bạn đã hoàn thành toàn bộ thẻ trong chế độ này.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: STATISTICS */}
          {activeTab === 'statistics' && (
            <div className="space-y-6 max-w-4xl">
              <h1 className="text-2xl font-bold tracking-tight">Thống kê học tập</h1>

              <div className="grid grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs opacity-60">Chưa nhớ</div>
                  <div className="text-3xl font-bold text-red-500 mt-1">{unlearnedNotes.length}</div>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs opacity-60">Cần ôn lại</div>
                  <div className="text-3xl font-bold text-amber-500 mt-1">
                    {notes.filter((n) => n.studyStatus === 'review').length}
                  </div>
                </div>
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs opacity-60">Đã nhớ</div>
                  <div className="text-3xl font-bold text-emerald-500 mt-1">
                    {masteredNotes.length}
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold mb-4">Lượt ôn tập 7 ngày gần đây ({reviewLogs.length} tổng)</h2>
                <div className="flex items-end gap-4 h-40">
                  {last7DaysStats.map((d, idx) => {
                    const max = Math.max(1, ...last7DaysStats.map((x) => x.count));
                    const heightPct = Math.round((d.count / max) * 100);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-xs font-bold">{d.count}</span>
                        <div
                          className="w-full max-w-[40px] rounded-t-xl bg-indigo-500/80 transition-all"
                          style={{ height: `${Math.max(8, heightPct)}%` }}
                        />
                        <span className="text-[11px] opacity-60">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === 'settings' && settings && (
            <div className="space-y-6 max-w-3xl">
              <h1 className="text-2xl font-bold tracking-tight">Cài đặt hệ thống</h1>

              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">Always on Top mặc định</div>
                    <div className="text-xs opacity-60">Note mới tạo luôn nổi trên các ứng dụng khác</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.defaultAlwaysOnTop}
                    onChange={(e) =>
                      window.pinnote.updateSettings({ defaultAlwaysOnTop: e.target.checked })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">Khởi động cùng Windows</div>
                    <div className="text-xs opacity-60">Tự động mở PinNote và khôi phục sticky notes khi bật máy</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoStart}
                    onChange={(e) => window.pinnote.updateSettings({ autoStart: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" /> Khóa vị trí tất cả Notes
                    </div>
                    <div className="text-xs opacity-60">Tránh vô tình kéo thả hoặc thay đổi kích thước</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.lockAllNotes}
                    onChange={(e) => window.pinnote.updateSettings({ lockAllNotes: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-1.5">
                      <MousePointerClick className="w-3.5 h-3.5" /> Click-through Mode
                    </div>
                    <div className="text-xs opacity-60">Cho phép click xuyên qua note xuống ứng dụng bên dưới</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.clickThroughMode}
                    onChange={(e) =>
                      window.pinnote.updateSettings({ clickThroughMode: e.target.checked })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">Hiển thị trên tất cả Virtual Desktops</div>
                    <div className="text-xs opacity-60">Giữ sticky notes khi chuyển màn hình ảo Windows</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.visibleOnAllWorkspaces}
                    onChange={(e) =>
                      window.pinnote.updateSettings({ visibleOnAllWorkspaces: e.target.checked })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="font-semibold text-sm">Giao diện (Dark / Light Mode)</div>
                  </div>
                  <select
                    value={settings.theme}
                    onChange={(e) =>
                      window.pinnote.updateSettings({ theme: e.target.value as 'light' | 'dark' })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
                  >
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">Màu Note mặc định</div>
                  <div className="flex items-center gap-2">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => window.pinnote.updateSettings({ defaultColor: c })}
                        className={`w-6 h-6 rounded-full border ${
                          settings.defaultColor === c ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                        }`}
                        style={{ backgroundColor: NOTE_COLOR_THEMES[c].swatch }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">Độ trong suốt (Opacity): {Math.round(settings.opacity * 100)}%</div>
                  <input
                    type="range"
                    min={0.4}
                    max={1}
                    step={0.02}
                    value={settings.opacity}
                    onChange={(e) =>
                      window.pinnote.updateSettings({ opacity: parseFloat(e.target.value) })
                    }
                    className="w-44 accent-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">Kích thước mặc định (W × H)</div>
                  <div className="flex items-center gap-2 text-sm">
                    <input
                      type="number"
                      min={220}
                      max={700}
                      value={settings.defaultWidth}
                      onChange={(e) =>
                        window.pinnote.updateSettings({ defaultWidth: Number(e.target.value) || 300 })
                      }
                      className="w-20 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
                    />
                    <span>×</span>
                    <input
                      type="number"
                      min={190}
                      max={700}
                      value={settings.defaultHeight}
                      onChange={(e) =>
                        window.pinnote.updateSettings({ defaultHeight: Number(e.target.value) || 280 })
                      }
                      className="w-20 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm flex items-center gap-1.5">
                    <Monitor className="w-4 h-4" /> Màn hình mặc định
                  </div>
                  <select
                    value={settings.preferredDisplayId ?? ''}
                    onChange={(e) =>
                      window.pinnote.updateSettings({
                        preferredDisplayId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
                  >
                    <option value="">Màn hình chính (Primary)</option>
                    {displays.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label} ({d.bounds.width}×{d.bounds.height})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Global Shortcuts */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="font-bold text-sm">Phím tắt toàn hệ thống (Global Shortcuts)</div>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block opacity-60 mb-1">Tạo Note mới</label>
                    <input
                      value={settings.shortcuts.newNote}
                      onChange={(e) =>
                        window.pinnote.updateSettings({
                          shortcuts: { ...settings.shortcuts, newNote: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block opacity-60 mb-1">Ẩn / Hiện tất cả</label>
                    <input
                      value={settings.shortcuts.toggleAll}
                      onChange={(e) =>
                        window.pinnote.updateSettings({
                          shortcuts: { ...settings.shortcuts, toggleAll: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block opacity-60 mb-1">Quick Control Panel</label>
                    <input
                      value={settings.shortcuts.quickPanel}
                      onChange={(e) =>
                        window.pinnote.updateSettings({
                          shortcuts: { ...settings.shortcuts, quickPanel: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Backup / Restore */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm">Sao lưu & Khôi phục dữ liệu (Backup / Restore)</div>
                  <div className="text-xs opacity-60">Xuất hoặc nhập toàn bộ Notes, Collections và lịch sử ôn tập (.json)</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      const ok = await window.pinnote.exportBackup();
                      if (ok) showToast('Đã xuất file sao lưu thành công!');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Backup
                  </button>
                  <button
                    onClick={async () => {
                      const res = await window.pinnote.importBackup();
                      if (res.success) {
                        showToast(`Đã khôi phục ${res.count} ghi chú!`);
                      } else if (res.error) {
                        showToast(`Lỗi: ${res.error}`);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-amber-400 dark:text-slate-950 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import Backup
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Edit Note Modal */}
      {editingNote && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">Chỉnh sửa Sticky Note</h3>
              <button onClick={() => setEditingNote(null)} className="p-1 rounded-lg hover:bg-slate-500/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={editingNote.title}
              onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
              placeholder="Tiêu đề"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold"
            />
            <textarea
              value={editingNote.frontContent}
              onChange={(e) => setEditingNote({ ...editingNote, frontContent: e.target.value })}
              placeholder="Mặt trước"
              rows={3}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
            />
            <textarea
              value={editingNote.backContent}
              onChange={(e) => setEditingNote({ ...editingNote, backContent: e.target.value })}
              placeholder="Mặt sau (Nghĩa / Giải thích)"
              rows={3}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
            />
            <input
              value={editingNote.backExample}
              onChange={(e) => setEditingNote({ ...editingNote, backExample: e.target.value })}
              placeholder="Ví dụ minh họa"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setEditingNote({ ...editingNote, color: c })}
                    className={`w-6 h-6 rounded-full border ${
                      editingNote.color === c ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                    }`}
                    style={{ backgroundColor: NOTE_COLOR_THEMES[c].swatch }}
                  />
                ))}
              </div>
              <select
                value={editingNote.collectionId}
                onChange={(e) => setEditingNote({ ...editingNote, collectionId: e.target.value })}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingNote(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Đóng
              </button>
              <button
                onClick={async () => {
                  await window.pinnote.updateNote(editingNote.id, editingNote);
                  setEditingNote(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-amber-400 dark:text-slate-950 text-white text-xs font-semibold"
              >
                Lưu & Cập nhật
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
