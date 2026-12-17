import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  EyeOff,
  Lock,
  Monitor,
  MousePointerClick,
  Palette,
  Pencil,
  Pin,
  PinOff,
  RotateCw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  AppSettings,
  DisplayInfo,
  NOTE_COLOR_THEMES,
  NoteColor,
  StickyNote,
  StudyStatus,
} from '../../shared/types';

interface StickyNoteViewProps {
  noteId: string;
}

const COLORS: NoteColor[] = ['yellow', 'pink', 'blue', 'green', 'purple', 'white'];

export const StickyNoteView: React.FC<StickyNoteViewProps> = ({ noteId }) => {
  const [note, setNote] = useState<StickyNote | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Edit form state
  const [title, setTitle] = useState('');
  const [frontContent, setFrontContent] = useState('');
  const [backContent, setBackContent] = useState('');
  const [backExample, setBackExample] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const [n, s, d] = await Promise.all([
        window.pinnote.getNote(noteId),
        window.pinnote.getSettings(),
        window.pinnote.getDisplays(),
      ]);
      if (!mounted) return;
      if (n) {
        setNote(n);
        setTitle(n.title);
        setFrontContent(n.frontContent);
        setBackContent(n.backContent);
        setBackExample(n.backExample);
        setTagsInput(n.tags.join(', '));
      }
      setSettings(s);
      setDisplays(d);
    };
    load();

    const unsubNote = window.pinnote.onNoteUpdated((updated) => {
      if (updated.id === noteId) {
        setNote(updated);
      }
    });
    const unsubSettings = window.pinnote.onSettingsChanged((s) => {
      setSettings(s);
    });

    return () => {
      mounted = false;
      unsubNote();
      unsubSettings();
    };
  }, [noteId]);

  if (!note) {
    return null;
  }

  const theme = NOTE_COLOR_THEMES[note.color] ?? NOTE_COLOR_THEMES.yellow;
  const isLocked = note.isLocked || Boolean(settings?.lockAllNotes);

  const patchNote = async (patch: Partial<StickyNote>) => {
    const updated = await window.pinnote.updateNote(note.id, patch);
    if (updated) setNote(updated);
  };

  const handleSaveEdit = async (exitEdit = true) => {
    const firstLine = frontContent.split('\n')[0]?.trim();
    const derivedTitle = title.trim() || firstLine?.slice(0, 40) || 'Ghi chú';
    await patchNote({
      title: derivedTitle,
      frontContent,
      backContent,
    });
    if (exitEdit) {
      setIsEditing(false);
    }
  };

  const handleFlip = async () => {
    if (isEditing) {
      await handleSaveEdit(false);
    }
    patchNote({ isFlipped: !note.isFlipped });
  };

  const handleStatusChange = (e: React.MouseEvent, status: StudyStatus) => {
    e.stopPropagation();
    patchNote({ studyStatus: status });
  };

  return (
    <div className="h-full w-full p-2.5 bg-transparent">
      <div
        className="h-full w-full rounded-[14px] shadow-sticky flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-sticky-hover relative"
        style={{
          backgroundColor: theme.bg,
          border: `1px solid ${theme.border}`,
          color: theme.text,
        }}
      >
        {/* Top Header Bar */}
        <div
          className={`h-9 px-2.5 flex items-center justify-between shrink-0 ${
            isLocked ? '' : 'app-drag cursor-grab active:cursor-grabbing'
          }`}
          style={{
            backgroundColor: theme.header,
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-1">
            {note.alwaysOnTop && (
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: theme.accent }}
                title="Always on Top"
              />
            )}
            <span className="text-xs font-semibold truncate" title={note.title}>
              {note.title || 'Ghi chú'}
            </span>
            {isLocked && <Lock className="w-3 h-3 shrink-0 opacity-60" />}
          </div>

          <div className="flex items-center gap-0.5 app-no-drag">
            <button
              onClick={() => patchNote({ alwaysOnTop: !note.alwaysOnTop })}
              title={note.alwaysOnTop ? 'Bỏ ghim Always on Top' : 'Ghim Always on Top'}
              className={`p-1 rounded-md transition-colors hover:bg-black/10 ${
                note.alwaysOnTop ? 'opacity-100' : 'opacity-45'
              }`}
            >
              {note.alwaysOnTop ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={handleFlip}
              title="Lật thẻ (Flip 180°)"
              className="p-1 rounded-md transition-colors hover:bg-black/10"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => (isEditing ? handleSaveEdit(true) : setIsEditing(true))}
              title={isEditing ? 'Lưu thay đổi' : 'Chỉnh sửa'}
              className="p-1 rounded-md transition-colors hover:bg-black/10"
            >
              {isEditing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => setShowMenu((v) => !v)}
              title="Màu sắc & Tùy chọn"
              className="p-1 rounded-md transition-colors hover:bg-black/10"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => patchNote({ isVisible: false })}
              title="Ẩn note khỏi Desktop"
              className="p-1 rounded-md transition-colors hover:bg-black/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Color & Options Popover */}
        {showMenu && (
          <div
            className="absolute top-10 right-2 z-50 w-56 rounded-xl bg-white/95 backdrop-blur-md shadow-xl border border-slate-200/80 p-2.5 text-slate-800 text-xs app-no-drag"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-semibold text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
              Màu sắc
            </div>
            <div className="flex items-center gap-1.5 mb-2.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    patchNote({ color: c });
                    setShowMenu(false);
                  }}
                  className={`w-6 h-6 rounded-full border transition-transform hover:scale-110 ${
                    note.color === c ? 'ring-2 ring-slate-700 ring-offset-1' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: NOTE_COLOR_THEMES[c].swatch }}
                  title={NOTE_COLOR_THEMES[c].name}
                />
              ))}
            </div>

            <div className="space-y-1 border-t border-slate-100 pt-2">
              <button
                onClick={() => {
                  patchNote({ isLocked: !note.isLocked });
                  setShowMenu(false);
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100"
              >
                <span className="flex items-center gap-1.5">
                  {note.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {note.isLocked ? 'Mở khóa vị trí' : 'Khóa vị trí'}
                </span>
              </button>

              <button
                onClick={() => {
                  patchNote({ isClickThrough: !note.isClickThrough });
                  setShowMenu(false);
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100"
              >
                <span className="flex items-center gap-1.5">
                  <MousePointerClick className="w-3.5 h-3.5" />
                  Click-through
                </span>
                <span className="text-[10px] font-semibold text-slate-500">
                  {note.isClickThrough ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                onClick={() => {
                  patchNote({ visibleOnAllWorkspaces: !note.visibleOnAllWorkspaces });
                  setShowMenu(false);
                }}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-100"
              >
                <span>Mọi Virtual Desktop</span>
                <span className="text-[10px] font-semibold text-slate-500">
                  {note.visibleOnAllWorkspaces ? 'ON' : 'OFF'}
                </span>
              </button>

              {displays.length > 1 && (
                <div className="pt-1 border-t border-slate-100">
                  <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                    <Monitor className="w-3 h-3" /> Ghim vào màn hình
                  </div>
                  {displays.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => {
                        patchNote({ displayId: d.id });
                        setShowMenu(false);
                      }}
                      className={`w-full text-left px-2 py-1 rounded-md hover:bg-slate-100 truncate ${
                        note.displayId === d.id ? 'font-semibold text-blue-600' : ''
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => patchNote({ isVisible: false })}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
              >
                <EyeOff className="w-3.5 h-3.5" /> Ẩn ghi chú
              </button>

              <button
                onClick={() => window.pinnote.deleteNote(note.id)}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-red-50 text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa vĩnh viễn
              </button>
            </div>
          </div>
        )}

        {/* Body: 3D Flip Card (1 box per side when editing) */}
        <div
          className={`flex-1 perspective-1200 p-3 overflow-hidden ${
            isEditing ? '' : 'cursor-pointer'
          }`}
          onClick={isEditing ? undefined : handleFlip}
        >
          <motion.div
            className="relative w-full h-full preserve-3d"
            animate={{ rotateY: note.isFlipped ? 180 : 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* FRONT FACE */}
            <div className="absolute inset-0 backface-hidden flex flex-col justify-between">
              {isEditing ? (
                <div className="flex-1 flex flex-col gap-2 app-no-drag h-full">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-55">
                    <span>Mặt trước • Nhập nội dung</span>
                    <button
                      onClick={handleFlip}
                      className="px-2 py-0.5 rounded-md bg-black/10 hover:bg-black/15 text-[10px] font-semibold flex items-center gap-1"
                    >
                      <RotateCw className="w-3 h-3" /> Lật sang mặt sau
                    </button>
                  </div>
                  <textarea
                    autoFocus={!note.isFlipped}
                    spellCheck={false}
                    value={frontContent}
                    onChange={(e) => setFrontContent(e.target.value)}
                    onBlur={() => handleSaveEdit(false)}
                    placeholder="Nhập nội dung mặt trước..."
                    className="flex-1 w-full p-2.5 rounded-xl bg-white/65 border border-black/10 text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-black/15"
                  />
                  <div className="flex justify-end gap-1.5 shrink-0">
                    <button
                      onClick={() => handleSaveEdit(true)}
                      className="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium"
                    >
                      Xong
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="overflow-y-auto pr-1 flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-45 mb-1">
                      Mặt trước • Click để lật
                    </div>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap select-text">
                      {note.frontContent || (
                        <span className="opacity-45 italic">Nhấn nút bút chì để nhập nội dung...</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex flex-wrap gap-1">
                      {note.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-black/5"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        note.studyStatus === 'mastered'
                          ? 'bg-emerald-600/15 text-emerald-900'
                          : note.studyStatus === 'review'
                          ? 'bg-amber-600/15 text-amber-900'
                          : 'bg-black/10'
                      }`}
                    >
                      {note.studyStatus === 'mastered'
                        ? 'Đã nhớ'
                        : note.studyStatus === 'review'
                        ? 'Cần ôn lại'
                        : 'Chưa nhớ'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* BACK FACE */}
            <div
              className="absolute inset-0 backface-hidden flex flex-col justify-between rounded-lg"
              style={{ transform: 'rotateY(180deg)' }}
            >
              {isEditing ? (
                <div className="flex-1 flex flex-col gap-2 app-no-drag h-full">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-55">
                    <span>Mặt sau • Nhập nghĩa / giải thích</span>
                    <button
                      onClick={handleFlip}
                      className="px-2 py-0.5 rounded-md bg-black/10 hover:bg-black/15 text-[10px] font-semibold flex items-center gap-1"
                    >
                      <RotateCw className="w-3 h-3" /> Lật về mặt trước
                    </button>
                  </div>
                  <textarea
                    autoFocus={note.isFlipped}
                    spellCheck={false}
                    value={backContent}
                    onChange={(e) => setBackContent(e.target.value)}
                    onBlur={() => handleSaveEdit(false)}
                    placeholder="Nhập nội dung mặt sau..."
                    className="flex-1 w-full p-2.5 rounded-xl bg-white/65 border border-black/10 text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-black/15"
                  />
                  <div className="flex justify-end gap-1.5 shrink-0">
                    <button
                      onClick={() => handleSaveEdit(true)}
                      className="px-3 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium"
                    >
                      Xong
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="overflow-y-auto pr-1 flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-45 mb-1">
                      Mặt sau • Nghĩa & Giải thích
                    </div>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap select-text">
                      {note.backContent || (
                        <span className="opacity-45 italic">Chưa có nội dung mặt sau.</span>
                      )}
                    </div>
                    {note.backExample && (
                      <div className="mt-2.5 p-2 rounded-lg bg-black/5 text-xs italic opacity-85 whitespace-pre-wrap">
                        {note.backExample}
                      </div>
                    )}
                  </div>

                  {/* Study Status Quick Buttons */}
                  <div
                    className="pt-2 flex items-center justify-between gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {(
                      [
                        { key: 'unlearned', label: 'Chưa nhớ' },
                        { key: 'review', label: 'Cần ôn lại' },
                        { key: 'mastered', label: 'Đã nhớ' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        onClick={(e) => handleStatusChange(e, item.key)}
                        className={`flex-1 py-1 px-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                          note.studyStatus === item.key
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'bg-black/5 hover:bg-black/10'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
