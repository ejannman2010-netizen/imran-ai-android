import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  RotateCcw,
  Trophy,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  ExternalLink,
  ListChecks,
  Columns3,
  MousePointerClick,
  Flashlight,
  Bluetooth,
  Wifi,
  Settings,
  Smartphone,
  Phone,
  MessageSquare,
  Mail,
  MapPin,
  Radio,
  Send,
  Download,
  FileCode2,
} from 'lucide-react';
import {
  DeviceActionData,
  GameStateData,
  InChatUIData,
  InteractiveChoicesData,
  InteractiveSelectData,
  NoteCategory,
  QuizData,
} from '../types';
import { executeDeviceAction } from '../lib/deviceActions';

interface MarkdownMessageProps {
  content: string;
  isStreaming?: boolean;
  onGameChoice?: (choiceLabel: string) => void;
  onGameRestart?: () => void;
  onSelectChoice?: (promptText: string) => void;
  onSaveInteractiveNote?: (title: string, content: string, category: NoteCategory) => void;
  onOpenInWebStudio?: (title: string, html: string) => void;
  onOpenLiveAssistant?: () => void;
}

function InteractiveQuizCard({ quiz }: { quiz: QuizData }) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const total = quiz.questions?.length || 0;
  const correctCount = useMemo(() => {
    if (!submitted) return 0;
    return quiz.questions.reduce((acc, q) => {
      return acc + (selected[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
  }, [quiz.questions, selected, submitted]);

  if (!quiz.questions || quiz.questions.length === 0) return null;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {quiz.topic || 'Kuiz Interaktif'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tahap: {quiz.level || 'Umum'} · {total} Soalan
          </p>
        </div>
        {submitted && (
          <div className="text-xs font-semibold tabular-nums accent-text">
            Markah: {correctCount}/{total} ({Math.round((correctCount / total) * 100)}%)
          </div>
        )}
      </div>

      <div className="space-y-4">
        {quiz.questions.map((q, qIdx) => {
          const picked = selected[q.id];
          return (
            <div key={q.id || qIdx} className="space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {qIdx + 1}. {q.question}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, oIdx) => {
                  const isPicked = picked === oIdx;
                  const isCorrect = oIdx === q.correctIndex;
                  let btnClass =
                    'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131A24] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500';
                  if (submitted) {
                    if (isCorrect) {
                      btnClass =
                        'border-emerald-500/70 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                    } else if (isPicked && !isCorrect) {
                      btnClass =
                        'border-rose-500/70 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                    }
                  } else if (isPicked) {
                    btnClass = 'accent-border accent-soft-bg text-slate-900 dark:text-white font-medium';
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setSelected((prev) => ({ ...prev, [q.id]: oIdx }))}
                      className={`min-h-[42px] px-3 py-2 rounded-lg border text-left text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${btnClass}`}
                    >
                      <span>{opt}</span>
                      {submitted && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />}
                      {submitted && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
                      )}
                    </button>
                  );
                })}
              </div>
              {submitted && q.explanation && (
                <div
                  className={`mt-1.5 rounded-lg border px-3 py-2 text-xs space-y-0.5 ${
                    picked === q.correctIndex
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  <div className="font-semibold">
                    {picked === q.correctIndex
                      ? '✓ BETUL!'
                      : `✕ SALAH. Jawapan betul: ${q.options[q.correctIndex] || '-'}`}
                  </div>
                  <p>{q.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        {submitted ? (
          <button
            type="button"
            onClick={() => {
              setSelected({});
              setSubmitted(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Cuba Semula Kuiz</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={Object.keys(selected).length < total}
            onClick={() => setSubmitted(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg disabled:opacity-40 transition-colors cursor-pointer"
          >
            HANTAR JAWAPAN ({Object.keys(selected).length}/{total})
          </button>
        )}
      </div>
    </div>
  );
}

function InteractiveSelectCard({
  data,
  isStreaming,
  onSelectChoice,
}: {
  data: InteractiveSelectData;
  isStreaming?: boolean;
  onSelectChoice?: (promptText: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  if (!data.options || data.options.length === 0) return null;

  const isMultiple = data.selectionType === 'multiple';
  const isQuiz = data.kind === 'quiz' && Array.isArray(data.correctIds) && data.correctIds.length > 0;
  const correctSet = new Set(data.correctIds || []);
  const selectedSet = new Set(selectedIds);

  const isExactCorrect =
    isQuiz &&
    submitted &&
    selectedSet.size === correctSet.size &&
    Array.from(correctSet).every((cid) => selectedSet.has(cid));

  const toggleOption = (id: string) => {
    if (submitted || isStreaming) return;
    if (isMultiple) {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    } else {
      setSelectedIds([id]);
    }
  };

  const handleSubmit = () => {
    if (selectedIds.length === 0 || submitted || isStreaming) return;
    setSubmitted(true);

    const formattedSelected = data.options
      .map((opt, idx) => {
        const oid = opt.id || `opt_${idx}`;
        const letter = opt.letter || String.fromCharCode(65 + idx);
        return { oid, text: `${letter}. ${opt.label}` };
      })
      .filter((item) => selectedIds.includes(item.oid))
      .map((item) => item.text);

    if (isQuiz) {
      const formattedCorrect = data.options
        .map((opt, idx) => {
          const oid = opt.id || `opt_${idx}`;
          const letter = opt.letter || String.fromCharCode(65 + idx);
          return { oid, text: `${letter}. ${opt.label}` };
        })
        .filter((item) => correctSet.has(item.oid))
        .map((item) => item.text);

      const exactMatch =
        selectedIds.length === correctSet.size &&
        Array.from(correctSet).every((cid) => selectedIds.includes(cid));

      onSelectChoice?.(
        `[Jawapan Kuiz Dihantar]\nSoalan: ${data.question}\nJawapan dipilih: ${formattedSelected.join(', ')}\nKeputusan semakan: ${
          exactMatch
            ? 'BETUL'
            : `SALAH (Jawapan betul: ${formattedCorrect.join(', ')})`
        }\nSila beri maklum balas ringkas dan teruskan perbualan atau soalan seterusnya jika sesuai.`
      );
    } else {
      onSelectChoice?.(
        `Saya memilih jawapan untuk soalan "${data.question}": ${formattedSelected.join(', ')}. Sila teruskan perbualan berdasarkan pilihan ini.`
      );
    }
  };

  const correctOptionLabels = data.options
    .map((opt, idx) => {
      const oid = opt.id || `opt_${idx}`;
      const letter = opt.letter || String.fromCharCode(65 + idx);
      return { oid, text: `${letter}. ${opt.label}` };
    })
    .filter((item) => correctSet.has(item.oid))
    .map((item) => item.text);

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
          <ListChecks className="w-4 h-4 accent-text shrink-0" />
          <span>{data.topic || (isQuiz ? 'Kuiz Interaktif' : 'Pilihan Jawapan')}</span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {isMultiple ? 'Pilih satu atau lebih (☑)' : 'Pilih satu jawapan (○)'}
        </span>
      </div>

      {data.question && (
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
          {data.question}
        </p>
      )}

      <div className="space-y-2">
        {data.options.map((opt, idx) => {
          const oid = opt.id || `opt_${idx}`;
          const letter = opt.letter || String.fromCharCode(65 + idx);
          const isSelected = selectedSet.has(oid);
          const isOptCorrect = isQuiz && correctSet.has(oid);

          let cardClass =
            'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131A24] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500';
          if (submitted && isQuiz) {
            if (isOptCorrect && isSelected) {
              cardClass =
                'border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100';
            } else if (isOptCorrect && !isSelected) {
              cardClass =
                'border-emerald-500/70 bg-emerald-500/8 text-emerald-800 dark:text-emerald-200';
            } else if (!isOptCorrect && isSelected) {
              cardClass =
                'border-rose-500 bg-rose-500/12 text-rose-900 dark:text-rose-100';
            } else {
              cardClass =
                'border-slate-200/70 dark:border-slate-800 bg-white/60 dark:bg-[#131A24]/60 text-slate-500 dark:text-slate-400';
            }
          } else if (isSelected) {
            cardClass =
              'accent-border accent-soft-bg text-slate-900 dark:text-white shadow-xs';
          }

          return (
            <button
              key={oid}
              type="button"
              disabled={submitted || isStreaming}
              onClick={() => toggleOption(oid)}
              className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left transition-all duration-150 active:scale-[0.99] flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${cardClass}`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-5 h-5 shrink-0 flex items-center justify-center border transition-colors ${
                    isMultiple ? 'rounded-md' : 'rounded-full'
                  } ${
                    submitted && isQuiz
                      ? isOptCorrect
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : isSelected
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      : isSelected
                        ? 'accent-bg border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/70'
                  }`}
                >
                  {submitted && isQuiz ? (
                    isOptCorrect ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : isSelected ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : null
                  ) : isSelected ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : null}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-medium leading-snug">
                    <span className="font-semibold mr-1.5">{letter}.</span>
                    <span>{opt.label}</span>
                  </div>
                  {opt.description && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.description}
                    </div>
                  )}
                </div>
              </div>

              {submitted && isQuiz && isOptCorrect && (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              {submitted && isQuiz && !isOptCorrect && isSelected && (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {submitted && isQuiz && (
        <div
          className={`rounded-xl border p-3.5 space-y-1 text-xs ${
            isExactCorrect
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100'
          }`}
        >
          <div className="font-bold text-sm flex items-center gap-1.5">
            {isExactCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>✓ BETUL!</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>✕ SALAH.</span>
              </>
            )}
          </div>
          {!isExactCorrect && correctOptionLabels.length > 0 && (
            <p className="font-medium">
              Jawapan yang betul: {correctOptionLabels.join(' · ')}
            </p>
          )}
          {data.explanation && (
            <p className="leading-relaxed opacity-90">{data.explanation}</p>
          )}
        </div>
      )}

      {submitted && !isQuiz && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 accent-text shrink-0" />
          <span>Jawapan anda telah dihantar dan dikunci.</span>
        </div>
      )}

      {!submitted && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {selectedIds.length === 0
              ? 'Pilih jawapan di atas'
              : `${selectedIds.length} pilihan dipilih`}
          </span>
          <button
            type="button"
            disabled={selectedIds.length === 0 || isStreaming}
            onClick={handleSubmit}
            className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold tracking-wide text-white accent-bg disabled:opacity-40 inline-flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{data.submitLabel || 'HANTAR JAWAPAN'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function DeviceActionCard({
  actionData,
  onOpenLiveAssistant,
}: {
  actionData: DeviceActionData;
  onOpenLiveAssistant?: () => void;
}) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<boolean | null>(null);
  const [torchState, setTorchState] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);

  const runAction = async (override?: DeviceActionData) => {
    setRunning(true);
    try {
      const result = await executeDeviceAction(override || actionData, onOpenLiveAssistant);
      setStatusOk(result.ok);
      setStatusMsg(result.message);
      if (typeof result.torchActive === 'boolean') {
        setTorchState(result.torchActive);
      }
    } finally {
      setRunning(false);
    }
  };

  const renderIcon = () => {
    switch (actionData.action) {
      case 'flashlight_on':
      case 'flashlight_off':
        return <Flashlight className="w-4 h-4 shrink-0" />;
      case 'bluetooth':
        return <Bluetooth className="w-4 h-4 shrink-0" />;
      case 'open_settings':
        if (actionData.settingKey === 'wifi') return <Wifi className="w-4 h-4 shrink-0" />;
        if (actionData.settingKey === 'bluetooth') return <Bluetooth className="w-4 h-4 shrink-0" />;
        return <Settings className="w-4 h-4 shrink-0" />;
      case 'dial':
        return <Phone className="w-4 h-4 shrink-0" />;
      case 'sms':
        return <MessageSquare className="w-4 h-4 shrink-0" />;
      case 'email':
        return <Mail className="w-4 h-4 shrink-0" />;
      case 'maps':
        return <MapPin className="w-4 h-4 shrink-0" />;
      case 'open_assistant':
        return <Radio className="w-4 h-4 shrink-0" />;
      case 'open_url':
        return <ExternalLink className="w-4 h-4 shrink-0" />;
      default:
        return <Smartphone className="w-4 h-4 shrink-0" />;
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl accent-soft-bg accent-text flex items-center justify-center shrink-0">
            {renderIcon()}
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
              {actionData.label || actionData.appName || 'Tindakan Peranti'}
            </div>
            {(actionData.appName || actionData.target || actionData.settingKey) && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {actionData.appName || actionData.target || actionData.settingKey}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => runAction()}
            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {renderIcon()}
            <span>{actionData.label || 'Laksanakan Sekarang'}</span>
          </button>

          {(actionData.action === 'flashlight_on' || actionData.action === 'flashlight_off' || torchState !== null) && (
            <button
              type="button"
              disabled={running}
              onClick={() =>
                runAction({
                  action: torchState ? 'flashlight_off' : 'flashlight_on',
                  label: torchState ? 'Matikan Lampu Suluh' : 'Hidupkan Lampu Suluh',
                  appName: 'Lampu Suluh',
                })
              }
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 cursor-pointer"
            >
              {torchState ? 'Matikan Lampu Suluh' : 'Hidupkan Lampu Suluh'}
            </button>
          )}
        </div>
      </div>

      {actionData.note && !statusMsg && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {actionData.note}
        </p>
      )}

      {statusMsg && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
            statusOk
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
          }`}
        >
          {statusMsg}
        </div>
      )}
    </div>
  );
}

function InteractiveGameCard({
  game,
  onChoice,
  onRestart,
}: {
  game: GameStateData;
  onChoice?: (label: string) => void;
  onRestart?: () => void;
}) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 accent-text" />
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {game.title || 'Permainan Interaktif'}
          </span>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Tahap {game.level || 1} ·{' '}
          {game.status === 'won' ? 'Tamat (Menang)' : game.status === 'lost' ? 'Tamat' : 'Sedang Berjalan'}
        </span>
      </div>

      {game.choices && game.choices.length > 0 && game.status === 'playing' && (
        <div className="grid grid-cols-1 gap-2">
          {game.choices.map((c, idx) => (
            <button
              key={c.id || idx}
              type="button"
              onClick={() => onChoice?.(c.label)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500 transition-colors flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>
                {idx + 1}. {c.label}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end pt-1">
        <button
          type="button"
          onClick={() => onRestart?.()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Mula Semula Permainan</span>
        </button>
      </div>
    </div>
  );
}

function InteractiveChoicesCard({
  data,
  isStreaming,
  onSelectChoice,
}: {
  data: InteractiveChoicesData;
  isStreaming?: boolean;
  onSelectChoice?: (promptText: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickedSingle, setPickedSingle] = useState<string | null>(null);

  if (!data.choices || data.choices.length === 0) return null;

  const toggleMulti = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const submitMulti = () => {
    if (selectedIds.length === 0 || isStreaming) return;
    const chosen = data.choices
      .filter((c) => selectedIds.includes(c.id))
      .map((c) => c.actionPrompt || c.label);
    onSelectChoice?.(`Saya memilih: ${chosen.join('; ')}`);
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <MousePointerClick className="w-3.5 h-3.5 accent-text shrink-0" />
          <span>{data.prompt || 'Pilihan Tindakan Interaktif'}</span>
        </div>
        {data.allowMultiple && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Pilih satu atau lebih
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {data.choices.map((c, idx) => {
          const id = c.id || `choice_${idx}`;
          const isSelected = data.allowMultiple
            ? selectedIds.includes(id)
            : pickedSingle === id;

          return (
            <button
              key={id}
              type="button"
              disabled={isStreaming}
              onClick={() => {
                if (data.allowMultiple) {
                  toggleMulti(id);
                } else {
                  setPickedSingle(id);
                  onSelectChoice?.(c.actionPrompt || c.label);
                }
              }}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50 ${
                isSelected
                  ? 'accent-border accent-soft-bg text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131A24] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{c.label}</div>
                {c.description && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {c.description}
                  </div>
                )}
              </div>
              {isSelected ? (
                <Check className="w-4 h-4 accent-text shrink-0" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {data.allowMultiple && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={isStreaming || selectedIds.length === 0}
            onClick={submitMulti}
            className="min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium text-white accent-bg disabled:opacity-40 cursor-pointer"
          >
            Teruskan Pilihan ({selectedIds.length})
          </button>
        </div>
      )}
    </div>
  );
}

function InChatInteractiveUICard({
  ui,
  isStreaming,
  onSelectChoice,
  onSaveNote,
  onOpenInWebStudio,
}: {
  ui: InChatUIData;
  isStreaming?: boolean;
  onSelectChoice?: (promptText: string) => void;
  onSaveNote?: (title: string, content: string, category: NoteCategory) => void;
  onOpenInWebStudio?: (title: string, html: string) => void;
}) {
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    if (ui.kind !== 'checklist') return {};
    const initial: Record<string, boolean> = {};
    ui.items.forEach((it, i) => {
      initial[it.id || `i_${i}`] = Boolean(it.done);
    });
    return initial;
  });
  const [expandedStep, setExpandedStep] = useState<string | null>(() =>
    ui.kind === 'steps' && ui.steps[0] ? ui.steps[0].id || 's_0' : null
  );
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [activeCompIdx, setActiveCompIdx] = useState(0);
  const [decisionId, setDecisionId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<'preview' | 'code'>('preview');
  const [copiedHtml, setCopiedHtml] = useState(false);

  if (ui.kind === 'checklist') {
    const items = ui.items || [];
    const doneCount = items.filter((it, i) => checkedMap[it.id || `i_${i}`]).length;
    const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

    return (
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 accent-text" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{ui.title}</h4>
            </div>
            {ui.subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ui.subtitle}</p>
            )}
          </div>
          <span className="text-xs font-semibold tabular-nums accent-text">
            {doneCount}/{items.length} selesai ({pct}%)
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full accent-bg transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="space-y-2">
          {items.map((item, idx) => {
            const key = item.id || `i_${idx}`;
            const checked = Boolean(checkedMap[key]);
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCheckedMap((prev) => ({ ...prev, [key]: !checked }))}
                className={`w-full min-h-[42px] px-3 py-2 rounded-lg border text-left transition-colors flex items-start gap-3 cursor-pointer ${
                  checked
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    checked
                      ? 'accent-bg border-transparent text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {checked && <Check className="w-3 h-3" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-medium ${
                      checked
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </div>
                  {item.note && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.note}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {onSaveNote && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                const body = items
                  .map((it, i) => `- [${checkedMap[it.id || `i_${i}`] ? 'x' : ' '}] ${it.label}${it.note ? ` (${it.note})` : ''}`)
                  .join('\n');
                onSaveNote(ui.title, body, 'tugasan');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5 accent-text" />
              <span>Simpan ke Nota</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  if (ui.kind === 'steps') {
    const steps = ui.steps || [];
    const doneSteps = steps.filter((s, i) => completedSteps[s.id || `s_${i}`]).length;

    return (
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{ui.title}</h4>
            {ui.subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ui.subtitle}</p>
            )}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {doneSteps}/{steps.length} langkah
          </span>
        </div>

        <div className="space-y-2">
          {steps.map((step, idx) => {
            const key = step.id || `s_${idx}`;
            const isOpen = expandedStep === key;
            const isDone = Boolean(completedSteps[key]);
            return (
              <div
                key={key}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] overflow-hidden"
              >
                <div className="flex items-center gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setCompletedSteps((p) => ({ ...p, [key]: !isDone }))}
                    aria-label="Tandakan langkah selesai"
                    className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 cursor-pointer ${
                      isDone
                        ? 'accent-bg text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : idx + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedStep(isOpen ? null : key)}
                    className="flex-1 text-left text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className={isDone ? 'line-through text-slate-400' : ''}>{step.title}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                </div>
                {isOpen && (
                  <div className="px-3 pb-3 pt-1 pl-10 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/70">
                    {step.detail}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (ui.kind === 'comparison') {
    const options = ui.options || [];
    const active = options[activeCompIdx] || options[0];
    if (!active) return null;

    return (
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <Columns3 className="w-4 h-4 accent-text" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{ui.title}</h4>
            {ui.subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{ui.subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] overflow-x-auto">
          {options.map((opt, idx) => (
            <button
              key={opt.id || idx}
              type="button"
              onClick={() => setActiveCompIdx(idx)}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeCompIdx === idx
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.name}
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] p-3.5 space-y-3">
          {active.summary && (
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {active.summary}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {active.pros && active.pros.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Kelebihan
                </div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {active.pros.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {active.cons && active.cons.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  Kekangan / Pertimbangan
                </div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {active.cons.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {active.verdict && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Sesuai untuk: <strong className="text-slate-800 dark:text-slate-200">{active.verdict}</strong>
              </span>
              {onSelectChoice && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    onSelectChoice(`Terangkan pelan pelaksanaan terperinci untuk pilihan "${active.name}".`)
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white accent-bg cursor-pointer disabled:opacity-40"
                >
                  Pilih {active.name}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (ui.kind === 'decision') {
    const options = ui.options || [];
    const chosen = options.find((o, i) => (o.id || `d_${i}`) === decisionId);

    return (
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] p-4 space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{ui.title}</h4>
          {ui.question && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ui.question}</p>
          )}
        </div>

        <div className="space-y-2">
          {options.map((opt, idx) => {
            const key = opt.id || `d_${idx}`;
            const isPicked = decisionId === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDecisionId(key)}
                className={`w-full min-h-[46px] p-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                  isPicked
                    ? 'accent-border accent-soft-bg'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {opt.label}
                    {opt.recommended && (
                      <span className="ml-2 text-[11px] font-normal accent-text">
                        · Disyorkan
                      </span>
                    )}
                  </div>
                  {opt.detail && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.detail}
                    </div>
                  )}
                </div>
                {isPicked && <CheckCircle2 className="w-4 h-4 accent-text shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>

        {chosen && onSelectChoice && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={isStreaming}
              onClick={() =>
                onSelectChoice(`Saya memilih "${chosen.label}". Sila teruskan dengan langkah seterusnya.`)
              }
              className="min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <span>Teruskan dengan Pilihan Ini</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  if (ui.kind === 'html-preview') {
    const handleCopyHtml = async () => {
      await navigator.clipboard.writeText(ui.html || '');
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 1800);
    };

    return (
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white">{ui.title}</h4>
            {ui.description && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{ui.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPreviewTab('preview')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  previewTab === 'preview'
                    ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Pratonton</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('code')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  previewTab === 'code'
                    ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>Kod</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyHtml}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {copiedHtml ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedHtml ? 'Disalin' : 'Salin'}</span>
            </button>

            {onOpenInWebStudio && (
              <button
                type="button"
                onClick={() => onOpenInWebStudio(ui.title, ui.html)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-white accent-bg inline-flex items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Studio Web</span>
              </button>
            )}
          </div>
        </div>

        {previewTab === 'preview' ? (
          <iframe
            title={ui.title}
            srcDoc={ui.html}
            sandbox="allow-scripts"
            className="w-full h-80 bg-white border-0"
          />
        ) : (
          <pre className="p-3.5 max-h-80 overflow-auto text-xs font-mono bg-slate-950 text-slate-200">
            <code>{ui.html}</code>
          </pre>
        )}
      </div>
    );
  }

  return null;
}

const LANG_EXTENSION_MAP: Record<string, { ext: string; mime: string; defaultName: string }> = {
  html: { ext: 'html', mime: 'text/html;charset=utf-8', defaultName: 'laman_utama.html' },
  htm: { ext: 'html', mime: 'text/html;charset=utf-8', defaultName: 'laman_utama.html' },
  css: { ext: 'css', mime: 'text/css;charset=utf-8', defaultName: 'gaya.css' },
  js: { ext: 'js', mime: 'application/javascript;charset=utf-8', defaultName: 'skrip.js' },
  javascript: { ext: 'js', mime: 'application/javascript;charset=utf-8', defaultName: 'skrip.js' },
  mjs: { ext: 'mjs', mime: 'application/javascript;charset=utf-8', defaultName: 'skrip.mjs' },
  ts: { ext: 'ts', mime: 'text/typescript;charset=utf-8', defaultName: 'kod.ts' },
  typescript: { ext: 'ts', mime: 'text/typescript;charset=utf-8', defaultName: 'kod.ts' },
  tsx: { ext: 'tsx', mime: 'text/tsx;charset=utf-8', defaultName: 'komponen.tsx' },
  jsx: { ext: 'jsx', mime: 'text/jsx;charset=utf-8', defaultName: 'komponen.jsx' },
  py: { ext: 'py', mime: 'text/x-python;charset=utf-8', defaultName: 'skrip.py' },
  python: { ext: 'py', mime: 'text/x-python;charset=utf-8', defaultName: 'skrip.py' },
  sh: { ext: 'sh', mime: 'application/x-sh;charset=utf-8', defaultName: 'skrip.sh' },
  bash: { ext: 'sh', mime: 'application/x-sh;charset=utf-8', defaultName: 'skrip.sh' },
  shell: { ext: 'sh', mime: 'application/x-sh;charset=utf-8', defaultName: 'skrip.sh' },
  ps1: { ext: 'ps1', mime: 'text/plain;charset=utf-8', defaultName: 'skrip.ps1' },
  bat: { ext: 'bat', mime: 'text/plain;charset=utf-8', defaultName: 'skrip.bat' },
  json: { ext: 'json', mime: 'application/json;charset=utf-8', defaultName: 'data.json' },
  csv: { ext: 'csv', mime: 'text/csv;charset=utf-8', defaultName: 'data.csv' },
  xml: { ext: 'xml', mime: 'application/xml;charset=utf-8', defaultName: 'fail.xml' },
  svg: { ext: 'svg', mime: 'image/svg+xml;charset=utf-8', defaultName: 'grafik.svg' },
  sql: { ext: 'sql', mime: 'application/sql;charset=utf-8', defaultName: 'kueri.sql' },
  md: { ext: 'md', mime: 'text/markdown;charset=utf-8', defaultName: 'dokumen.md' },
  markdown: { ext: 'md', mime: 'text/markdown;charset=utf-8', defaultName: 'dokumen.md' },
  txt: { ext: 'txt', mime: 'text/plain;charset=utf-8', defaultName: 'dokumen.txt' },
  text: { ext: 'txt', mime: 'text/plain;charset=utf-8', defaultName: 'dokumen.txt' },
  yaml: { ext: 'yaml', mime: 'text/yaml;charset=utf-8', defaultName: 'konfigurasi.yaml' },
  yml: { ext: 'yml', mime: 'text/yaml;charset=utf-8', defaultName: 'konfigurasi.yml' },
  kt: { ext: 'kt', mime: 'text/plain;charset=utf-8', defaultName: 'Main.kt' },
  kotlin: { ext: 'kt', mime: 'text/plain;charset=utf-8', defaultName: 'Main.kt' },
  java: { ext: 'java', mime: 'text/plain;charset=utf-8', defaultName: 'Main.java' },
  php: { ext: 'php', mime: 'text/plain;charset=utf-8', defaultName: 'skrip.php' },
  c: { ext: 'c', mime: 'text/plain;charset=utf-8', defaultName: 'program.c' },
  cpp: { ext: 'cpp', mime: 'text/plain;charset=utf-8', defaultName: 'program.cpp' },
  go: { ext: 'go', mime: 'text/plain;charset=utf-8', defaultName: 'main.go' },
  rs: { ext: 'rs', mime: 'text/plain;charset=utf-8', defaultName: 'main.rs' },
  rust: { ext: 'rs', mime: 'text/plain;charset=utf-8', defaultName: 'main.rs' },
};

function sanitizeDownloadFilename(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._\-]/g, '_').replace(/^_+/, '').slice(0, 80);
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned;
}

function CodeBlock({
  className,
  children,
  onOpenInWebStudio,
}: {
  className?: string;
  children?: React.ReactNode;
  onOpenInWebStudio?: (title: string, html: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const codeText = String(children ?? '').replace(/\n$/, '');
  const langMatch = /language-([^\s]+)/.exec(className || '');
  const rawToken = langMatch ? langMatch[1] : '';

  const colonIdx = rawToken.indexOf(':');
  const langRaw = colonIdx >= 0 ? rawToken.slice(0, colonIdx) : rawToken;
  const lang = langRaw.toLowerCase();
  const explicitName = colonIdx >= 0 ? rawToken.slice(colonIdx + 1) : '';
  const metaInfo = LANG_EXTENSION_MAP[lang] || {
    ext: 'txt',
    mime: 'text/plain;charset=utf-8',
    defaultName: 'fail_imran.txt',
  };

  const firstLineHintMatch = codeText
    .slice(0, 180)
    .match(/^(?:\/\/|#|<!--|\/\*|--)\s*(?:file|fail|filename|nama_fail)\s*:\s*([a-zA-Z0-9._\-]+)/i);
  const resolvedFilename = sanitizeDownloadFilename(
    explicitName || firstLineHintMatch?.[1] || metaInfo.defaultName,
    metaInfo.defaultName
  );
  const lineCount = codeText ? codeText.split('\n').length : 0;
  const isHtmlPreviewable = lang === 'html' || lang === 'htm';
  const isSvgPreviewable = lang === 'svg' || (/^\s*<svg[\s>]/i.test(codeText) && /<\/svg>\s*$/i.test(codeText));
  const canPreview = isHtmlPreviewable || isSvgPreviewable;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([codeText], { type: metaInfo.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resolvedFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!className) {
    return (
      <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.85em] font-mono text-slate-800 dark:text-slate-200">
        {children}
      </code>
    );
  }

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-950/80 border-b border-slate-800 text-xs text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-3.5 h-3.5 accent-text shrink-0" />
          <span className="font-mono font-medium truncate text-slate-100">{resolvedFilename}</span>
          <span className="text-[11px] text-slate-500 shrink-0">
            {lang || 'kod'} · {lineCount} baris
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="px-2 py-1 rounded-lg border border-slate-700 text-[11px] font-medium text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>{showPreview ? 'Kod' : 'Pratonton'}</span>
            </button>
          )}
          {isHtmlPreviewable && onOpenInWebStudio && (
            <button
              type="button"
              onClick={() => onOpenInWebStudio(resolvedFilename, codeText)}
              className="px-2 py-1 rounded-lg border border-slate-700 text-[11px] font-medium text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="px-2 py-1 rounded-lg accent-bg text-[11px] font-medium text-white hover:opacity-90 inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Muat Turun</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-1 rounded-lg border border-slate-700 text-[11px] font-medium text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>
      </div>
      {showPreview && canPreview ? (
        <iframe
          title={resolvedFilename}
          srcDoc={
            isSvgPreviewable
              ? `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0f172a;">${codeText}</body></html>`
              : codeText
          }
          sandbox="allow-scripts"
          className="w-full h-72 bg-white border-0"
        />
      ) : (
        <pre className="p-3.5 overflow-x-auto text-xs leading-relaxed font-mono">
          <code>{codeText}</code>
        </pre>
      )}
    </div>
  );
}

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({
  content,
  isStreaming,
  onGameChoice,
  onGameRestart,
  onSelectChoice,
  onSaveInteractiveNote,
  onOpenInWebStudio,
  onOpenLiveAssistant,
}) => {
  const { cleanMarkdown, quizData, selectData, deviceActionData, gameData, uiData, choicesData } =
    useMemo(() => {
      let text = content || '';
      let parsedQuiz: QuizData | null = null;
      let parsedSelect: InteractiveSelectData | null = null;
      let parsedDeviceAction: DeviceActionData | null = null;
      let parsedGame: GameStateData | null = null;
      let parsedUi: InChatUIData | null = null;
      let parsedChoices: InteractiveChoicesData | null = null;

      const selectRegex = /```imran-select\s*([\s\S]*?)```/;
      const selectMatch = text.match(selectRegex);
      if (selectMatch) {
        try {
          parsedSelect = JSON.parse(selectMatch[1].trim()) as InteractiveSelectData;
          text = text.replace(selectRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      const deviceRegex = /```imran-device-action\s*([\s\S]*?)```/;
      const deviceMatch = text.match(deviceRegex);
      if (deviceMatch) {
        try {
          parsedDeviceAction = JSON.parse(deviceMatch[1].trim()) as DeviceActionData;
          text = text.replace(deviceRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      const quizRegex = /```imran-quiz\s*([\s\S]*?)```/;
      const quizMatch = text.match(quizRegex);
      if (quizMatch) {
        try {
          parsedQuiz = JSON.parse(quizMatch[1].trim()) as QuizData;
          text = text.replace(quizRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      const gameRegex = /```imran-game\s*([\s\S]*?)```/;
      const gameMatch = text.match(gameRegex);
      if (gameMatch) {
        try {
          parsedGame = JSON.parse(gameMatch[1].trim()) as GameStateData;
          text = text.replace(gameRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      const uiRegex = /```imran-ui\s*([\s\S]*?)```/;
      const uiMatch = text.match(uiRegex);
      if (uiMatch) {
        try {
          parsedUi = JSON.parse(uiMatch[1].trim()) as InChatUIData;
          text = text.replace(uiRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      const choicesRegex = /```imran-choices\s*([\s\S]*?)```/;
      const choicesMatch = text.match(choicesRegex);
      if (choicesMatch) {
        try {
          parsedChoices = JSON.parse(choicesMatch[1].trim()) as InteractiveChoicesData;
          text = text.replace(choicesRegex, '').trim();
        } catch {
          // Ignore incomplete streaming JSON
        }
      }

      return {
        cleanMarkdown: text,
        quizData: parsedQuiz,
        selectData: parsedSelect,
        deviceActionData: parsedDeviceAction,
        gameData: parsedGame,
        uiData: parsedUi,
        choicesData: parsedChoices,
      };
    }, [content]);

  return (
    <div className="space-y-3 leading-relaxed text-slate-800 dark:text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="text-lg font-semibold mt-4 mb-2 text-slate-900 dark:text-white">{children}</h1>,
          h2: ({ children }) => <h2 className="text-base font-semibold mt-4 mb-2 text-slate-900 dark:text-white">{children}</h2>,
          h3: ({ children }) => <h3 className="text-sm font-semibold mt-3 mb-1.5 text-slate-900 dark:text-white">{children}</h3>,
          p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 mb-2.5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="accent-text underline underline-offset-2 hover:opacity-80"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 text-sm">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-semibold bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-slate-200/70 dark:border-slate-800/70">{children}</td>
          ),
          code: ({ className, children }) => (
            <CodeBlock className={className} onOpenInWebStudio={onOpenInWebStudio}>
              {children}
            </CodeBlock>
          ),
        }}
      >
        {cleanMarkdown}
      </ReactMarkdown>

      {selectData && (
        <InteractiveSelectCard
          data={selectData}
          isStreaming={isStreaming}
          onSelectChoice={onSelectChoice}
        />
      )}
      {deviceActionData && (
        <DeviceActionCard
          actionData={deviceActionData}
          onOpenLiveAssistant={onOpenLiveAssistant}
        />
      )}
      {quizData && <InteractiveQuizCard quiz={quizData} />}
      {gameData && (
        <InteractiveGameCard game={gameData} onChoice={onGameChoice} onRestart={onGameRestart} />
      )}
      {uiData && (
        <InChatInteractiveUICard
          ui={uiData}
          isStreaming={isStreaming}
          onSelectChoice={onSelectChoice}
          onSaveNote={onSaveInteractiveNote}
          onOpenInWebStudio={onOpenInWebStudio}
        />
      )}
      {choicesData && (
        <InteractiveChoicesCard
          data={choicesData}
          isStreaming={isStreaming}
          onSelectChoice={onSelectChoice}
        />
      )}
    </div>
  );
};
