import React, { useMemo, useState } from 'react';
import {
  Menu,
  Brain,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  BookMarked,
  Search,
  MessageSquare,
  FolderOpen,
  Upload,
  FileText,
  Image as ImageIcon,
  Music,
  Sparkles,
  Globe,
  Loader2,
  BookmarkPlus,
} from 'lucide-react';
import {
  FileFolder,
  MemoryCategory,
  NoteCategory,
  PersonalMemory,
  SavedNote,
  UploadedFileRecord,
} from '../types';
import { fileToAttachment } from '../lib/audio';
import { MarkdownMessage } from './MarkdownMessage';

interface MemoryNotesPanelProps {
  onOpenSidebar: () => void;
  memoryEnabled: boolean;
  onToggleMemoryEnabled: (enabled: boolean) => void;
  memories: PersonalMemory[];
  onSaveMemory: (category: MemoryCategory, content: string, editId?: string) => void;
  onDeleteMemory: (id: string) => void;
  notes: SavedNote[];
  onSaveNote: (title: string, content: string, category: NoteCategory, editId?: string) => void;
  onDeleteNote: (id: string) => void;
  onAskAboutNote: (note: SavedNote) => void;
  uploadedFiles: UploadedFileRecord[];
  onAddUploadedFile: (
    file: Omit<UploadedFileRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => void;
  onChangeFileFolder: (id: string, folder: FileFolder) => void;
  onDeleteUploadedFile: (id: string) => void;
  onAskAboutFile: (file: UploadedFileRecord) => void;
  onNotify: (msg: string) => void;
}

const MEMORY_CATEGORIES: Array<{ value: MemoryCategory; label: string }> = [
  { value: 'keutamaan', label: 'Keutamaan' },
  { value: 'konteks', label: 'Konteks Diri' },
  { value: 'gaya', label: 'Gaya Jawapan' },
  { value: 'matlamat', label: 'Matlamat' },
];

const NOTE_CATEGORIES: Array<{ value: NoteCategory; label: string }> = [
  { value: 'nota', label: 'Nota Umum' },
  { value: 'penyelidikan', label: 'Penyelidikan' },
  { value: 'terjemahan', label: 'Terjemahan' },
  { value: 'kod', label: 'Kod' },
  { value: 'tugasan', label: 'Tugasan' },
];

const FILE_FOLDERS: Array<{ value: FileFolder; label: string }> = [
  { value: 'umum', label: 'Umum' },
  { value: 'kerja', label: 'Kerja' },
  { value: 'pembelajaran', label: 'Pembelajaran' },
  { value: 'penyelidikan', label: 'Penyelidikan' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const MemoryNotesPanel: React.FC<MemoryNotesPanelProps> = ({
  onOpenSidebar,
  memoryEnabled,
  onToggleMemoryEnabled,
  memories,
  onSaveMemory,
  onDeleteMemory,
  notes,
  onSaveNote,
  onDeleteNote,
  onAskAboutNote,
  uploadedFiles,
  onAddUploadedFile,
  onChangeFileFolder,
  onDeleteUploadedFile,
  onAskAboutFile,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'files' | 'memories' | 'notes' | 'research'>('files');

  const [newMemCat, setNewMemCat] = useState<MemoryCategory>('keutamaan');
  const [newMemText, setNewMemText] = useState('');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editingMemText, setEditingMemText] = useState('');

  const [noteSearch, setNoteSearch] = useState('');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteCat, setNewNoteCat] = useState<NoteCategory>('nota');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  const [fileSearch, setFileSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<'all' | FileFolder>('all');
  const [uploadFolder, setUploadFolder] = useState<FileFolder>('umum');

  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [researchQuestion, setResearchQuestion] = useState('');
  const [researchWebSearch, setResearchWebSearch] = useState(true);
  const [researchOutput, setResearchOutput] = useState('');
  const [researchSources, setResearchSources] = useState<Array<{ url: string; title: string; source: string }>>([]);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, noteSearch]);

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    return uploadedFiles.filter((f) => {
      const matchFolder = folderFilter === 'all' || f.folder === folderFilter;
      const matchQuery =
        !q || f.name.toLowerCase().includes(q) || f.excerpt.toLowerCase().includes(q);
      return matchFolder && matchQuery;
    });
  }, [uploadedFiles, fileSearch, folderFilter]);

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemText.trim()) return;
    onSaveMemory(newMemCat, newMemText.trim());
    setNewMemText('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    onSaveNote(newNoteTitle.trim(), newNoteContent.trim(), newNoteCat);
    setNewNoteTitle('');
    setNewNoteContent('');
    setShowNoteForm(false);
  };

  const handleDirectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      for (const f of files.slice(0, 5)) {
        const att = await fileToAttachment(f);
        onAddUploadedFile({
          name: att.name,
          mimeType: att.mimeType,
          kind: att.kind,
          sizeBytes: att.sizeBytes,
          folder: uploadFolder,
          excerpt:
            att.kind === 'text'
              ? att.data.slice(0, 3500)
              : `Fail ${att.kind} (${att.mimeType}, ${formatBytes(att.sizeBytes)})`,
        });
      }
      onNotify('Fail berjaya direkodkan ke Simpanan Fail.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat naik fail.');
    }
    e.target.value = '';
  };

  const handleRunSynthesis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuestion.trim()) {
      onNotify('Sila masukkan soalan atau topik sintesis.');
      return;
    }

    const sources = [
      ...notes
        .filter((n) => selectedNoteIds.includes(n.id))
        .map((n) => ({ title: `Nota: ${n.title}`, content: n.content })),
      ...uploadedFiles
        .filter((f) => selectedFileIds.includes(f.id))
        .map((f) => ({ title: `Fail: ${f.name}`, content: f.excerpt })),
    ];

    setIsSynthesizing(true);
    setResearchOutput('');
    setResearchSources([]);
    try {
      const resp = await fetch('/api/research/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: researchQuestion,
          sources,
          includeWebSearch: researchWebSearch,
          preferredLanguage: 'ms',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal mensintesis penyelidikan.');
      setResearchOutput(data.output || '');
      if (Array.isArray(data.sources)) {
        setResearchSources(data.sources);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mensintesis penyelidikan.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-slate-50 dark:bg-[#0B0F14]">
      <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0F141B]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Buka menu sisi"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Pengurusan Fail, Memori & Nota
          </h1>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:inline">
          {uploadedFiles.length} Fail · {memories.length} Memori · {notes.length} Nota
        </span>
      </header>

      {/* Section Tabs */}
      <div className="px-4 lg:px-8 pt-4 shrink-0">
        <div className="max-w-5xl mx-auto flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'files'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Fail & Dokumen</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('memories')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'memories'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Memori Peribadi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'notes'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            <span>Buku Nota</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('research')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'research'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Penyelidikan Pintar</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <div className="max-w-5xl mx-auto">
          {activeTab === 'files' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Knowledge Vault — Pengurusan Fail
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Rekod fail yang dimuat naik melalui chat atau terus di sini, susun mengikut folder, dan analisis dengan AI.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value as FileFolder)}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  >
                    {FILE_FOLDERS.map((f) => (
                      <option key={f.value} value={f.value}>
                        Folder: {f.label}
                      </option>
                    ))}
                  </select>

                  <label className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Muat Naik Fail</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,audio/*,application/pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.py,.kt"
                      onChange={handleDirectFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Cari nama fail atau kandungan teks..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setFolderFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      folderFilter === 'all'
                        ? 'accent-soft-bg accent-text'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Semua
                  </button>
                  {FILE_FOLDERS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setFolderFilter(f.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                        folderFilter === f.value
                          ? 'accent-soft-bg accent-text'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFiles.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tiada fail direkodkan dalam folder ini lagi. Muat naik fail di atas atau lampirkan fail dalam chat.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredFiles.map((file) => (
                    <div
                      key={file.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg accent-soft-bg accent-text flex items-center justify-center shrink-0">
                            {file.kind === 'image' ? (
                              <ImageIcon className="w-4 h-4" />
                            ) : file.kind === 'audio' ? (
                              <Music className="w-4 h-4" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {file.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatBytes(file.sizeBytes)} · {file.mimeType}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteUploadedFile(file.id)}
                          aria-label="Padam rekod fail"
                          className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {file.excerpt && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 whitespace-pre-wrap">
                          {file.excerpt}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/70">
                        <select
                          value={file.folder}
                          onChange={(e) =>
                            onChangeFileFolder(file.id, e.target.value as FileFolder)
                          }
                          className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-[11px] outline-none"
                        >
                          {FILE_FOLDERS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => onAskAboutFile(file)}
                          className="text-[11px] font-medium accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Tanya AI</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'memories' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl accent-soft-bg accent-text flex items-center justify-center shrink-0">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Memori Peribadi
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      IMRAN AI menggunakan memori ini untuk menyesuaikan jawapan mengikut pilihan anda.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleMemoryEnabled(!memoryEnabled)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    memoryEnabled
                      ? 'accent-bg text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {memoryEnabled ? 'Aktif' : 'Dimatikan'}
                </button>
              </div>

              <form onSubmit={handleAddMemory} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={newMemCat}
                    onChange={(e) => setNewMemCat(e.target.value as MemoryCategory)}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {MEMORY_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newMemText}
                    onChange={(e) => setNewMemText(e.target.value)}
                    maxLength={500}
                    placeholder="Contoh: Saya suka jawapan ringkas dengan contoh kod Kotlin..."
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Tambah memori"
                    className="min-h-[40px] px-4 rounded-xl text-white accent-bg inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Simpan</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {memories.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    Tiada memori disimpan lagi. Tambah keutamaan anda di atas supaya AI lebih memahami konteks anda.
                  </p>
                ) : (
                  memories.map((mem) => (
                    <div
                      key={mem.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                          {mem.category}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemId(mem.id);
                              setEditingMemText(mem.content);
                            }}
                            aria-label="Edit memori"
                            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMemory(mem.id)}
                            aria-label="Padam memori"
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {editingMemId === mem.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingMemText}
                            onChange={(e) => setEditingMemText(e.target.value)}
                            className="flex-1 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (editingMemText.trim()) {
                                onSaveMemory(mem.category, editingMemText.trim(), mem.id);
                              }
                              setEditingMemId(null);
                            }}
                            className="p-1.5 text-emerald-500 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMemId(null)}
                            className="p-1.5 text-slate-400 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                          {mem.content}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {activeTab === 'notes' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl accent-soft-bg accent-text flex items-center justify-center shrink-0">
                    <BookMarked className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Buku Nota & Simpanan
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Simpan nota, dapatan penyelidikan, terjemahan, atau tanya soalan AI berdasarkan bahan anda.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNoteForm((v) => !v)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nota Baharu</span>
                </button>
              </div>

              {showNoteForm && (
                <form
                  onSubmit={handleAddNote}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-2.5"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newNoteTitle}
                      onChange={(e) => setNewNoteTitle(e.target.value)}
                      placeholder="Tajuk nota..."
                      className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none"
                    />
                    <select
                      value={newNoteCat}
                      onChange={(e) => setNewNoteCat(e.target.value as NoteCategory)}
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none"
                    >
                      {NOTE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    value={newNoteContent}
                    onChange={(e) => setNewNoteContent(e.target.value)}
                    placeholder="Isi kandungan nota atau rujukan..."
                    className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none resize-y"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNoteForm(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg cursor-pointer"
                    >
                      Simpan Nota
                    </button>
                  </div>
                </form>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder="Cari nota tersimpan..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                />
              </div>

              <div className="space-y-2.5">
                {filteredNotes.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    Belum ada nota tersimpan.
                  </p>
                ) : (
                  filteredNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                            {note.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                            {note.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAskAboutNote(note)}
                            title="Tanya AI tentang nota ini"
                            className="px-2 py-1 rounded-md text-[11px] font-medium accent-text hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>Tanya AI</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteNote(note.id)}
                            aria-label="Padam nota"
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-4 whitespace-pre-wrap leading-relaxed">
                        {note.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {activeTab === 'research' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Buku Nota Penyelidikan Berbilang Sumber
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pilih nota serta dokumen anda, gabungkan dengan carian web langsung, dan jana analisis bersepadu.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-3.5 space-y-2">
                  <div className="text-xs font-semibold">Pilih Sumber Nota ({selectedNoteIds.length})</div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {notes.length === 0 ? (
                      <p className="text-[11px] text-slate-500">Tiada nota lagi.</p>
                    ) : (
                      notes.map((n) => {
                        const checked = selectedNoteIds.includes(n.id);
                        return (
                          <label
                            key={n.id}
                            className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedNoteIds((prev) =>
                                  checked ? prev.filter((x) => x !== n.id) : [...prev, n.id]
                                )
                              }
                            />
                            <span className="truncate">{n.title}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-3.5 space-y-2">
                  <div className="text-xs font-semibold">Pilih Sumber Fail ({selectedFileIds.length})</div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {uploadedFiles.length === 0 ? (
                      <p className="text-[11px] text-slate-500">Tiada fail lagi.</p>
                    ) : (
                      uploadedFiles.map((f) => {
                        const checked = selectedFileIds.includes(f.id);
                        return (
                          <label
                            key={f.id}
                            className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedFileIds((prev) =>
                                  checked ? prev.filter((x) => x !== f.id) : [...prev, f.id]
                                )
                              }
                            />
                            <span className="truncate">{f.name}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <form onSubmit={handleRunSynthesis} className="space-y-3">
                <textarea
                  rows={3}
                  value={researchQuestion}
                  onChange={(e) => setResearchQuestion(e.target.value)}
                  placeholder="Contoh: Bandingkan poin utama dalam bahan yang dipilih dan cadangkan kesimpulan strategik..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setResearchWebSearch((w) => !w)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      researchWebSearch
                        ? 'accent-border accent-soft-bg accent-text'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Gabung Carian Web Masa Nyata: {researchWebSearch ? 'Ya' : 'Tidak'}</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isSynthesizing}
                    className="min-h-[40px] px-5 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSynthesizing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Mensintesis...</span>
                      </>
                    ) : (
                      <span>Jana Sintesis Penyelidikan</span>
                    )}
                  </button>
                </div>
              </form>

              {researchOutput && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                    <span className="text-xs font-semibold">Hasil Sintesis</span>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveNote(
                          `Sintesis: ${researchQuestion.slice(0, 45)}`,
                          researchOutput,
                          'penyelidikan'
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Simpan ke Buku Nota</span>
                    </button>
                  </div>

                  <div className="text-sm">
                    <MarkdownMessage content={researchOutput} />
                  </div>

                  {researchSources.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-xs font-medium text-slate-500">Sumber Web:</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {researchSources.map((s, idx) => (
                          <a
                            key={s.url + idx}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs accent-text hover:underline truncate"
                          >
                            {idx + 1}. {s.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
