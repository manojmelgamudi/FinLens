import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { v4 as uuidv4 } from "uuid";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  NotebookPen,
  Edit2,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { db } from "@/src/features/core/db/db";
import { FinancialNote } from "@/src/features/core/types/types";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { useToast } from "@/src/features/core/context/ToastContext";

function formatNoteCreatedDate(timestamp: number): string {
  if (!timestamp || Number.isNaN(timestamp)) return "";
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function FinancialNotes() {
  const navigate = useNavigate();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const allNotes =
    useLiveQuery(() =>
      db.financialNotes.orderBy("createdAt").reverse().toArray(),
    ) || [];
  const notes = allNotes.filter((n) => !n.isDeleted);

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center justify-between gap-3">
            <div className="flex items-center min-w-0">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
                aria-label="Back"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide truncate">
                Financial Notes
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
              aria-label="Add Financial Note"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] bg-background">
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 bg-surface rounded-full flex items-center justify-center mb-4 text-text-secondary shadow-sm border border-border">
              <NotebookPen size={28} strokeWidth={1.5} />
            </div>
            <p className="text-[16px] font-bold text-text-primary mb-1">
              No notes yet
            </p>
            <p className="text-[14px] text-text-secondary mb-6 max-w-[260px]">
              Keep important financial details and reminders you want to remember.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="px-6 py-3 bg-surface border border-border text-text-primary rounded-2xl text-[15px] font-bold shadow-sm active:scale-[0.98] transition-transform"
            >
              Create Note
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((note, idx) => (
              <div
                key={`${note.id || "note"}-${idx}`}
                onClick={() => navigate(`/settings/financial-notes/${note.id}`)}
                className="bg-surface border border-border rounded-[24px] p-5 shadow-sm cursor-pointer active:scale-[0.98] transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-bold text-text-primary truncate">
                    {note.title}
                  </h2>
                  <p className="text-[13px] font-medium text-text-secondary mt-1">
                    Created {formatNoteCreatedDate(note.createdAt)}
                  </p>
                </div>
                <ChevronRight
                  size={18}
                  className="text-text-secondary shrink-0"
                />
              </div>
            ))}
          </div>
        )}
      </main>

      <AnimatePresence>
        {isCreateOpen && (
          <NoteEditorSheet
            onClose={() => setIsCreateOpen(false)}
            onSaved={(createdId) => {
              setIsCreateOpen(false);
              if (createdId) {
                navigate(`/settings/financial-notes/${createdId}`);
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function FinancialNoteDetail() {
  const { noteId } = useParams<{ noteId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const note = useLiveQuery(
    async () => {
      if (!noteId) return undefined;
      const found = await db.financialNotes.get(noteId);
      if (!found || found.isDeleted) return null;
      return found;
    },
    [noteId],
  );

  const handleDelete = async () => {
    if (!note) return;
    await db.financialNotes.update(note.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    setShowDeleteConfirm(false);
    toast("Note deleted", "success");
    navigate(-1);
  };

  if (note === undefined) {
    return (
      <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden" />
    );
  }

  if (note === null) {
    return (
      <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
        <div className="bg-background">
          <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
            <div className="px-6 pt-safe-top-32 pb-6 flex items-center">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
                aria-label="Back"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[24px] font-bold text-white tracking-wide">
                Financial Notes
              </h1>
            </div>
          </header>
        </div>
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-[15px] text-text-secondary">
            This note could not be found.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
                aria-label="Back"
              >
                <ChevronLeft size={24} />
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white text-[13px] font-semibold hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
                >
                  <Edit2 size={14} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white text-[13px] font-semibold hover:bg-red-500/30 transition-colors"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            <div className="px-1 text-white">
              <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight leading-snug break-words">
                {note.title}
              </h1>
              <p className="text-[13px] font-medium text-white/85 mt-1">
                Created {formatNoteCreatedDate(note.createdAt)}
              </p>
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] bg-background">
        <div className="bg-surface border border-border rounded-[24px] p-5 shadow-sm">
          {note.content.trim() ? (
            <p className="text-[15px] text-text-primary leading-relaxed whitespace-pre-wrap break-words">
              {note.content}
            </p>
          ) : (
            <p className="text-[14px] text-text-secondary italic">
              No notes added yet.
            </p>
          )}
        </div>
      </main>

      <AnimatePresence>
        {isEditOpen && (
          <NoteEditorSheet
            initialNote={note}
            onClose={() => setIsEditOpen(false)}
            onSaved={() => setIsEditOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDeleteConfirm && [
          <motion.div
            key="delete-note-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDeleteConfirm(false)}
            className="fixed inset-0 bg-black/60 z-[110] backdrop-blur-sm"
          />,
          <motion.div
            key="delete-note-dialog"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-surface rounded-[28px] p-6 shadow-2xl z-[120] border border-border"
          >
            <div className="w-12 h-12 bg-danger-bg text-danger rounded-full flex items-center justify-center mb-4">
              <Trash2 size={22} />
            </div>
            <h3 className="text-[20px] font-bold text-text-primary mb-2">
              Delete Note?
            </h3>
            <p className="text-[15px] text-text-secondary mb-6 leading-relaxed">
              This will permanently remove "{note.title}". This action cannot be undone.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="py-3 px-4 bg-border border border-border text-text-primary rounded-xl font-bold hover:bg-border/80 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="py-3 px-4 bg-red-600 text-white rounded-xl font-bold shadow-sm active:scale-95 transition-transform"
              >
                Delete
              </button>
            </div>
          </motion.div>,
        ]}
      </AnimatePresence>
    </div>
  );
}

function NoteEditorSheet({
  initialNote,
  onClose,
  onSaved,
}: {
  initialNote?: FinancialNote;
  onClose: () => void;
  onSaved: (noteId?: string) => void;
}) {
  const { toast } = useToast();
  const [title, setTitle] = useState(initialNote?.title || "");
  const [content, setContent] = useState(initialNote?.content || "");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast("Please enter a note name", "error");
      return;
    }

    const now = Date.now();
    if (initialNote?.id) {
      await db.financialNotes.update(initialNote.id, {
        title: trimmedTitle,
        content: content.trim(),
        updatedAt: now,
      });
      toast("Note updated", "success");
      onSaved(initialNote.id);
    } else {
      const id = uuidv4();
      await db.financialNotes.add({
        id,
        title: trimmedTitle,
        content: content.trim(),
        createdAt: now,
        updatedAt: now,
      });
      toast("Note created", "success");
      onSaved(id);
    }
  };

  return (
    <SafeSheetLayout
      title={initialNote ? "Edit Note" : "New Note"}
      onClose={onClose}
      isDragEnabled={true}
      footer={
        <button
          type="submit"
          form="financial-note-form"
          className="w-full bg-brand-gradient text-black font-bold border-0 py-4 rounded-[20px] shadow-sm active:scale-[0.98] transition-transform"
        >
          Save Note
        </button>
      }
    >
      <form
        id="financial-note-form"
        onSubmit={handleSave}
        className="space-y-4"
      >
        <div>
          <label className="block text-[13px] font-semibold text-text-secondary mb-2 ml-1">
            Note Name
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Tax Documents & Account Details"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[16px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-text-secondary mb-2 ml-1">
            Notes
          </label>
          <textarea
            rows={8}
            placeholder="Write anything you need to remember..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[15px] text-text-primary leading-relaxed placeholder:text-text-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
          />
        </div>
      </form>
    </SafeSheetLayout>
  );
}
