import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Menu,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { PreferredLanguage } from '../types';

interface WebSearchItem {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

interface BrowseSearchResponse {
  mode: 'search';
  query: string;
  results: WebSearchItem[];
  fetchedAt: string;
}

interface BrowsePageResponse {
  mode: 'page';
  finalUrl: string;
  statusCode: number;
  fetchedAt: string;
  title: string;
  description: string;
  hostname: string;
  paragraphs: string[];
  links: Array<{ label: string; url: string }>;
}

type BrowseResponse = BrowseSearchResponse | BrowsePageResponse;

interface WebBrowserPanelProps {
  onOpenSidebar: () => void;
  preferredLanguage: PreferredLanguage;
  initialTarget?: string | null;
  onConsumeInitialTarget?: () => void;
  onAskAiWithContext: (prompt: string) => void;
  onNotify: (msg: string) => void;
}

const QUICK_BOOKMARKS: Array<{ label: string; target: string }> = [
  { label: 'Berita Malaysia', target: 'berita terkini Malaysia hari ini' },
  { label: 'Wikipedia BM', target: 'https://ms.wikipedia.org/wiki/Laman_Utama' },
  { label: 'Cuaca KL', target: 'cuaca Kuala Lumpur hari ini' },
  { label: 'Harga Emas', target: 'harga emas Malaysia hari ini' },
  { label: 'Teknologi AI', target: 'berita teknologi AI terkini' },
];

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatTimeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ms-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export const WebBrowserPanel: React.FC<WebBrowserPanelProps> = ({
  onOpenSidebar,
  preferredLanguage,
  initialTarget,
  onConsumeInitialTarget,
  onAskAiWithContext,
  onNotify,
}) => {
  const [addressInput, setAddressInput] = useState('berita terkini Malaysia hari ini');
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [currentData, setCurrentData] = useState<BrowseResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runBrowse = useCallback(
    async (rawTarget: string, pushHistory = true) => {
      const target = rawTarget.trim();
      if (!target) return;

      setAddressInput(target);
      setLoading(true);
      setErrorMsg(null);

      try {
        const resp = await fetch('/api/web/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: target,
            language: preferredLanguage,
          }),
        });
        const data = (await resp.json()) as BrowseResponse & { error?: string };
        if (!resp.ok) {
          throw new Error(data.error || 'Gagal melayari alamat web tersebut.');
        }

        setCurrentData(data);
        const canonical = data.mode === 'page' ? data.finalUrl : data.query;
        setAddressInput(canonical);

        if (pushHistory) {
          setHistoryStack((prev) => {
            const trimmed = prev.slice(0, historyIndex + 1);
            if (trimmed[trimmed.length - 1] === canonical) return trimmed;
            return [...trimmed, canonical].slice(-25);
          });
          setHistoryIndex((prev) => Math.min(prev + 1, 24));
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungi pelayar web.');
      } finally {
        setLoading(false);
      }
    },
    [preferredLanguage, historyIndex]
  );

  useEffect(() => {
    if (initialTarget && initialTarget.trim()) {
      void runBrowse(initialTarget.trim(), true);
      onConsumeInitialTarget?.();
    } else if (!currentData && !loading && historyStack.length === 0) {
      void runBrowse('berita terkini Malaysia hari ini', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTarget]);

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex >= 0 && historyIndex < historyStack.length - 1;

  const handleBack = () => {
    if (!canGoBack) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    void runBrowse(historyStack[nextIdx], false);
  };

  const handleForward = () => {
    if (!canGoForward) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    void runBrowse(historyStack[nextIdx], false);
  };

  const handleRefresh = () => {
    const target = currentData?.mode === 'page' ? currentData.finalUrl : addressInput;
    if (target.trim()) {
      void runBrowse(target, false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runBrowse(addressInput, true);
  };

  const handleSummarizePage = () => {
    if (!currentData) return;
    if (currentData.mode === 'page') {
      const contentPreview = currentData.paragraphs.join('\n\n').slice(0, 3800);
      onAskAiWithContext(
        `Sila ringkaskan dan terangkan isi penting daripada laman web masa nyata ini (${currentData.title} - ${currentData.finalUrl}):\n\n${contentPreview}`
      );
      return;
    }
    const itemsText = currentData.results
      .slice(0, 6)
      .map((r, idx) => `${idx + 1}. ${r.title} (${r.source}) — ${r.snippet}`)
      .join('\n');
    onAskAiWithContext(
      `Berdasarkan hasil carian web masa nyata bagi "${currentData.query}":\n\n${itemsText}\n\nSila rumuskan maklumat terkini yang paling penting.`
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-[#0A0D12]">
      {/* Browser Top Toolbar */}
      <header className="px-3 sm:px-5 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F141B] space-y-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Buka menu"
            className="lg:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              disabled={!canGoBack || loading}
              aria-label="Undur"
              className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={!canGoForward || loading}
              aria-label="Maju"
              className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              aria-label="Muat semula"
              className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Masukkan URL (cth: ms.wikipedia.org) atau cari web masa nyata..."
                className="w-full h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161D27] text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[38px] px-3.5 rounded-xl accent-bg text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-95 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Pergi</span>
            </button>
          </form>
        </div>

        {/* Quick Live Bookmarks */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_BOOKMARKS.map((bm) => (
            <button
              key={bm.label}
              type="button"
              onClick={() => void runBrowse(bm.target, true)}
              className="min-h-[28px] px-2.5 rounded-full text-[11px] font-medium border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#131A24] text-slate-600 dark:text-slate-300 hover:border-emerald-500/60 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {bm.label}
            </button>
          ))}
          {currentData && (
            <button
              type="button"
              onClick={handleSummarizePage}
              className="ml-auto min-h-[28px] px-3 rounded-full text-[11px] font-semibold accent-soft-bg accent-text border accent-border whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Ringkaskan dengan AI</span>
            </button>
          )}
        </div>
      </header>

      {/* Live Browser Viewport */}
      <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-5 pb-20 lg:pb-8">
        <div className="max-w-4xl mx-auto space-y-4">
          {errorMsg && (
            <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-200 text-sm">
              {errorMsg}
            </div>
          )}

          {loading && !currentData && (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin accent-text" />
              <p className="text-sm">Sedang melayari web masa nyata...</p>
            </div>
          )}

          {currentData?.mode === 'search' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Hasil Carian Masa Nyata: {currentData.query}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {currentData.results.length} sumber ditemui · Dikemas kini{' '}
                    {formatTimeLabel(currentData.fetchedAt)}
                  </p>
                </div>
              </div>

              {currentData.results.length === 0 ? (
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] text-sm text-slate-500 dark:text-slate-400">
                  Tiada hasil ditemui buat masa ini. Cuba kata kunci lain atau masukkan URL penuh.
                </div>
              ) : (
                <div className="space-y-3">
                  {currentData.results.map((item) => (
                    <article
                      key={item.url}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-2 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-[11px] font-medium accent-text truncate">
                            {item.source}
                          </div>
                          <button
                            type="button"
                            onClick={() => void runBrowse(item.url, true)}
                            className="text-left text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer"
                          >
                            {item.title}
                          </button>
                        </div>
                        {isSafeHttpUrl(item.url) && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Buka di tab luar"
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.snippet}
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void runBrowse(item.url, true)}
                          className="min-h-[30px] px-3 rounded-lg bg-slate-100 dark:bg-[#1A2230] text-slate-800 dark:text-slate-100 text-xs font-medium hover:opacity-90 cursor-pointer"
                        >
                          Buka Dalam Pelayar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAskAiWithContext(
                              `Sila semak dan terangkan info terkini daripada sumber ini: ${item.title} (${item.url})`
                            )
                          }
                          className="min-h-[30px] px-3 rounded-lg accent-soft-bg accent-text text-xs font-medium hover:opacity-90 cursor-pointer"
                        >
                          Tanya IMRAN AI
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {currentData?.mode === 'page' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium accent-text">{currentData.hostname}</span>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>HTTP {currentData.statusCode}</span>
                    <span>·</span>
                    <span>Dimuat {formatTimeLabel(currentData.fetchedAt)}</span>
                    {isSafeHttpUrl(currentData.finalUrl) && (
                      <a
                        href={currentData.finalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline ml-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Asal</span>
                      </a>
                    )}
                  </div>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                  {currentData.title}
                </h1>
                {currentData.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentData.description}
                  </p>
                )}
              </div>

              <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-3.5">
                {currentData.paragraphs.length > 0 ? (
                  currentData.paragraphs.map((para, idx) => (
                    <p
                      key={`${idx}-${para.slice(0, 16)}`}
                      className="text-sm text-slate-700 dark:text-slate-200 leading-7 whitespace-pre-line"
                    >
                      {para}
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Laman ini memuatkan kandungannya secara dinamik (JavaScript penuh). Anda boleh
                    ketik &ldquo;Asal&rdquo; untuk membukanya dalam tab pelayar penuh.
                  </p>
                )}
              </div>

              {currentData.links.length > 0 && (
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Link2 className="w-3.5 h-3.5 accent-text" />
                    <span>Pautan Dalam Laman (klik untuk terus layari)</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentData.links.map((lk) => (
                      <button
                        key={lk.url}
                        type="button"
                        onClick={() => {
                          onNotify(`Membuka ${lk.label}...`);
                          void runBrowse(lk.url, true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161D27] text-xs text-slate-700 dark:text-slate-200 hover:border-emerald-500/60 cursor-pointer text-left max-w-xs truncate"
                      >
                        {lk.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
