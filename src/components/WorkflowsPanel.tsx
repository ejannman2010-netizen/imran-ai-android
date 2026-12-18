import React, { useMemo, useState } from 'react';
import {
  Menu,
  Workflow,
  Play,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  Circle,
  BookmarkPlus,
  MessageSquare,
  Copy,
  Check,
  Sparkles,
  BookOpen,
  ArrowRight,
  X,
} from 'lucide-react';
import {
  NoteCategory,
  PromptCategory,
  PromptTemplate,
  SavedNote,
  UploadedFileRecord,
  WorkflowCategory,
  WorkflowStepDef,
  WorkflowTemplate,
} from '../types';
import { MarkdownMessage } from './MarkdownMessage';

interface WorkflowsPanelProps {
  onOpenSidebar: () => void;
  workflows: WorkflowTemplate[];
  prompts: PromptTemplate[];
  notes: SavedNote[];
  uploadedFiles: UploadedFileRecord[];
  preferredLanguage: 'ms' | 'en';
  onSaveWorkflow: (
    record: Omit<WorkflowTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => Promise<void>;
  onDeleteWorkflow: (id: string) => Promise<void>;
  onSavePrompt: (
    record: Omit<PromptTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => Promise<void>;
  onDeletePrompt: (id: string) => Promise<void>;
  onSaveToNote: (title: string, content: string, category: NoteCategory) => void;
  onLaunchInChat: (prompt: string) => void;
  onNotify: (msg: string) => void;
}

const PRESET_WORKFLOWS: WorkflowTemplate[] = [
  {
    id: 'preset_exec_plan',
    ownerId: 'system',
    name: 'Analisis Strategik & Pelan 30 Hari',
    description:
      'Daripada analisis situasi & risiko hingga pelan tindakan 30 hari dan ringkasan eksekutif.',
    category: 'penyelidikan',
    steps: [
      {
        id: 's1',
        title: 'Analisis Situasi & Risiko Utama',
        instruction:
          'Kenal pasti konteks utama, 3 peluang terbaik, dan 3 risiko terbesar berserta langkah mitigasi.',
      },
      {
        id: 's2',
        title: 'Pelan Tindakan 30 Hari Berfasa',
        instruction:
          'Tukarkan analisis langkah pertama kepada pelan mingguan (Minggu 1 hingga Minggu 4) dengan tugasan konkrit.',
      },
      {
        id: 's3',
        title: 'Ringkasan Eksekutif & Penilaian Kejayaan',
        instruction:
          'Rumuskan pelan ini dalam bentuk ringkasan eksekutif padat berserta 3 petunjuk kejayaan yang boleh diukur.',
      },
    ],
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'preset_content_pack',
    ownerId: 'system',
    name: 'Kilang Kandungan & Media Sosial',
    description:
      'Rangka sudut penceritaan, tulis draf artikel lengkap, dan jana kapsyen ringkas siap terbit.',
    category: 'kandungan',
    steps: [
      {
        id: 'c1',
        title: 'Rangka Sudut & Tajuk Menarik',
        instruction:
          'Cadangkan 3 sudut penyampaian yang segar dan rangka isi utama untuk menarik perhatian pembaca.',
      },
      {
        id: 'c2',
        title: 'Penulisan Draf Lengkap',
        instruction:
          'Tulis draf artikel atau skrip penuh yang tersusun, mudah difahami, dan berimpak berdasarkan rangka terbaik.',
      },
      {
        id: 'c3',
        title: 'Kapsyen Ringkas & Seruan Tindakan',
        instruction:
          'Ringkaskan mesej utama menjadi 2 kapsyen pendek media sosial bersama seruan tindakan (CTA) dan 5 kata kunci.',
      },
    ],
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'preset_study_mastery',
    ownerId: 'system',
    name: 'Tutor Mendalam & Soalan Latihan',
    description:
      'Terangkan konsep kompleks secara mudah, beri contoh praktikal, dan uji kefahaman dengan soalan.',
    category: 'pembelajaran',
    steps: [
      {
        id: 'l1',
        title: 'Penjelasan Mudah & Analogi',
        instruction:
          'Terangkan topik ini daripada asas menggunakan bahasa mudah serta satu analogi harian yang jelas.',
      },
      {
        id: 'l2',
        title: 'Contoh Aplikasi Sebenar',
        instruction:
          'Berikan 2 contoh situasi praktikal atau kajian kes sebenar yang menunjukkan bagaimana konsep ini digunakan.',
      },
      {
        id: 'l3',
        title: 'Set 5 Soalan Uji Minda & Jawapan',
        instruction:
          'Bina 5 soalan latihan berperingkat daripada mudah ke mencabar berserta skema jawapan ringkas.',
      },
    ],
    createdAtMs: 0,
    updatedAtMs: 0,
  },
];

const PRESET_PROMPTS: PromptTemplate[] = [
  {
    id: 'pp_email_pro',
    ownerId: 'system',
    title: 'E-mel Profesional & Tegas',
    category: 'kerja',
    promptText:
      'Sila tulis e-mel rasmi kepada {{penerima}} mengenai {{tujuan}} dengan nada sopan, jelas, dan menyertakan tindakan susulan yang diharapkan.',
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'pp_product_launch',
    ownerId: 'system',
    title: 'Kempen Pelancaran Produk',
    category: 'pemasaran',
    promptText:
      'Rangka strategi pelancaran untuk {{produk}} yang disasarkan kepada {{sasaran_audiens}}. Sertakan cadangan nilai utama, mesej pemasaran, dan 3 idea kandungan.',
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'pp_code_review',
    ownerId: 'system',
    title: 'Audit & Penambahbaikan Kod',
    category: 'kod',
    promptText:
      'Semak kod {{bahasa_atau_modul}} berikut untuk mengesan pepijat, isu prestasi, atau risiko keselamatan, kemudian cadangkan versi yang lebih bersih:\n\n{{kod_atau_penerangan}}',
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'pp_research_brief',
    ownerId: 'system',
    title: 'Ringkasan Kajian Kritikal',
    category: 'kajian',
    promptText:
      'Lakukan perbandingan objektif bagi topik {{topik}} dari sudut kelebihan, kelemahan, kos pelaksanaan, dan syor keputusan terbaik.',
    createdAtMs: 0,
    updatedAtMs: 0,
  },
  {
    id: 'pp_sop_builder',
    ownerId: 'system',
    title: 'Pembina SOP & Senarai Semak',
    category: 'produktiviti',
    promptText:
      'Bina Prosedur Operasi Standard (SOP) langkah demi langkah untuk {{proses}}, lengkap dengan peranan terlibat dan senarai semak kualiti.',
    createdAtMs: 0,
    updatedAtMs: 0,
  },
];

function extractVariables(template: string): string[] {
  const matches = template.match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
  const unique = new Set<string>();
  for (const m of matches) {
    unique.add(m.slice(2, -2));
  }
  return Array.from(unique);
}

export const WorkflowsPanel: React.FC<WorkflowsPanelProps> = ({
  onOpenSidebar,
  workflows,
  prompts,
  notes,
  uploadedFiles,
  preferredLanguage,
  onSaveWorkflow,
  onDeleteWorkflow,
  onSavePrompt,
  onDeletePrompt,
  onSaveToNote,
  onLaunchInChat,
  onNotify,
}) => {
  const [tab, setTab] = useState<'workflows' | 'prompts'>('workflows');

  // Workflow Runner State
  const allWorkflows = useMemo(() => [...workflows, ...PRESET_WORKFLOWS], [workflows]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(PRESET_WORKFLOWS[0].id);
  const [topic, setTopic] = useState('');
  const [refSourceKey, setRefSourceKey] = useState<string>('none');
  const [isRunning, setIsRunning] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(-1);
  const [stepOutputs, setStepOutputs] = useState<
    Array<{ stepId: string; title: string; output: string }>
  >([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // Create Custom Workflow Modal/Form
  const [showNewWorkflow, setShowNewWorkflow] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfDesc, setNewWfDesc] = useState('');
  const [newWfCat, setNewWfCat] = useState<WorkflowCategory>('produktiviti');
  const [newWfSteps, setNewWfSteps] = useState<WorkflowStepDef[]>([
    { id: 'st1', title: 'Langkah 1: Analisis Awal', instruction: '' },
    { id: 'st2', title: 'Langkah 2: Rumusan & Cadangan', instruction: '' },
  ]);

  // Prompt Library State
  const allPrompts = useMemo(() => [...prompts, ...PRESET_PROMPTS], [prompts]);
  const [promptCatFilter, setPromptCatFilter] = useState<'all' | PromptCategory>('all');
  const [selectedPromptId, setSelectedPromptId] = useState<string>(PRESET_PROMPTS[0].id);
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [showNewPrompt, setShowNewPrompt] = useState(false);
  const [newPromptTitle, setNewPromptTitle] = useState('');
  const [newPromptCat, setNewPromptCat] = useState<PromptCategory>('produktiviti');
  const [newPromptText, setNewPromptText] = useState('');

  const activeWorkflow =
    allWorkflows.find((w) => w.id === selectedWorkflowId) || PRESET_WORKFLOWS[0];

  const activePrompt = allPrompts.find((p) => p.id === selectedPromptId) || PRESET_PROMPTS[0];
  const promptVariables = useMemo(
    () => extractVariables(activePrompt.promptText),
    [activePrompt.promptText]
  );

  const compiledPrompt = useMemo(() => {
    let text = activePrompt.promptText;
    for (const v of promptVariables) {
      const replacement = varValues[v]?.trim() || `[${v}]`;
      text = text.replaceAll(`{{${v}}}`, replacement);
    }
    return text;
  }, [activePrompt.promptText, promptVariables, varValues]);

  const filteredPrompts = useMemo(() => {
    if (promptCatFilter === 'all') return allPrompts;
    return allPrompts.filter((p) => p.category === promptCatFilter);
  }, [allPrompts, promptCatFilter]);

  const resolveReferenceContext = (): string => {
    if (refSourceKey === 'none') return '';
    if (refSourceKey.startsWith('note:')) {
      const id = refSourceKey.slice(5);
      const n = notes.find((x) => x.id === id);
      return n ? `Nota (${n.title}):\n${n.content}` : '';
    }
    if (refSourceKey.startsWith('file:')) {
      const id = refSourceKey.slice(5);
      const f = uploadedFiles.find((x) => x.id === id);
      return f ? `Fail (${f.name}):\n${f.excerpt}` : '';
    }
    return '';
  };

  const handleRunWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onNotify('Sila masukkan topik atau objektif aliran kerja terlebih dahulu.');
      return;
    }

    setIsRunning(true);
    setStepOutputs([]);
    const refContext = resolveReferenceContext();
    const collected: Array<{ stepId: string; title: string; output: string }> = [];

    try {
      for (let i = 0; i < activeWorkflow.steps.length; i++) {
        const step = activeWorkflow.steps[i];
        setCurrentStepIdx(i);

        const resp = await fetch('/api/workflows/run-step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stepTitle: step.title,
            stepInstruction: step.instruction,
            topic,
            previousOutputs: collected.map((c) => ({ title: c.title, output: c.output })),
            referenceContext: refContext,
            preferredLanguage,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Langkah ${i + 1} gagal dijalankan.`);
        }
        const resultItem = {
          stepId: step.id,
          title: step.title,
          output: data.output || 'Tiada hasil.',
        };
        collected.push(resultItem);
        setStepOutputs([...collected]);
      }
      onNotify(`Aliran kerja "${activeWorkflow.name}" selesai dijalankan.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ralat menjalankan aliran kerja.');
    } finally {
      setIsRunning(false);
      setCurrentStepIdx(-1);
    }
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    const validSteps = newWfSteps.filter((s) => s.title.trim() && s.instruction.trim());
    if (!newWfName.trim() || validSteps.length === 0) {
      onNotify('Sila isi nama aliran kerja dan sekurang-kurangnya satu langkah lengkap.');
      return;
    }
    await onSaveWorkflow({
      name: newWfName.trim(),
      description: newWfDesc.trim() || 'Aliran kerja tersuai IMRAN AI',
      category: newWfCat,
      steps: validSteps,
    });
    setNewWfName('');
    setNewWfDesc('');
    setNewWfSteps([
      { id: 'st1', title: 'Langkah 1: Analisis Awal', instruction: '' },
      { id: 'st2', title: 'Langkah 2: Rumusan & Cadangan', instruction: '' },
    ]);
    setShowNewWorkflow(false);
    onNotify('Aliran kerja tersuai berjaya disimpan.');
  };

  const handleCreatePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptTitle.trim() || !newPromptText.trim()) {
      onNotify('Sila lengkapkan tajuk dan teks templat prompt.');
      return;
    }
    await onSavePrompt({
      title: newPromptTitle.trim(),
      category: newPromptCat,
      promptText: newPromptText.trim(),
    });
    setNewPromptTitle('');
    setNewPromptText('');
    setShowNewPrompt(false);
    onNotify('Templat prompt berjaya disimpan.');
  };

  const combinedWorkflowReport = stepOutputs
    .map((s, idx) => `## Langkah ${idx + 1}: ${s.title}\n\n${s.output}`)
    .join('\n\n---\n\n');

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
            Automasi Aliran Kerja &amp; Pustaka Prompt
          </h1>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:inline whitespace-nowrap">
          {allWorkflows.length} Aliran · {allPrompts.length} Templat
        </span>
      </header>

      {/* Tabs */}
      <div className="px-4 lg:px-8 pt-4 shrink-0">
        <div className="max-w-6xl mx-auto flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] w-fit">
          <button
            type="button"
            onClick={() => setTab('workflows')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'workflows'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Aliran Kerja Berbilang Langkah</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('prompts')}
            className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'prompts'
                ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Pustaka Prompt Pintar</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {tab === 'workflows' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Pipeline Selector & Custom Builder */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pilih Aliran Kerja
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNewWorkflow((v) => !v)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold accent-soft-bg accent-text inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Bina Aliran</span>
                  </button>
                </div>

                {showNewWorkflow && (
                  <form
                    onSubmit={handleCreateWorkflow}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Aliran Kerja Tersuai</span>
                      <button
                        type="button"
                        onClick={() => setShowNewWorkflow(false)}
                        className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newWfName}
                      onChange={(e) => setNewWfName(e.target.value)}
                      placeholder="Nama aliran kerja..."
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={newWfDesc}
                      onChange={(e) => setNewWfDesc(e.target.value)}
                      placeholder="Penerangan ringkas..."
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <select
                      value={newWfCat}
                      onChange={(e) => setNewWfCat(e.target.value as WorkflowCategory)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    >
                      <option value="produktiviti">Produktiviti</option>
                      <option value="penyelidikan">Penyelidikan</option>
                      <option value="kandungan">Kandungan</option>
                      <option value="pembelajaran">Pembelajaran</option>
                      <option value="koding">Koding</option>
                    </select>

                    <div className="space-y-2">
                      {newWfSteps.map((st, idx) => (
                        <div
                          key={st.id}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={st.title}
                              onChange={(e) =>
                                setNewWfSteps((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                                )
                              }
                              placeholder={`Tajuk langkah ${idx + 1}`}
                              className="flex-1 h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none"
                            />
                            {newWfSteps.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setNewWfSteps((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={st.instruction}
                            onChange={(e) =>
                              setNewWfSteps((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, instruction: e.target.value } : x
                                )
                              )
                            }
                            placeholder="Arahan AI untuk langkah ini..."
                            className="w-full p-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none resize-none"
                          />
                        </div>
                      ))}

                      {newWfSteps.length < 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewWfSteps((prev) => [
                              ...prev,
                              {
                                id: `st_${Date.now()}`,
                                title: `Langkah ${prev.length + 1}`,
                                instruction: '',
                              },
                            ])
                          }
                          className="w-full py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer"
                        >
                          + Tambah Langkah ({newWfSteps.length}/5)
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[38px] rounded-xl text-xs font-semibold text-white accent-bg cursor-pointer"
                    >
                      Simpan Aliran Kerja
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {allWorkflows.map((wf) => {
                    const isSelected = wf.id === activeWorkflow.id;
                    const isCustom = wf.ownerId !== 'system';
                    return (
                      <div
                        key={wf.id}
                        className={`p-3.5 rounded-xl border transition-colors ${
                          isSelected
                            ? 'accent-border bg-white dark:bg-[#131A24]'
                            : 'border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#111720]/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWorkflowId(wf.id);
                              setStepOutputs([]);
                            }}
                            className="flex-1 text-left cursor-pointer"
                          >
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {wf.name}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {wf.description}
                            </p>
                            <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                              {wf.steps.length} langkah automatik · {wf.category}
                            </div>
                          </button>

                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => onDeleteWorkflow(wf.id)}
                              aria-label="Padam aliran kerja"
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Execution Workspace */}
              <div className="lg:col-span-8 space-y-5">
                <form
                  onSubmit={handleRunWorkflow}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {activeWorkflow.name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {activeWorkflow.description}
                      </p>
                    </div>
                  </div>

                  {/* Step Timeline Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeWorkflow.steps.map((st, idx) => {
                      const done = stepOutputs.some((o) => o.stepId === st.id);
                      const active = isRunning && currentStepIdx === idx;
                      return (
                        <div
                          key={st.id}
                          className={`p-3 rounded-xl border text-xs space-y-1 ${
                            active
                              ? 'accent-border accent-soft-bg'
                              : done
                                ? 'border-emerald-500/40 bg-emerald-500/5'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            {active ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin accent-text shrink-0" />
                            ) : done ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            )}
                            <span className="truncate">
                              {idx + 1}. {st.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {st.instruction}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Topik / Matlamat Projek
                      </label>
                      <textarea
                        rows={3}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="Contoh: Pelancaran kedai kopi specialty di Shah Alam dengan modal RM45,000..."
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-sm outline-none resize-y"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <select
                        value={refSourceKey}
                        onChange={(e) => setRefSourceKey(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none sm:max-w-xs"
                      >
                        <option value="none">Tanpa bahan rujukan tambahan</option>
                        {notes.map((n) => (
                          <option key={`n_${n.id}`} value={`note:${n.id}`}>
                            Nota: {n.title}
                          </option>
                        ))}
                        {uploadedFiles.map((f) => (
                          <option key={`f_${f.id}`} value={`file:${f.id}`}>
                            Fail: {f.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="submit"
                        disabled={isRunning}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {isRunning ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>
                              Menjalankan Langkah {currentStepIdx + 1}/{activeWorkflow.steps.length}...
                            </span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Jalankan Aliran Kerja</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Step Outputs */}
                {stepOutputs.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                        Hasil Aliran Kerja ({stepOutputs.length}/{activeWorkflow.steps.length} langkah)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSaveToNote(
                              `${activeWorkflow.name}: ${topic.slice(0, 40)}`,
                              combinedWorkflowReport,
                              'penyelidikan'
                            )
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white dark:hover:bg-[#161D27] cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5 accent-text" />
                          <span>Simpan Laporan Penuh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchInChat(
                              `Berdasarkan laporan aliran kerja "${activeWorkflow.name}" ini, mari bincangkan pelaksanaannya:\n\n${combinedWorkflowReport.slice(0, 2200)}`
                            )
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Teruskan di Chat</span>
                        </button>
                      </div>
                    </div>

                    {stepOutputs.map((res, idx) => (
                      <div
                        key={res.stepId}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                              Langkah {idx + 1}: {res.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(res.output);
                              setCopiedIdx(idx);
                              setTimeout(() => setCopiedIdx(null), 1800);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedIdx === idx ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedIdx === idx ? 'Disalin' : 'Salin'}</span>
                          </button>
                        </div>

                        <div className="text-sm">
                          <MarkdownMessage content={res.output} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Prompt Library Tab */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'kerja', label: 'Kerja' },
                        { id: 'pemasaran', label: 'Pemasaran' },
                        { id: 'kajian', label: 'Kajian' },
                        { id: 'kod', label: 'Kod' },
                        { id: 'produktiviti', label: 'Produktiviti' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPromptCatFilter(cat.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                          promptCatFilter === cat.id
                            ? 'accent-soft-bg accent-text'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowNewPrompt((v) => !v)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold accent-soft-bg accent-text inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Templat Baharu</span>
                  </button>
                </div>

                {showNewPrompt && (
                  <form
                    onSubmit={handleCreatePrompt}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-2.5"
                  >
                    <input
                      type="text"
                      value={newPromptTitle}
                      onChange={(e) => setNewPromptTitle(e.target.value)}
                      placeholder="Tajuk templat prompt..."
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <select
                      value={newPromptCat}
                      onChange={(e) => setNewPromptCat(e.target.value as PromptCategory)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    >
                      <option value="produktiviti">Produktiviti</option>
                      <option value="kerja">Kerja</option>
                      <option value="pemasaran">Pemasaran</option>
                      <option value="kajian">Kajian</option>
                      <option value="kod">Kod</option>
                    </select>
                    <textarea
                      rows={4}
                      value={newPromptText}
                      onChange={(e) => setNewPromptText(e.target.value)}
                      placeholder="Tulis prompt anda. Gunakan {{pembolehubah}} seperti {{topik}} untuk medan boleh isi..."
                      className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                    />
                    <button
                      type="submit"
                      className="w-full min-h-[38px] rounded-xl text-xs font-semibold text-white accent-bg cursor-pointer"
                    >
                      Simpan Templat Prompt
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {filteredPrompts.map((p) => {
                    const isSelected = p.id === activePrompt.id;
                    const isCustom = p.ownerId !== 'system';
                    return (
                      <div
                        key={p.id}
                        className={`p-3.5 rounded-xl border transition-colors ${
                          isSelected
                            ? 'accent-border bg-white dark:bg-[#131A24]'
                            : 'border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#111720]/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPromptId(p.id);
                              setVarValues({});
                            }}
                            className="flex-1 text-left cursor-pointer"
                          >
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {p.title}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                              {p.promptText}
                            </p>
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => onDeletePrompt(p.id)}
                              aria-label="Padam templat prompt"
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
                <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 accent-text" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {activePrompt.title}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                    Kategori: {activePrompt.category}
                  </p>
                </div>

                {promptVariables.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Isi Medan Templat
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {promptVariables.map((v) => (
                        <div key={v} className="space-y-1">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                            {v.replace(/_/g, ' ')}
                          </label>
                          <input
                            type="text"
                            value={varValues[v] || ''}
                            onChange={(e) =>
                              setVarValues((prev) => ({ ...prev, [v]: e.target.value }))
                            }
                            placeholder={`Masukkan ${v.replace(/_/g, ' ')}...`}
                            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Pratonton Prompt Siap Pakai
                  </div>
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {compiledPrompt}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(compiledPrompt);
                      onNotify('Prompt disalin ke papan keratan.');
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Prompt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchInChat(compiledPrompt)}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Lancarkan di Chat</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
