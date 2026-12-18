import React, { useState } from 'react';
import {
  Menu,
  Languages,
  FileText,
  Lightbulb,
  PenTool,
  CalendarCheck,
  ScanLine,
  Calculator,
  Upload,
  Loader2,
  Copy,
  Check,
  BookmarkPlus,
  MessageSquare,
  Delete,
} from 'lucide-react';
import { AttachmentPayload, NoteCategory } from '../types';
import { fileToAttachment } from '../lib/audio';
import { MarkdownMessage } from './MarkdownMessage';

interface ToolsPanelProps {
  onOpenSidebar: () => void;
  onSaveToNote: (title: string, content: string, category: NoteCategory) => void;
  onContinueInChat: (prompt: string) => void;
  onNotify: (msg: string) => void;
}

type ToolId =
  | 'translator'
  | 'summarizer'
  | 'ideas'
  | 'writer'
  | 'planner'
  | 'scanner'
  | 'calculator';

const TOOLS: Array<{
  id: ToolId;
  name: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  noteCategory: NoteCategory;
}> = [
  {
    id: 'translator',
    name: 'Penterjemah Pintar',
    desc: 'Terjemah teks antara Bahasa Melayu, Inggeris, Arab, Jepun, dan lain-lain.',
    icon: Languages,
    noteCategory: 'terjemahan',
  },
  {
    id: 'summarizer',
    name: 'Perumus Teks',
    desc: 'Ringkaskan artikel, laporan, atau nota panjang kepada poin utama.',
    icon: FileText,
    noteCategory: 'nota',
  },
  {
    id: 'ideas',
    name: 'Penjana Idea',
    desc: 'Hasilkan idea projek, kandungan, dan penyelesaian kreatif berstruktur.',
    icon: Lightbulb,
    noteCategory: 'nota',
  },
  {
    id: 'writer',
    name: 'Pembantu Penulisan',
    desc: 'Sunting dan tulis semula teks mengikut nada profesional atau santai.',
    icon: PenTool,
    noteCategory: 'nota',
  },
  {
    id: 'planner',
    name: 'Pembantu Perancangan',
    desc: 'Susun pelan tindakan, jadual fasa, dan senarai tugasan keutamaan.',
    icon: CalendarCheck,
    noteCategory: 'tugasan',
  },
  {
    id: 'scanner',
    name: 'Pengimbas AI',
    desc: 'Muat naik gambar atau dokumen untuk diimbas, diekstrak teks, dan dianalisis.',
    icon: ScanLine,
    noteCategory: 'penyelidikan',
  },
  {
    id: 'calculator',
    name: 'Kalkulator Saintifik',
    desc: 'Pengiraan matematik tepat dengan fungsi trigonometri dan sejarah kiraan.',
    icon: Calculator,
    noteCategory: 'nota',
  },
];

