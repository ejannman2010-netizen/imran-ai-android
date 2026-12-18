import React, { useEffect, useState } from 'react';
import {
  Menu,
  Globe,
  Code2,
  Shapes,
  History,
  Loader2,
  Download,
  Copy,
  Check,
  BookmarkPlus,
  Monitor,
  Tablet,
  Smartphone,
  Trash2,
  Eye,
  Upload,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import {
  AttachmentPayload,
  ConnectorInfo,
  NoteCategory,
  StudioCreationKind,
  StudioCreationRecord,
} from '../types';
import { MarkdownMessage } from './MarkdownMessage';
import { fileToAttachment } from '../lib/audio';

interface StudioPanelProps {
  onOpenSidebar: () => void;
  creations: StudioCreationRecord[];
  connectors: ConnectorInfo[];
  onSaveCreation: (
    record: Omit<StudioCreationRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => void;
  onDeleteCreation: (id: string) => void;
  onSaveToNote: (title: string, content: string, category: NoteCategory) => void;
  initialWebDraft: { title: string; html: string } | null;
  onClearWebDraft: () => void;
  onNotify: (msg: string) => void;
}

type StudioTab = 'web' | 'code' | 'visual' | 'history';

async function compressDataUrlForStorage(dataUrl: string, maxChars = 43000): Promise<string> {
  if (dataUrl.length <= maxChars) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(img.width || 480, img.height || 480));
      canvas.width = Math.max(120, Math.round(img.width * scale));
      canvas.height = Math.max(120, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, maxChars));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const q70 = canvas.toDataURL('image/jpeg', 0.72);
      resolve(q70.length <= maxChars ? q70 : canvas.toDataURL('image/jpeg', 0.45));
    };
    img.onerror = () => resolve(dataUrl.slice(0, maxChars));
    img.src = dataUrl;
  });
}

