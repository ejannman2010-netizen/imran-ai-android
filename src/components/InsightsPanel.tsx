import React, { useMemo, useRef, useState } from 'react';
import {
  Menu,
  BarChart3,
  Headphones,
  HardDriveDownload,
  Sparkles,
  Loader2,
  Play,
  Square,
  BookmarkPlus,
  Download,
  Upload,
  Wifi,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import {
  ChatMessage,
  Conversation,
  MemoryCategory,
  NoteCategory,
  PersonalMemory,
  PreferredLanguage,
  PromptCategory,
  PromptTemplate,
  SavedNote,
  StudioCreationRecord,
  UploadedFileRecord,
  VoiceName,
  WorkflowCategory,
  WorkflowStepDef,
  WorkflowTemplate,
} from '../types';
import { MarkdownMessage } from './MarkdownMessage';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface InsightsPanelProps {
  onOpenSidebar: () => void;
  conversations: Conversation[];
  messagesByConv: Record<string, ChatMessage[]>;
  notes: SavedNote[];
  memories: PersonalMemory[];
  uploadedFiles: UploadedFileRecord[];
  studioCreations: StudioCreationRecord[];
  workflows: WorkflowTemplate[];
  prompts: PromptTemplate[];
  voiceName: VoiceName;
  preferredLanguage: PreferredLanguage;
  onSaveToNote: (title: string, content: string, category: NoteCategory) => void;
  onImportWorkspace: (payload: {
    notes?: Array<{ title: string; content: string; category: NoteCategory }>;
    memories?: Array<{ category: MemoryCategory; content: string }>;
    workflows?: Array<{
      name: string;
      description: string;
      category: WorkflowCategory;
      steps: WorkflowStepDef[];
    }>;
    prompts?: Array<{ title: string; category: PromptCategory; promptText: string }>;
  }) => Promise<number>;
  onNotify: (msg: string) => void;
}

export const InsightsPanel: React.FC<InsightsPanelProps> = ({
  onOpenSidebar,
  conversations,
  messagesByConv,
  notes,
  memories,
  uploadedFiles,
  studioCreations,
  workflows,
  prompts,
  voiceName,
  preferredLanguage,
  onSaveToNote,
  onImportWorkspace,
  onNotify,
}) => {
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<'analytics' | 'briefing' | 'backup'>('analytics');

  // AI Productivity Reflection State
  const [reflection, setReflection] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Audio Briefing State
  const [briefingTopic, setBriefingTopic] = useState('');
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [briefingTitle, setBriefingTitle] = useState('');
  const [briefingScript, setBriefingScript] = useState('');
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stats = useMemo(() => {
    const totalLoadedMessages = Object.values(messagesByConv).reduce(
      (sum, list) => sum + list.length,
      0
    );
    const totalConvCounts = conversations.reduce((sum, c) => sum + (c.messageCount || 0), 0);
    const messageCount = Math.max(totalLoadedMessages, totalConvCounts);

    const modeBreakdown = [
      { label: 'Chat Utama', count: conversations.filter((c) => c.mode === 'chat').length },
      { label: 'Penyelidikan', count: conversations.filter((c) => c.mode === 'research').length },
      { label: 'Tutor & Kuiz', count: conversations.filter((c) => c.mode === 'learning').length },
      { label: 'Permainan', count: conversations.filter((c) => c.mode === 'game').length },
    ];

    const studioBreakdown = [
      { label: 'Pembina Web', count: studioCreations.filter((c) => c.kind === 'web').length },
      { label: 'Pengaturcaraan', count: studioCreations.filter((c) => c.kind === 'code').length },
      { label: 'Imej AI', count: studioCreations.filter((c) => c.kind === 'image').length },
      { label: 'Vektor SVG', count: studioCreations.filter((c) => c.kind === 'svg').length },
    ];

    return {
      conversationCount: conversations.length,
      messageCount,
      noteCount: notes.length,
      memoryCount: memories.length,
      fileCount: uploadedFiles.length,
      creationCount: studioCreations.length,
      workflowCount: workflows.length,
      promptCount: prompts.length,
      modeBreakdown,
      studioBreakdown,
    };
  }, [
    conversations,
    messagesByConv,
    notes,
    memories,
    uploadedFiles,
    studioCreations,
    workflows,
    prompts,
  ]);

  const handleGenerateReflection = async () => {
    setIsAnalyzing(true);
    try {
      const resp = await fetch('/api/insights/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stats: {
            conversationCount: stats.conversationCount,
            messageCount: stats.messageCount,
            noteCount: stats.noteCount,
            memoryCount: stats.memoryCount,
            fileCount: stats.fileCount,
            creationCount: stats.creationCount,
            workflowCount: stats.workflowCount,
          },
          recentTitles: conversations.slice(0, 10).map((c) => c.title),
          recentNotes: notes.slice(0, 8).map((n) => n.title),
          memories: memories.slice(0, 8).map((m) => m.content),
          preferredLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana refleksi produktiviti.');
      setReflection(data.summary || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menjana refleksi produktiviti.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const stopAudioPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleGenerateBriefing = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenNotes = notes
      .filter((n) => selectedNoteIds.includes(n.id))
      .map((n) => ({ title: n.title, content: n.content }));

    if (!briefingTopic.trim() && chosenNotes.length === 0) {
      onNotify('Sila masukkan topik taklimat atau pilih sekurang-kurangnya satu nota.');
      return;
    }

    stopAudioPlayback();
    setIsGeneratingBriefing(true);
    try {
      const resp = await fetch('/api/insights/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: briefingTopic,
          sources: chosenNotes,
          preferredLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana skrip taklimat.');
      setBriefingTitle(data.title || 'Taklimat Audio IMRAN AI');
      setBriefingScript(data.script || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menjana skrip taklimat.');
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const handlePlayBriefing = async () => {
    if (!briefingScript.trim()) return;
    if (isSpeaking) {
      stopAudioPlayback();
      return;
    }

    setIsSpeaking(true);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: briefingScript.slice(0, 1800),
          voice: voiceName,
          language: preferredLanguage,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.audioBase64) {
          const audio = new Audio(
            `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
          );
          audioRef.current = audio;
          audio.onended = () => setIsSpeaking(false);
          audio.onerror = () => setIsSpeaking(false);
          await audio.play();
          return;
        }
      }
    } catch {
      // Fallback to browser Web Speech API below
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(briefingScript);
      utter.lang = preferredLanguage === 'en' ? 'en-US' : 'ms-MY';
      utter.rate = 1.0;
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } else {
      setIsSpeaking(false);
      onNotify('Pembaca suara tidak disokong pada pelayar ini.');
    }
  };

  const handleExportFullBackup = () => {
    const bundle = {
      app: 'IMRAN AI',
      exportedAt: new Date().toISOString(),
      conversations,
      messagesByConv,
      notes,
      memories,
      uploadedFiles,
      studioCreations,
      workflows,
      prompts,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imran-ai-sandaran-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Sandaran penuh ruang kerja (.json) berjaya dimuat turun.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Format fail sandaran tidak sah.');
      }

      const validNotes = Array.isArray(parsed.notes)
        ? parsed.notes
            .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object' && n.title && n.content))
            .slice(0, 30)
            .map((n) => ({
              title: String(n.title),
              content: String(n.content),
              category: (['nota', 'penyelidikan', 'terjemahan', 'kod', 'tugasan'].includes(
                String(n.category)
              )
                ? String(n.category)
                : 'nota') as NoteCategory,
            }))
        : [];

      const validMemories = Array.isArray(parsed.memories)
        ? parsed.memories
            .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object' && m.content))
            .slice(0, 30)
            .map((m) => ({
              category: (['keutamaan', 'konteks', 'gaya', 'matlamat'].includes(String(m.category))
                ? String(m.category)
                : 'konteks') as MemoryCategory,
              content: String(m.content),
            }))
        : [];

      const validWorkflows = Array.isArray(parsed.workflows)
        ? parsed.workflows
            .filter(
              (w): w is Record<string, unknown> =>
                Boolean(w && typeof w === 'object' && w.name && Array.isArray(w.steps))
            )
            .slice(0, 15)
            .map((w) => ({
              name: String(w.name),
              description: String(w.description || ''),
              category: (['penyelidikan', 'kandungan', 'pembelajaran', 'koding', 'produktiviti'].includes(
                String(w.category)
              )
                ? String(w.category)
                : 'produktiviti') as WorkflowCategory,
              steps: (w.steps as Array<Record<string, unknown>>).slice(0, 6).map((s, idx) => ({
                id: String(s.id || `st_${idx + 1}`),
                title: String(s.title || `Langkah ${idx + 1}`),
                instruction: String(s.instruction || ''),
              })),
            }))
        : [];

      const validPrompts = Array.isArray(parsed.prompts)
        ? parsed.prompts
            .filter(
              (p): p is Record<string, unknown> =>
                Boolean(p && typeof p === 'object' && p.title && p.promptText)
            )
            .slice(0, 25)
            .map((p) => ({
              title: String(p.title),
              category: (['kerja', 'pemasaran', 'kajian', 'kod', 'produktiviti'].includes(
                String(p.category)
              )
                ? String(p.category)
                : 'produktiviti') as PromptCategory,
              promptText: String(p.promptText),
            }))
        : [];

      const count = await onImportWorkspace({
        notes: validNotes,
        memories: validMemories,
        workflows: validWorkflows,
        prompts: validPrompts,
      });
      onNotify(`Berjaya memulihkan ${count} rekod ke ruang kerja anda.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membaca fail sandaran JSON.');
    }
    e.target.value = '';
  };

  const maxModeCount = Math.max(1, ...stats.modeBreakdown.map((m) => m.count));
  const maxStudioCount = Math.max(1, ...stats.studioBreakdown.map((s) => s.count));

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full bg-slate-50 dark:bg-[#0B0F14]">
      <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0F141B]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Buka menu sisi"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white truncate">
            Wawasan Produktiviti, Audio &amp; Sandaran
          </h1>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline-flex items-center gap-1.5">
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              <span>Dalam Talian</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-500" />
              <span>Luar Talian</span>
            </>
          )}
        </span>
      </header>

      {/* Section Tabs */}
      <div className="px-4 lg:px-8 pt-4 shrink-0 overflow-x-auto">
        <div className="max-w-5xl mx-auto flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] w-fit">
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'analytics'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Wawasan Sebenar</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('briefing')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'briefing'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Taklimat Audio AI</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'backup'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            <span>Sandaran &amp; Aplikasi PWA</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {tab === 'analytics' && (
            <>
              {/* Real Tabular Counters */}
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Perbualan', value: stats.conversationCount, sub: `${stats.messageCount} mesej` },
                  { label: 'Nota & Memori', value: stats.noteCount + stats.memoryCount, sub: `${stats.noteCount} nota · ${stats.memoryCount} memori` },
                  { label: 'Fail & Karya Studio', value: stats.fileCount + stats.creationCount, sub: `${stats.fileCount} fail · ${stats.creationCount} karya` },
                  { label: 'Automasi & Prompt', value: stats.workflowCount + stats.promptCount, sub: `${stats.workflowCount} aliran · ${stats.promptCount} templat` },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] space-y-1"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</div>
                    <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {metric.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {metric.sub}
                    </div>
                  </div>
                ))}
              </section>

              {/* Real Mode & Studio Breakdown */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] space-y-3.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Taburan Mod Perbualan
                  </h2>
                  <div className="space-y-2.5">
                    {stats.modeBreakdown.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full accent-bg rounded-full transition-all"
                            style={{ width: `${Math.round((item.count / maxModeCount) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] space-y-3.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hasil Studio Penciptaan
                  </h2>
                  <div className="space-y-2.5">
                    {stats.studioBreakdown.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full accent-bg rounded-full transition-all"
                            style={{ width: `${Math.round((item.count / maxStudioCount) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* AI Productivity Advisor */}
              <section className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Refleksi &amp; Cadangan Produktiviti AI
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Menganalisis topik perbualan, nota, dan memori sebenar anda untuk mencadangkan langkah susulan yang paling bernilai.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleGenerateReflection}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menganalisis...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Jana Refleksi AI</span>
                      </>
                    )}
                  </button>
                </div>

                {reflection ? (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] text-sm">
                    <MarkdownMessage content={reflection} />
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Tekan butang "Jana Refleksi AI" untuk mendapatkan ringkasan fokus kerja anda.
                  </p>
                )}
              </section>
            </>
          )}

          {tab === 'briefing' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Penjana Taklimat Audio &amp; Ringkasan Suara
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tukar nota tersimpan atau topik harian menjadi skrip ringkas gaya audio dan dengarkannya terus.
                </p>
              </div>

              <form onSubmit={handleGenerateBriefing} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Topik Taklimat
                    </label>
                    <input
                      type="text"
                      value={briefingTopic}
                      onChange={(e) => setBriefingTopic(e.target.value)}
                      placeholder="Contoh: Ringkasan persediaan projek minggu ini..."
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sertakan Nota Tersimpan ({selectedNoteIds.length} dipilih)
                    </label>
                    <div className="max-h-24 overflow-y-auto p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-1">
                      {notes.length === 0 ? (
                        <span className="text-[11px] text-slate-500">Tiada nota tersimpan.</span>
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
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isGeneratingBriefing}
                    className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingBriefing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menjana Taklimat...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Jana Skrip Taklimat Audio</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {briefingScript && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {briefingTitle}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePlayBriefing}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="w-3.5 h-3.5" />
                            <span>Hentikan Suara</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Mainkan Taklimat</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveToNote(briefingTitle || 'Taklimat Audio', briefingScript, 'nota')
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 accent-text" />
                        <span>Simpan Nota</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {briefingScript}
                  </p>
                </div>
              )}
            </section>
          )}

          {tab === 'backup' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* PWA Installation & Offline Status */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Aplikasi Web Progresif (PWA) &amp; Luar Talian
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Pasang IMRAN AI terus ke skrin utama Android, iPhone/iPad, atau komputer riba anda untuk akses pantas dan sokongan cache luar talian.
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Manifest PWA &amp; Ikon 192px / 512px / Maskable Sedia</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Service Worker Aktif (Cache Antara Muka &amp; Aset Statik)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      Status Rangkaian Semasa: {isOnline ? 'Dalam Talian' : 'Luar Talian (Mod Cache & Pembantu Tempatan)'}
                    </span>
                  </li>
                </ul>

                <div className="pt-1">
                  <PWAInstallButton variant="settings" onNotify={onNotify} />
                </div>
              </section>

              {/* Full Workspace JSON Export & Restore */}
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Sandaran &amp; Pemulihan Ruang Kerja (.JSON)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Eksport semua sejarah chat, nota, memori peribadi, aliran kerja, dan templat prompt anda dalam satu fail sandaran mudah alih.
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleExportFullBackup}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Muat Turun Sandaran Penuh (.json)</span>
                  </button>

                  <label className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4 accent-text" />
                    <span>Pulihkan daripada Fail Sandaran (.json)</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