function evaluateSafeExpression(expr: string): string {
  const cleaned = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, String(Math.PI))
    .replace(/\^/g, '**')
    .replace(/\s+/g, '');

  if (!cleaned) return '0';
  if (!/^[0-9+\-*/().,%a-zA-Z]+$/.test(cleaned)) {
    throw new Error('Ungkapan tidak sah');
  }

  const transformed = cleaned
    .replace(/\bsin\(/g, 'Math.sin(')
    .replace(/\bcos\(/g, 'Math.cos(')
    .replace(/\btan\(/g, 'Math.tan(')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\blog\(/g, 'Math.log10(')
    .replace(/\babs\(/g, 'Math.abs(');

  const stripped = transformed.replace(/Math\.(sin|cos|tan|sqrt|log10|abs)/g, '');
  if (/[a-zA-Z_$]/.test(stripped)) {
    throw new Error('Fungsi tidak disokong');
  }

  const fn = new Function(`"use strict"; return (${transformed});`);
  const result = fn();
  if (typeof result !== 'number' || !Number.isFinite(result)) {
    throw new Error('Hasil bukan nombor sah');
  }
  return Number.isInteger(result) ? String(result) : Number(result.toFixed(8)).toString();
}

export const ToolsPanel: React.FC<ToolsPanelProps> = ({
  onOpenSidebar,
  onSaveToNote,
  onContinueInChat,
  onNotify,
}) => {
  const [activeTool, setActiveTool] = useState<ToolId>('translator');
  const [inputText, setInputText] = useState('');
  const [targetLang, setTargetLang] = useState('Bahasa Inggeris');
  const [tone, setTone] = useState('Profesional');
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);
  const [output, setOutput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [calcHistory, setCalcHistory] = useState<Array<{ expr: string; result: string }>>([]);

  const currentToolMeta = TOOLS.find((t) => t.id === activeTool) || TOOLS[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await fileToAttachment(file);
      setAttachment(processed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat fail.');
    }
    e.target.value = '';
  };

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTool === 'calculator') return;
    if (!inputText.trim() && !attachment) {
      onNotify('Sila masukkan teks atau muat naik lampiran terlebih dahulu.');
      return;
    }

    setIsRunning(true);
    setOutput('');
    try {
      const resp = await fetch('/api/tools/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId: activeTool,
          inputText,
          targetLang,
          tone,
          attachment: attachment
            ? {
                name: attachment.name,
                mimeType: attachment.mimeType,
                data: attachment.data,
                kind: attachment.kind,
              }
            : undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjalankan alat AI.');
      setOutput(data.output || '');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ralat menjalankan alat.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCalcPress = (val: string) => {
    if (val === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      return;
    }
    if (val === 'BACK') {
      setCalcExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (val === '=') {
      try {
        const res = evaluateSafeExpression(calcExpr);
        setCalcResult(res);
        if (calcExpr.trim()) {
          setCalcHistory((prev) => [{ expr: calcExpr, result: res }, ...prev].slice(0, 8));
        }
      } catch {
        setCalcResult('Ralat Sintaks');
      }
      return;
    }
    setCalcExpr((prev) => prev + val);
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
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              Alat Harian AI
            </h1>
          </div>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
          {currentToolMeta.name}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Tool Selector List */}
          <div className="lg:col-span-4 space-y-2">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isSelected = tool.id === activeTool;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setActiveTool(tool.id);
                    setOutput('');
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                    isSelected
                      ? 'accent-border bg-white dark:bg-[#131A24]'
                      : 'border-slate-200 dark:border-slate-800/80 bg-white/60 dark:bg-[#111720]/70 hover:bg-white dark:hover:bg-[#111720]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'accent-soft-bg accent-text'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {tool.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {tool.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Tool Workspace */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {currentToolMeta.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {currentToolMeta.desc}
              </p>
            </div>

            {activeTool === 'calculator' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] text-right space-y-1">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 min-h-[18px] break-all">
                    {calcExpr || '0'}
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white break-all">
                    {calcResult}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    'sin(', 'cos(', 'tan(', 'sqrt(',
                    '(', ')', '^', '÷',
                    '7', '8', '9', '×',
                    '4', '5', '6', '-',
                    '1', '2', '3', '+',
                    '0', '.', 'π', '=',
                  ].map((btn) => (
                    <button
                      key={btn}
                      type="button"
                      onClick={() => handleCalcPress(btn)}
                      className={`min-h-[46px] rounded-xl text-sm font-mono font-medium transition-colors cursor-pointer ${
                        btn === '='
                          ? 'text-white accent-bg'
                          : ['÷', '×', '-', '+', '^'].includes(btn)
                            ? 'bg-slate-100 dark:bg-[#18202B] accent-text font-semibold'
                            : 'bg-slate-100 dark:bg-[#161D27] text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {btn}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleCalcPress('C')}
                    className="col-span-2 min-h-[44px] rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                  >
                    Kosongkan (C)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCalcPress('BACK')}
                    className="col-span-2 min-h-[44px] rounded-xl bg-slate-100 dark:bg-[#161D27] text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Delete className="w-4 h-4" />
                    <span>Padam Aksara</span>
                  </button>
                </div>

                {calcHistory.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Sejarah Pengiraan
                    </h3>
                    <div className="space-y-1.5">
                      {calcHistory.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setCalcExpr(item.expr);
                            setCalcResult(item.result);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D131B] text-xs font-mono hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                        >
                          <span className="text-slate-500 truncate">{item.expr}</span>
                          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                            = {item.result}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleRunTool} className="space-y-4">
                {activeTool === 'translator' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Bahasa Sasaran
                    </label>
                    <select
                      value={targetLang}
                      onChange={(e) => setTargetLang(e.target.value)}
                      className="w-full sm:w-64 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-sm text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="Bahasa Inggeris">Bahasa Inggeris</option>
                      <option value="Bahasa Melayu">Bahasa Melayu</option>
                      <option value="Bahasa Arab">Bahasa Arab</option>
                      <option value="Bahasa Jepun">Bahasa Jepun</option>
                      <option value="Bahasa Mandarin">Bahasa Mandarin</option>
                      <option value="Bahasa Korea">Bahasa Korea</option>
                      <option value="Bahasa Perancis">Bahasa Perancis</option>
                    </select>
                  </div>
                )}

                {activeTool === 'writer' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Gaya Penulisan
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full sm:w-64 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-sm text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="Profesional">Profesional & Rasmi</option>
                      <option value="Mesra & Santai">Mesra & Santai</option>
                      <option value="Akademik">Akademik & Ilmiah</option>
                      <option value="Ringkas & Tegas">Ringkas & Tegas</option>
                    </select>
                  </div>
                )}

                {activeTool === 'scanner' && (
                  <div>
                    <label className="flex items-center justify-center gap-2.5 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] hover:border-slate-400 cursor-pointer text-xs text-slate-600 dark:text-slate-300">
                      <Upload className="w-4 h-4 accent-text" />
                      <span>
                        {attachment
                          ? `Fail dipilih: ${attachment.name}`
                          : 'Muat naik gambar (JPG/PNG) atau dokumen (PDF/TXT)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.txt,.md,.csv,.json"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {activeTool === 'scanner' ? 'Arahan Tambahan (Pilihan)' : 'Input Teks'}
                  </label>
                  <textarea
                    rows={5}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Masukkan teks, topik, atau arahan di sini..."
                    className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-slate-400 resize-y"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isRunning}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-bg disabled:opacity-50 inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {isRunning && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isRunning ? 'Sedang Memproses...' : 'Jalankan Alat AI'}</span>
                  </button>
                </div>
              </form>
            )}

            {output && activeTool !== 'calculator' && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hasil Pemprosesan
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(output);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Disalin' : 'Salin'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSaveToNote(
                          `${currentToolMeta.name}: ${inputText.slice(0, 40) || 'Hasil'}`,
                          output,
                          currentToolMeta.noteCategory
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 accent-text" />
                      <span>Simpan ke Nota</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onContinueInChat(
                          `Berdasarkan hasil ${currentToolMeta.name} ini, mari bincangkan tindakan seterusnya:\n\n${output.slice(0, 1500)}`
                        )
                      }
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Teruskan di Chat</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0D131B] border border-slate-200 dark:border-slate-800">
                  <MarkdownMessage content={output} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