export const StudioPanel: React.FC<StudioPanelProps> = ({
  onOpenSidebar,
  creations,
  connectors,
  onSaveCreation,
  onDeleteCreation,
  onSaveToNote,
  initialWebDraft,
  onClearWebDraft,
  onNotify,
}) => {
  const [tab, setTab] = useState<StudioTab>('web');
  const [visualMode, setVisualMode] = useState<'image' | 'svg'>('image');

  // Free AI Image Generator State
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgStyle, setImgStyle] = useState('Realistik & Sinematik');
  const [imgConnector, setImgConnector] = useState<'auto' | 'pollinations' | 'huggingface' | 'cloudflare'>(
    'auto'
  );
  const [imgDataUrl, setImgDataUrl] = useState('');
  const [imgTitle, setImgTitle] = useState('');
  const [imgProviderUsed, setImgProviderUsed] = useState('');
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);

  // Web Builder State
  const [webPrompt, setWebPrompt] = useState('');
  const [webStyle, setWebStyle] = useState('Moden & Minimalis');
  const [webTitle, setWebTitle] = useState('');
  const [webHtml, setWebHtml] = useState('');
  const [webSummary, setWebSummary] = useState('');
  const [webView, setWebView] = useState<'preview' | 'code'>('preview');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [isBuildingWeb, setIsBuildingWeb] = useState(false);
  const [copiedWeb, setCopiedWeb] = useState(false);

  // Code Assistant State
  const [codeTask, setCodeTask] = useState<'generate' | 'explain' | 'debug' | 'structure'>('generate');
  const [codeLang, setCodeLang] = useState('TypeScript / React');
  const [codePrompt, setCodePrompt] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeOutput, setCodeOutput] = useState('');
  const [isRunningCode, setIsRunningCode] = useState(false);

  // Visual SVG + Reference Image Analysis State
  const [svgPrompt, setSvgPrompt] = useState('');
  const [svgStyle, setSvgStyle] = useState('Geometri Moden');
  const [svgRefAttachment, setSvgRefAttachment] = useState<AttachmentPayload | null>(null);
  const [svgTitle, setSvgTitle] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [svgAnalysis, setSvgAnalysis] = useState('');
  const [isDesigningSvg, setIsDesigningSvg] = useState(false);

  useEffect(() => {
    if (initialWebDraft) {
      setTab('web');
      setWebTitle(initialWebDraft.title);
      setWebHtml(initialWebDraft.html);
      setWebSummary('Diimport daripada pratonton chat interaktif.');
      setWebView('preview');
      onClearWebDraft();
    }
  }, [initialWebDraft, onClearWebDraft]);

  const handleBuildWeb = async (isIterate = false) => {
    if (!webPrompt.trim()) {
      onNotify('Sila masukkan arahan untuk membina atau mengubah suai laman web.');
      return;
    }
    setIsBuildingWeb(true);
    try {
      const resp = await fetch('/api/studio/web', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: webPrompt,
          style: webStyle,
          currentHtml: isIterate ? webHtml : '',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana laman web.');

      setWebTitle(data.title || 'Projek Web Studio');
      setWebSummary(data.summary || '');
      setWebHtml(data.html || '');
      setWebView('preview');
      onSaveCreation({
        kind: 'web',
        title: data.title || 'Projek Web Studio',
        prompt: webPrompt.slice(0, 900),
        content: (data.html || '').slice(0, 48000),
        summary: (data.summary || '').slice(0, 450),
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menjana laman web.');
    } finally {
      setIsBuildingWeb(false);
    }
  };

  const handleDownloadText = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunCode = async () => {
    if (!codePrompt.trim() && !codeInput.trim()) {
      onNotify('Sila masukkan arahan atau kod sumber.');
      return;
    }
    setIsRunningCode(true);
    try {
      const resp = await fetch('/api/studio/code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: codeTask,
          language: codeLang,
          prompt: codePrompt,
          codeInput,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal memproses kod.');
      setCodeOutput(data.output || '');
      if (data.output) {
        onSaveCreation({
          kind: 'code',
          title: `${codeLang} · ${codeTask}`.slice(0, 120),
          prompt: (codePrompt || codeInput).slice(0, 900),
          content: data.output.slice(0, 48000),
          summary: `Bantuan pengaturcaraan (${codeTask})`,
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses kod.');
    } finally {
      setIsRunningCode(false);
    }
  };

  const handleDesignSvg = async () => {
    if (!svgPrompt.trim() && !svgRefAttachment) {
      onNotify('Sila masukkan tema ilustrasi atau muat naik gambar rujukan.');
      return;
    }
    setIsDesigningSvg(true);
    try {
      const resp = await fetch('/api/studio/svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: svgPrompt,
          style: svgStyle,
          attachment: svgRefAttachment
            ? {
                name: svgRefAttachment.name,
                mimeType: svgRefAttachment.mimeType,
                data: svgRefAttachment.data,
                kind: svgRefAttachment.kind,
              }
            : undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana rekaan SVG.');

      setSvgTitle(data.title || 'Rekaan Vektor SVG');
      setSvgAnalysis(data.analysis || '');
      setSvgMarkup(data.svg || '');
      if (data.svg) {
        onSaveCreation({
          kind: 'svg',
          title: data.title || 'Rekaan Vektor SVG',
          prompt: svgPrompt.slice(0, 900) || svgRefAttachment?.name || 'Rekaan Vektor',
          content: data.svg.slice(0, 48000),
          summary: (data.analysis || '').slice(0, 450),
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menjana rekaan SVG.');
    } finally {
      setIsDesigningSvg(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!imgPrompt.trim()) {
      onNotify('Sila masukkan penerangan gambar yang ingin dijana.');
      return;
    }
    setIsGeneratingImg(true);
    try {
      const resp = await fetch('/api/studio/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          style: imgStyle,
          connector: imgConnector,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana imej percuma.');

      setImgTitle(data.title || 'Imej AI Percuma');
      setImgDataUrl(data.imageDataUrl || '');
      setImgProviderUsed(data.providerUsed || '');
      if (data.imageDataUrl) {
        const storedData = await compressDataUrlForStorage(data.imageDataUrl);
        onSaveCreation({
          kind: 'image',
          title: (data.title || 'Imej AI').slice(0, 140),
          prompt: imgPrompt.slice(0, 900),
          content: storedData,
          summary: `Dijana melalui ${data.providerUsed || imgConnector}`,
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menjana imej percuma.');
    } finally {
      setIsGeneratingImg(false);
    }
  };

  const handleRefImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await fileToAttachment(file);
      if (att.kind !== 'image') {
        onNotify('Sila pilih fail gambar untuk analisis rujukan.');
        return;
      }
      setSvgRefAttachment(att);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membaca gambar.');
    }
    e.target.value = '';
  };

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'max-w-[390px] mx-auto'
      : viewport === 'tablet'
        ? 'max-w-[768px] mx-auto'
        : 'w-full';

  const svgDataUrl = svgMarkup
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`
    : '';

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
            Studio Penciptaan AI
          </h1>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:inline">
          {creations.length} Karya Disimpan
        </span>
      </header>

      {/* Studio Tabs */}
      <div className="px-4 lg:px-8 pt-4 shrink-0 overflow-x-auto">
        <div className="max-w-6xl mx-auto flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] w-fit">
          {[
            { id: 'web' as StudioTab, label: 'Pembina Web', icon: Globe },
            { id: 'code' as StudioTab, label: 'Pengaturcaraan', icon: Code2 },
            { id: 'visual' as StudioTab, label: 'Imej AI & Vektor', icon: ImageIcon },
            { id: 'history' as StudioTab, label: 'Sejarah Studio', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {tab === 'web' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Controls */}
              <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4 h-fit">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Pembina Laman Web Interaktif
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Jana halaman web lengkap dengan pratonton langsung, sunting kod, dan eksport fail HTML.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Gaya Reka Bentuk
                  </label>
                  <select
                    value={webStyle}
                    onChange={(e) => setWebStyle(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  >
                    <option value="Moden & Minimalis">Moden &amp; Minimalis</option>
                    <option value="Korporat Gelap">Korporat Gelap</option>
                    <option value="Editorial Cerah">Editorial Cerah</option>
                    <option value="SaaS Produktiviti">SaaS Produktiviti</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Arahan Laman Web
                  </label>
                  <textarea
                    rows={5}
                    value={webPrompt}
                    onChange={(e) => setWebPrompt(e.target.value)}
                    placeholder="Contoh: Bina laman pendaratan kedai kopi artisan di Kuala Lumpur dengan senarai menu, penapis kategori, dan borang tempahan..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={isBuildingWeb}
                    onClick={() => handleBuildWeb(false)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isBuildingWeb ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sedang Membina Laman Web...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Jana Laman Web Baharu</span>
                      </>
                    )}
                  </button>

                  {webHtml && (
                    <button
                      type="button"
                      disabled={isBuildingWeb}
                      onClick={() => handleBuildWeb(true)}
                      className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      Ubah Suai Laman Sedia Ada
                    </button>
                  )}
                </div>

                {webSummary && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {webSummary}
                  </p>
                )}
              </div>

              {/* Right Preview & Code Editor */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] flex flex-col overflow-hidden min-h-[540px]">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#161D27]">
                      <button
                        type="button"
                        onClick={() => setWebView('preview')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          webView === 'preview'
                            ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratonton</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWebView('code')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                          webView === 'code'
                            ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-500'
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Edit Kod</span>
                      </button>
                    </div>
                    {webTitle && (
                      <span className="text-xs font-medium text-slate-500 truncate hidden sm:inline">
                        {webTitle}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {webView === 'preview' && webHtml && (
                      <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#161D27]">
                        <button
                          type="button"
                          onClick={() => setViewport('desktop')}
                          title="Paparan Desktop"
                          className={`p-1.5 rounded-md cursor-pointer ${
                            viewport === 'desktop' ? 'bg-white dark:bg-[#0F141B] accent-text' : 'text-slate-400'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewport('tablet')}
                          title="Paparan Tablet"
                          className={`p-1.5 rounded-md cursor-pointer ${
                            viewport === 'tablet' ? 'bg-white dark:bg-[#0F141B] accent-text' : 'text-slate-400'
                          }`}
                        >
                          <Tablet className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewport('mobile')}
                          title="Paparan Telefon"
                          className={`p-1.5 rounded-md cursor-pointer ${
                            viewport === 'mobile' ? 'bg-white dark:bg-[#0F141B] accent-text' : 'text-slate-400'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {webHtml && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(webHtml);
                            setCopiedWeb(true);
                            setTimeout(() => setCopiedWeb(false), 1800);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {copiedWeb ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>Salin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadText(
                              `${(webTitle || 'imran-web').replace(/[^a-zA-Z0-9_-]/g, '_')}.html`,
                              webHtml,
                              'text/html;charset=utf-8'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-white accent-bg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Eksport .html</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 bg-slate-100 dark:bg-[#0B0F14] p-2 sm:p-4 flex flex-col">
                  {!webHtml ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
                      <Globe className="w-8 h-8 text-slate-400" />
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Pratonton Laman Web
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                        Masukkan idea laman web anda di sebelah kiri untuk menjana reka bentuk dan pratonton secara langsung.
                      </p>
                    </div>
                  ) : webView === 'preview' ? (
                    <div className={`flex-1 transition-all ${viewportWidthClass} rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white`}>
                      <iframe
                        title={webTitle || 'Pratonton Web'}
                        srcDoc={webHtml}
                        sandbox="allow-scripts"
                        className="w-full h-[460px] border-0 bg-white"
                      />
                    </div>
                  ) : (
                    <textarea
                      value={webHtml}
                      onChange={(e) => setWebHtml(e.target.value)}
                      className="flex-1 min-h-[460px] w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-xs outline-none resize-none"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'code' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4 h-fit">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Pembantu Pengaturcaraan
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Jana kod, terangkan fungsi kod, kesan &amp; baiki ralat, atau susun seni bina projek.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'generate', label: 'Jana Kod' },
                    { id: 'explain', label: 'Terangkan Kod' },
                    { id: 'debug', label: 'Baiki Ralat' },
                    { id: 'structure', label: 'Susun Projek' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCodeTask(item.id as typeof codeTask)}
                      className={`h-9 rounded-lg border text-xs font-medium cursor-pointer ${
                        codeTask === item.id
                          ? 'accent-border accent-soft-bg accent-text'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Bahasa / Rangka Kerja
                  </label>
                  <select
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  >
                    <option value="TypeScript / React">TypeScript / React</option>
                    <option value="Kotlin / Android Compose">Kotlin / Android Compose</option>
                    <option value="Python">Python</option>
                    <option value="HTML / CSS / JavaScript">HTML / CSS / JavaScript</option>
                    <option value="SQL / PostgreSQL">SQL / PostgreSQL</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Arahan atau Mesej Ralat
                  </label>
                  <textarea
                    rows={3}
                    value={codePrompt}
                    onChange={(e) => setCodePrompt(e.target.value)}
                    placeholder="Nyatakan fungsi yang ingin dibina atau ralat yang dialami..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                  />
                </div>

                {(codeTask === 'explain' || codeTask === 'debug' || codeTask === 'structure') && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Kod Sumber (Pilihan)
                    </label>
                    <textarea
                      rows={5}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="Tampal kod anda di sini..."
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs outline-none resize-y"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={isRunningCode}
                  onClick={handleRunCode}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isRunningCode ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    <span>Jalankan Pembantu Kod</span>
                  )}
                </button>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-3 min-h-[460px]">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Hasil &amp; Penjelasan Kod
                  </span>
                  {codeOutput && (
                    <button
                      type="button"
                      onClick={() =>
                        onSaveToNote(`Kod ${codeLang}`, codeOutput, 'kod')
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Simpan ke Nota</span>
                    </button>
                  )}
                </div>

                {codeOutput ? (
                  <div className="text-sm">
                    <MarkdownMessage content={codeOutput} />
                  </div>
                ) : (
                  <div className="h-72 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 text-center">
                    Jawapan kod, penjelasan, atau pembaikan ralat akan dipaparkan di sini.
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'visual' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] w-fit">
                  <button
                    type="button"
                    onClick={() => setVisualMode('image')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      visualMode === 'image'
                        ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Penjana Imej AI (Percuma)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualMode('svg')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      visualMode === 'svg'
                        ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Shapes className="w-3.5 h-3.5" />
                    <span>Pereka Vektor SVG &amp; Analisis Imej</span>
                  </button>
                </div>
              </div>

              {visualMode === 'image' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4 h-fit">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Penjana Imej AI (Penyambung Percuma)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Jana gambar raster berkualiti tinggi terus tanpa kunci API Google berbayar.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Penyambung Imej
                      </label>
                      <select
                        value={imgConnector}
                        onChange={(e) =>
                          setImgConnector(
                            e.target.value as 'auto' | 'pollinations' | 'huggingface' | 'cloudflare'
                          )
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                      >
                        <option value="auto">
                          Auto Pintar · Sambung Automatik (Sedia Terus)
                        </option>
                        <option value="pollinations">
                          Pollinations AI · Flux Percuma (Sedia Terus)
                        </option>
                        {connectors.find((c) => c.id === 'cloudflare')?.configured && (
                          <option value="cloudflare">
                            Cloudflare Workers AI · FLUX.1-schnell (Aktif)
                          </option>
                        )}
                        {connectors.find((c) => c.id === 'huggingface')?.configured && (
                          <option value="huggingface">
                            Hugging Face · FLUX.1-schnell (Aktif)
                          </option>
                        )}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Gaya Visual
                      </label>
                      <select
                        value={imgStyle}
                        onChange={(e) => setImgStyle(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                      >
                        <option value="Realistik & Sinematik">Realistik &amp; Sinematik</option>
                        <option value="Ilustrasi Digital Moden">Ilustrasi Digital Moden</option>
                        <option value="3D Render Futuristik">3D Render Futuristik</option>
                        <option value="Minimalis Fotografi Produk">Minimalis Fotografi Produk</option>
                        <option value="Seni Anime Halus">Seni Anime Halus</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Arahan Imej (Prompt)
                      </label>
                      <textarea
                        rows={4}
                        value={imgPrompt}
                        onChange={(e) => setImgPrompt(e.target.value)}
                        placeholder="Contoh: Pemandangan matahari terbenam futuristik di Kuala Lumpur dengan cahaya keemasan..."
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isGeneratingImg}
                      onClick={handleGenerateImage}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isGeneratingImg ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sedang Menjana Imej AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Jana Imej AI Sekarang</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate block">
                          {imgTitle || 'Pratonton Hasil Imej AI'}
                        </span>
                        {imgProviderUsed && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Penyambung: {imgProviderUsed}
                          </span>
                        )}
                      </div>
                      {imgDataUrl && (
                        <a
                          href={imgDataUrl}
                          download={`${(imgTitle || 'imran-ai-img').replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-white accent-bg inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Muat Turun</span>
                        </a>
                      )}
                    </div>

                    {imgDataUrl ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F14] p-3 flex items-center justify-center">
                        <img
                          src={imgDataUrl}
                          alt={imgTitle || 'Imej AI Dijana'}
                          className="max-h-96 w-auto rounded-lg object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-72 flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                        <ImageIcon className="w-8 h-8 text-slate-400" />
                        <p>Gambar yang dijana melalui penyambung percuma akan dipaparkan di sini dan disimpan ke Sejarah Studio.</p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4 h-fit">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Pereka Vektor SVG &amp; Analisis Imej Rujukan
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Jana logo, ikon, poster vektor SVG bersih, atau muat naik gambar rujukan untuk dianalisis.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Gaya Grafik
                      </label>
                      <select
                        value={svgStyle}
                        onChange={(e) => setSvgStyle(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                      >
                        <option value="Geometri Moden">Geometri Moden</option>
                        <option value="Minimalis Korporat">Minimalis Korporat</option>
                        <option value="Poster Editorial">Poster Editorial</option>
                        <option value="Ilustrasi Landskap">Ilustrasi Landskap</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Penerangan Rekaan / Tema
                      </label>
                      <textarea
                        rows={4}
                        value={svgPrompt}
                        onChange={(e) => setSvgPrompt(e.target.value)}
                        placeholder="Contoh: Logo futuristik syarikat tenaga solar Malaysia dengan motif matahari dan daun zamrud..."
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 accent-text" />
                        <span>
                          {svgRefAttachment ? svgRefAttachment.name : 'Muat Naik Imej Rujukan'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleRefImageSelect}
                          className="hidden"
                        />
                      </label>
                      {svgRefAttachment && (
                        <button
                          type="button"
                          onClick={() => setSvgRefAttachment(null)}
                          className="text-xs text-rose-500 cursor-pointer"
                        >
                          Buang
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isDesigningSvg}
                      onClick={handleDesignSvg}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isDesigningSvg ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Menjana Rekaan Vektor...</span>
                        </>
                      ) : (
                        <span>Jana Ilustrasi SVG</span>
                      )}
                    </button>
                  </div>

                  <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {svgTitle || 'Pratonton Kanvas Vektor'}
                      </span>
                      {svgMarkup && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadText(
                              `${(svgTitle || 'imran-vector').replace(/[^a-zA-Z0-9_-]/g, '_')}.svg`,
                              svgMarkup,
                              'image/svg+xml;charset=utf-8'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-white accent-bg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Muat Turun .svg</span>
                        </button>
                      )}
                    </div>

                    {svgDataUrl ? (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F14] p-4 flex items-center justify-center">
                          <img
                            src={svgDataUrl}
                            alt={svgTitle || 'Rekaan Vektor IMRAN AI'}
                            className="max-h-72 w-auto rounded-lg"
                          />
                        </div>
                        {svgAnalysis && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {svgAnalysis}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                        <Shapes className="w-8 h-8 text-slate-400" />
                        <p>Hasil ilustrasi vektor SVG dan analisis gaya visual akan dipaparkan di sini.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Sejarah Hasil Studio Penciptaan
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Semua imej AI, laman web, rekaan SVG, dan kod yang pernah dijana disimpan untuk akses semula.
                </p>
              </div>

              {creations.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada karya studio disimpan lagi. Cuba jana imej AI, laman web, atau ilustrasi SVG dahulu.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {creations.map((c) => {
                    const ext =
                      c.kind === 'web'
                        ? 'html'
                        : c.kind === 'svg'
                          ? 'svg'
                          : c.kind === 'image'
                            ? 'jpg'
                            : 'md';
                    const kindLabel: Record<StudioCreationKind, string> = {
                      web: 'Laman Web',
                      svg: 'Vektor SVG',
                      code: 'Kod Program',
                      image: 'Imej AI',
                    };
                    return (
                      <div
                        key={c.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {c.title}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {kindLabel[c.kind]} · {new Date(c.updatedAtMs).toLocaleDateString('ms-MY')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteCreation(c.id)}
                            aria-label="Padam karya"
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {c.kind === 'image' && c.content.startsWith('data:image/') && (
                          <img
                            src={c.content}
                            alt={c.title}
                            className="w-full h-36 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                          />
                        )}

                        {c.summary && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                            {c.summary}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                          <button
                            type="button"
                            onClick={() => {
                              if (c.kind === 'web') {
                                setWebTitle(c.title);
                                setWebHtml(c.content);
                                setWebSummary(c.summary);
                                setWebView('preview');
                                setTab('web');
                              } else if (c.kind === 'svg') {
                                setSvgTitle(c.title);
                                setSvgMarkup(c.content);
                                setSvgAnalysis(c.summary);
                                setVisualMode('svg');
                                setTab('visual');
                              } else if (c.kind === 'image') {
                                setImgTitle(c.title);
                                setImgDataUrl(c.content);
                                setImgProviderUsed(c.summary);
                                setVisualMode('image');
                                setTab('visual');
                              } else {
                                setCodeOutput(c.content);
                                setTab('code');
                              }
                            }}
                            className="text-[11px] font-medium accent-text hover:underline cursor-pointer"
                          >
                            Buka Semula
                          </button>
                          {c.kind === 'image' ? (
                            <a
                              href={c.content}
                              download={`${c.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`}
                              className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              Muat Turun
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadText(
                                  `${c.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.${ext}`,
                                  c.content,
                                  'text/plain;charset=utf-8'
                                )
                              }
                              className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                            >
                              Muat Turun
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
