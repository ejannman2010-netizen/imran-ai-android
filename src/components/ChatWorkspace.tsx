import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Send,
  Paperclip,
  Mic,
  MicOff,
  Globe,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Share2,
  RotateCcw,
  Trash2,
  Volume2,
  Loader2,
  X,
  Check,
  FileText,
  Image as ImageIcon,
  Music,
  BookOpen,
  Gamepad2,
  Sparkles,
  Compass,
  Sun,
  Moon,
  Zap,
  Upload,
  Radio,
  LayoutGrid,
  Plug,
  ChevronDown,
  Download,
  MonitorUp,
  Pencil,
  Brain,
  Bell,
  FolderKanban,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AttachmentPayload,
  ChatMessage,
  ChatMode,
  ChatTone,
  ConnectorId,
  ConnectorInfo,
  DensityPref,
  FontSizePref,
  MessageFeedback,
  NoteCategory,
  PreferredModel,
  ThemeMode,
  VoiceName,
} from '../types';
import { MarkdownMessage } from './MarkdownMessage';
import { blobToBase64, fileToAttachment } from '../lib/audio';
import { PWAInstallButton } from './PWAInstallButton';

interface ChatWorkspaceProps {
  onOpenSidebar: () => void;
  conversationTitle: string;
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingText: string;
  streamingStatus: string | null;
  streamingImageUrl?: string | null;
  streamingImagePrompt?: string | null;
  mode: ChatMode;
  onChangeMode: (mode: ChatMode) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  connectors: ConnectorInfo[];
  activeConnector: ConnectorId;
  preferredModel: PreferredModel;
  onSelectConnector: (connectorId: ConnectorId, modelId: string) => void;
  onOpenConnectorHub: () => void;
  fontSize: FontSizePref;
  density: DensityPref;
  onSendMessage: (text: string, attachments: AttachmentPayload[], overrideMode?: ChatMode) => void;
  onEditUserMessage?: (msgId: string, newText: string) => void;
  onRegenerateMessage: (assistantMsgId: string) => void;
  onDeleteMessage: (msgId: string) => void;
  onFeedbackMessage: (msgId: string, feedback: MessageFeedback) => void;
  onShareMessage: (msg: ChatMessage) => void;
  voiceName: VoiceName;
  preferredLanguage: 'ms' | 'en';
  themeMode: ThemeMode;
  onToggleQuickTheme: () => void;
  interactiveMode: boolean;
  onToggleInteractiveMode: () => void;
  chatTone: ChatTone;
  onChangeChatTone: (tone: ChatTone) => void;
  onOpenWebBrowser?: () => void;
  onOpenLiveAssistant: () => void;
  onSaveInteractiveNote: (title: string, content: string, category: NoteCategory) => void;
  onSaveImageToStudio?: (title: string, imageUrl: string, prompt: string) => void;
  onOpenInWebStudio: (title: string, html: string) => void;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  activeProjectName?: string | null;
  onClearActiveProject?: () => void;
  onOpenMemory?: () => void;
  onDeleteSavedMemory?: (memoryId: string) => void;
  memoryEnabled?: boolean;
  onToggleMemoryEnabled?: () => void;
  pushEnabled?: boolean;
  onTogglePushEnabled?: () => void;
  onNotify: (msg: string) => void;
}

const HERO_BACKDROP_SRC = '/src/assets/images/imran_hero_backdrop_1797556042815.jpg';
const EMBLEM_SRC = '/src/assets/images/imran_ai_emblem_1797556041758.jpg';

const MODE_LABELS: Record<ChatMode, string> = {
  chat: 'Chat Utama',
  research: 'Penyelidikan',
  learning: 'Tutor & Kuiz',
  game: 'Permainan Chat',
  tools: 'Alat Pintar',
};

const TONE_OPTIONS: Array<{ id: ChatTone; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'santai', label: 'Santai 😊' },
  { id: 'gembira', label: 'Gembira 😄' },
  { id: 'gelak', label: 'Gelak 😂' },
  { id: 'serius', label: 'Serius 🎯' },
  { id: 'sedih', label: 'Sedih 😢' },
];

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  onOpenSidebar,
  conversationTitle,
  messages,
  isStreaming,
  streamingText,
  streamingStatus,
  streamingImageUrl,
  streamingImagePrompt,
  mode,
  onChangeMode,
  webSearch,
  onToggleWebSearch,
  connectors,
  activeConnector,
  preferredModel,
  onSelectConnector,
  onOpenConnectorHub,
  fontSize,
  density,
  onSendMessage,
  onEditUserMessage,
  onRegenerateMessage,
  onDeleteMessage,
  onFeedbackMessage,
  onShareMessage,
  voiceName,
  preferredLanguage,
  themeMode,
  onToggleQuickTheme,
  interactiveMode,
  onToggleInteractiveMode,
  chatTone,
  onChangeChatTone,
  onOpenWebBrowser,
  onOpenLiveAssistant,
  onSaveInteractiveNote,
  onSaveImageToStudio,
  onOpenInWebStudio,
  unreadNotifications = 0,
  onOpenNotifications,
  activeProjectName,
  onClearActiveProject,
  onOpenMemory,
  onDeleteSavedMemory,
  memoryEnabled = true,
  onToggleMemoryEnabled,
  pushEnabled = false,
  onTogglePushEnabled,
  onNotify,
}) => {
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pressingMsgId, setPressingMsgId] = useState<string | null>(null);
  const [promptMenuMsg, setPromptMenuMsg] = useState<ChatMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const longPressTimerRef = useRef<number | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartPosRef.current = null;
    setPressingMsgId(null);
  };

  const startLongPress = (msg: ChatMessage, clientX: number, clientY: number) => {
    if (editingMsgId === msg.id) return;
    cancelLongPress();
    pressStartPosRef.current = { x: clientX, y: clientY };
    setPressingMsgId(msg.id);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      pressStartPosRef.current = null;
      setPressingMsgId(null);
      try {
        navigator.vibrate?.(35);
      } catch {
        // ignore vibrate errors
      }
      setPromptMenuMsg(msg);
    }, 2000);
  };

  const checkLongPressMove = (clientX: number, clientY: number) => {
    if (!pressStartPosRef.current) return;
    const dx = Math.abs(clientX - pressStartPosRef.current.x);
    const dy = Math.abs(clientY - pressStartPosRef.current.y);
    if (dx > 12 || dy > 12) {
      cancelLongPress();
    }
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);
  const [connectorMenuOpen, setConnectorMenuOpen] = useState(false);
  const [toggleMenuOpen, setToggleMenuOpen] = useState(false);
  const [autoSpeakReplies, setAutoSpeakReplies] = useState<boolean>(() => {
    try {
      return localStorage.getItem('imran_auto_speak') === 'true';
    } catch {
      return false;
    }
  });
  const wasStreamingRef = useRef(false);
  const lastAutoSpokenMsgIdRef = useRef<string | null>(
    messages.length > 0 ? messages[messages.length - 1].id : null
  );

  const activeConnObj = connectors.find((c) => c.id === activeConnector);
  const activeConnLabel = activeConnObj
    ? activeConnObj.id === 'auto'
      ? 'Auto Pintar'
      : activeConnObj.id === 'gemini'
        ? preferredModel === 'gemini-4-hydrogen'
          ? 'Gemini · Mendalam'
          : 'Gemini · Pantas'
        : activeConnObj.name.split(' ')[0]
    : 'Auto Pintar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  const processFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const remaining = Math.max(0, 5 - attachments.length);
    if (remaining === 0) {
      onNotify('Maksimum 5 lampiran bagi setiap mesej.');
      return;
    }
    const selected = files.slice(0, remaining);
    try {
      const processed = await Promise.all(selected.map((f) => fileToAttachment(f)));
      setAttachments((prev) => [...prev, ...processed]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat naik fail.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    await processFiles(files);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    await processFiles(files);
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    if (!inputText.trim() && attachments.length === 0) return;
    onSendMessage(inputText, attachments);
    setInputText('');
    setAttachments([]);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 300) return;

        setIsTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || 'audio/webm',
              language: preferredLanguage,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || 'Gagal mentranskripsi suara.');
          if (data.text) {
            setInputText((prev) => (prev ? `${prev} ${data.text}` : data.text));
          }
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Transkripsi suara gagal.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      onNotify('Kebenaran mikrofon diperlukan untuk merakam suara.');
    }
  };

  const handleQuickShareScreen = async () => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      onNotify(
        'Pelayar mudah alih ini tidak menyokong tangkapan skrin terus. Anda boleh guna butang Lampiran atau mod Live Assistant.'
      );
      return;
    }
    if (attachments.length >= 5) {
      onNotify('Maksimum 5 lampiran bagi setiap mesej.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      await new Promise((resolve) => setTimeout(resolve, 250));

      const width = Math.min(1280, video.videoWidth || 1280);
      const height = Math.round((width / (video.videoWidth || 1280)) * (video.videoHeight || 720));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, width, height);

      track?.stop();
      stream.getTracks().forEach((t) => t.stop());

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const base64 = dataUrl.split(',')[1];
      if (!base64) {
        throw new Error('Gagal merakam paparan skrin.');
      }

      setAttachments((prev) => [
        ...prev,
        {
          id: `scr_${Date.now()}`,
          name: `skrin-dikongsi-${new Date().toLocaleTimeString('ms-MY').replace(/[:\s]/g, '-')}.jpg`,
          mimeType: 'image/jpeg',
          data: base64,
          kind: 'image',
          previewUrl: dataUrl,
          sizeBytes: Math.round((base64.length * 3) / 4),
        },
      ]);
      onNotify('Paparan skrin dilampirkan. Taip soalan anda atau tekan Hantar.');
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (name === 'NotAllowedError' || msg.includes('permission') || msg.includes('policy')) {
        onNotify(
          'Kebenaran perkongsian skrin ditolak atau disekat. Benarkan perkongsian skrin apabila diminta oleh pelayar.'
        );
      } else {
        onNotify('Perkongsian skrin dibatalkan.');
      }
    }
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (playingMsgId === msg.id) {
      audioPlayerRef.current?.pause();
      setPlayingMsgId(null);
      return;
    }

    setPlayingMsgId(msg.id);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: msg.content,
          voice: voiceName,
          language: preferredLanguage,
          tone: chatTone,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menjana suara.');

      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      audioPlayerRef.current = audio;
      audio.onended = () => setPlayingMsgId(null);
      audio.onerror = () => setPlayingMsgId(null);
      await audio.play();
    } catch (err) {
      setPlayingMsgId(null);
      onNotify(err instanceof Error ? err.message : 'Gagal memainkan suara AI.');
    }
  };

  useEffect(() => {
    const finishedStreaming = wasStreamingRef.current && !isStreaming;
    wasStreamingRef.current = isStreaming;
    if (!finishedStreaming || !autoSpeakReplies) return;
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== 'assistant' || !lastMsg.content.trim()) return;
    if (lastMsg.id === lastAutoSpokenMsgIdRef.current) return;
    lastAutoSpokenMsgIdRef.current = lastMsg.id;
    void handleSpeakMessage(lastMsg);
  }, [isStreaming, messages, autoSpeakReplies]);

  const handleToggleAutoSpeak = () => {
    setAutoSpeakReplies((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('imran_auto_speak', String(next));
      } catch {
        // ignore storage errors
      }
      if (!next && playingMsgId) {
        audioPlayerRef.current?.pause();
        setPlayingMsgId(null);
      }
      onNotify(next ? 'Suara Balasan Automatik: ON' : 'Suara Balasan Automatik: OFF');
      return next;
    });
  };

  const quickToggleItems: Array<{
    id: string;
    label: string;
    desc: string;
    checked: boolean;
    onToggle: () => void;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'web',
      label: 'Carian Web Langsung',
      desc: 'Cari maklumat masa nyata',
      checked: webSearch,
      onToggle: onToggleWebSearch,
      icon: Globe,
    },
    ...(onToggleMemoryEnabled
      ? [
          {
            id: 'memory',
            label: 'Memori Jangka Panjang',
            desc: 'Simpan & ingat info penting',
            checked: memoryEnabled,
            onToggle: onToggleMemoryEnabled,
            icon: Brain,
          },
        ]
      : []),
    {
      id: 'auto_tts',
      label: 'Suara Balasan Automatik',
      desc: 'Baca jawapan AI secara automatik',
      checked: autoSpeakReplies,
      onToggle: handleToggleAutoSpeak,
      icon: Volume2,
    },
    {
      id: 'interactive',
      label: 'UI Interaktif Dalam Chat',
      desc: 'Kad pilihan & butang interaktif',
      checked: interactiveMode,
      onToggle: onToggleInteractiveMode,
      icon: LayoutGrid,
    },
    ...(onTogglePushEnabled
      ? [
          {
            id: 'push',
            label: 'Push Notifikasi Teks',
            desc: 'Hantar notifikasi mesej penting',
            checked: pushEnabled,
            onToggle: onTogglePushEnabled,
            icon: Bell,
          },
        ]
      : []),
    {
      id: 'theme',
      label: 'Mod Gelap',
      desc: themeMode === 'light' ? 'Tukar ke paparan gelap' : 'Paparan gelap sedang aktif',
      checked: themeMode !== 'light',
      onToggle: onToggleQuickTheme,
      icon: themeMode === 'light' ? Sun : Moon,
    },
  ];
  const activeToggleCount = quickToggleItems.filter((item) => item.checked).length;

  const handleCopy = async (msg: ChatMessage) => {
    await navigator.clipboard.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const starterCards = [
    {
      title: 'UI Interaktif & Butang Pilihan',
      desc: 'Bina senarai semak tugasan, perbandingan pilihan, atau komponen web pratonton terus dalam chat.',
      prompt:
        'Buatkan senarai semak interaktif persiapan pelancaran aplikasi mudah alih beserta pilihan langkah seterusnya.',
      mode: 'chat' as ChatMode,
      icon: LayoutGrid,
    },
    {
      title: 'Carian Web & Penyelidikan',
      desc: 'Cari berita dan maklumat web terkini dengan pautan sumber yang sah dalam beberapa saat.',
      prompt: 'Cari berita teknologi kecerdasan buatan dan perkembangan telefon pintar terkini hari ini.',
      mode: 'research' as ChatMode,
      icon: Compass,
    },
    {
      title: 'Kuiz Pembelajaran Dalam Chat',
      desc: 'Latih kefahaman dengan soalan objektif dan pemarkahan automatik terus dalam ruang chat.',
      prompt: 'Beri saya kuiz interaktif 3 soalan tahap asas tentang asas kecerdasan buatan.',
      mode: 'learning' as ChatMode,
      icon: BookOpen,
    },
    {
      title: 'Permainan Misteri Detektif',
      desc: 'Main permainan penyiasatan bercabang dengan pilihan jawapan dan sistem tahap.',
      prompt:
        'Mulakan permainan misteri detektif interaktif di sebuah perpustakaan lama dengan 3 pilihan tindakan.',
      mode: 'game' as ChatMode,
      icon: Gamepad2,
    },
  ];

  const textSizeClass =
    fontSize === 'small'
      ? 'text-sm'
      : fontSize === 'large'
        ? 'text-[17px]'
        : 'text-[15px]';

  const listSpacingClass = density === 'compact' ? 'space-y-4' : 'space-y-6';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className="relative flex-1 flex flex-col min-w-0 h-full bg-slate-50 dark:bg-[#0B0F14]"
    >
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-sm w-full rounded-2xl border-2 border-dashed accent-border bg-white dark:bg-[#111720] p-8 text-center space-y-2">
            <Upload className="w-8 h-8 mx-auto accent-text" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Lepaskan fail untuk dimuat naik
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Menyokong gambar, PDF, audio, dan fail teks/kod
            </p>
          </div>
        </div>
      )}

      {/* Top Bar Contract: 3 Clean Zones */}
      <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0F141B]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Buka menu sisi"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-sm lg:text-base font-semibold text-slate-900 dark:text-white truncate">
            {conversationTitle}
          </h1>
          {activeProjectName && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 max-w-[160px]">
              <FolderKanban className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeProjectName}</span>
              {onClearActiveProject && (
                <button
                  type="button"
                  onClick={onClearActiveProject}
                  aria-label="Tutup projek aktif"
                  className="hover:text-rose-500 cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          )}
        </div>

        <div className="hidden xl:flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#161D27]">
          {(['chat', 'research', 'learning', 'game'] as ChatMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === m
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" onNotify={onNotify} />

          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              title="Pusat Notifikasi & Push Teks"
              aria-label="Buka Notifikasi"
              className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenLiveAssistant}
            title="Buka IMRAN AI Live Assistant (Suara, Kamera & Skrin)"
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-white accent-bg transition-opacity hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Live</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setToggleMenuOpen(false);
                setConnectorMenuOpen((v) => !v);
              }}
              title="Pilih Penyambung AI & Model Percuma"
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 shrink-0 accent-text" />
              <span className="hidden md:inline">{activeConnLabel}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {connectorMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setConnectorMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 top-full mt-1.5 z-40 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] shadow-xl p-2 space-y-1.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Penyambung &amp; Model AI Aktif
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {connectors
                      .filter((c) => c.configured)
                      .map((c) => (
                        <div key={c.id} className="space-y-0.5">
                          <div className="px-2 pt-1 text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                            {c.name}
                          </div>
                          {c.models.map((m) => {
                            const selected =
                              activeConnector === c.id && preferredModel === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  onSelectConnector(c.id, m.id);
                                  setConnectorMenuOpen(false);
                                }}
                                className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                  selected
                                    ? 'accent-soft-bg accent-text font-semibold'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span className="truncate">{m.label}</span>
                                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                  </div>
                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setConnectorMenuOpen(false);
                        onOpenConnectorHub();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs font-medium accent-text hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plug className="w-3.5 h-3.5" />
                      <span>Status Penyambung Automatik</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleWebSearch}
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              webSearch
                ? 'accent-border accent-soft-bg accent-text'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{webSearch ? 'Web ON' : 'Auto Web'}</span>
          </button>

          {onOpenWebBrowser && (
            <button
              type="button"
              onClick={onOpenWebBrowser}
              title="Buka Pelayar Web Masa Nyata"
              aria-label="Pelayar Web"
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Pelayar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleQuickTheme}
            aria-label="Tukar tema"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setConnectorMenuOpen(false);
                setToggleMenuOpen((v) => !v);
              }}
              aria-expanded={toggleMenuOpen}
              aria-label="Buka Suis Pantas IMRAN AI"
              title="Suis Pantas IMRAN AI"
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                toggleMenuOpen
                  ? 'accent-border accent-soft-bg accent-text'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Suis</span>
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 leading-none">
                {activeToggleCount}
              </span>
            </button>

            {toggleMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setToggleMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="dialog"
                  aria-label="Suis Pantas IMRAN AI"
                  className="absolute right-0 top-full mt-1.5 z-40 w-72 sm:w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] shadow-xl p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between px-1.5 py-0.5 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Suis Pantas IMRAN AI
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Hidupkan atau matikan ciri dengan serta-merta
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md accent-soft-bg accent-text shrink-0">
                      {activeToggleCount}/{quickToggleItems.length} ON
                    </span>
                  </div>

                  <div className="space-y-1">
                    {quickToggleItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="switch"
                          aria-checked={item.checked}
                          onClick={item.onToggle}
                          className="w-full px-2 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                item.checked
                                  ? 'accent-soft-bg accent-text'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {item.desc}
                              </div>
                            </div>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                              item.checked ? 'accent-bg' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          >
                            <span
                              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                item.checked ? 'translate-x-5.5' : 'translate-x-1'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Message Viewport */}
      <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-6">
        {messages.length === 0 && !isStreaming ? (
          <div className="max-w-3xl mx-auto space-y-8 pt-2">
            {/* Hero Welcome Card */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-slate-900 text-white">
              {!heroError && (
                <img
                  src={HERO_BACKDROP_SRC}
                  alt="Latar belakang futuristik IMRAN AI"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroError(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-70"
                />
              )}
              <div className="relative z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-slate-950/35 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shrink-0">
                  <img
                    src={EMBLEM_SRC}
                    alt="IMRAN AI Assistant"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Selamat datang ke IMRAN AI
                  </h2>
                  <p className="text-sm text-slate-200 max-w-xl leading-relaxed">
                    Pembantu kecerdasan buatan serba lengkap dalam Bahasa Melayu. Respons pantas kurang 2 saat, carian web masa nyata, seret & lepas fail, kuiz pembelajaran, dan permainan dalam chat.
                  </p>
                </div>
              </div>
            </div>

            {/* Compact Mode Selector for narrower viewports */}
            <div className="flex xl:hidden items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#161D27] overflow-x-auto">
              {(['chat', 'research', 'learning', 'game'] as ChatMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMode(m)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    mode === m
                      ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>

            {/* Starter Prompts Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {starterCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => onSendMessage(card.prompt, [], card.mode)}
                    className="group text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111720] hover:border-slate-300 dark:hover:border-slate-700 transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg accent-soft-bg accent-text flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {card.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className={`max-w-3xl mx-auto pb-4 ${listSpacingClass}`}>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <article
                  key={msg.id}
                  className={`animate-message-reveal flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  {isUser ? (
                    editingMsgId === msg.id ? (
                      <div className="w-full max-w-[92%] sm:max-w-[82%] rounded-2xl border accent-border bg-white dark:bg-[#131A24] p-3.5 space-y-2.5 shadow-md">
                        <div className="text-[11px] font-semibold accent-text">
                          Edit Prompt &amp; Hantar Semula
                        </div>
                        <textarea
                          rows={3}
                          value={editingDraft}
                          onChange={(e) => setEditingDraft(e.target.value)}
                          autoFocus
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none resize-y"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(null);
                              setEditingDraft('');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={!editingDraft.trim() || isStreaming}
                            onClick={() => {
                              const cleaned = editingDraft.trim();
                              if (!cleaned) return;
                              setEditingMsgId(null);
                              setEditingDraft('');
                              if (onEditUserMessage) {
                                onEditUserMessage(msg.id, cleaned);
                              } else {
                                onSendMessage(cleaned, []);
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Simpan &amp; Hantar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        title="Tekan & tahan 2 saat untuk Edit, Salin, atau Kongsi prompt"
                        onTouchStart={(e) => {
                          const t = e.touches[0];
                          if (t) startLongPress(msg, t.clientX, t.clientY);
                        }}
                        onTouchMove={(e) => {
                          const t = e.touches[0];
                          if (t) checkLongPressMove(t.clientX, t.clientY);
                        }}
                        onTouchEnd={cancelLongPress}
                        onTouchCancel={cancelLongPress}
                        onMouseDown={(e) => {
                          if (e.button === 0) startLongPress(msg, e.clientX, e.clientY);
                        }}
                        onMouseMove={(e) => checkLongPressMove(e.clientX, e.clientY)}
                        onMouseUp={cancelLongPress}
                        onMouseLeave={cancelLongPress}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setPromptMenuMsg(msg);
                        }}
                        className={`relative overflow-hidden select-none max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tr-sm px-4 py-3 bg-slate-900 dark:bg-[#1A2330] text-white space-y-2 transition-transform cursor-pointer ${
                          pressingMsgId === msg.id ? 'scale-[0.985] ring-2 ring-emerald-400/70' : ''
                        }`}
                      >
                        {msg.attachmentNames.length > 0 && (
                          <div className="text-xs text-slate-300 pb-1 border-b border-white/10">
                            Lampiran: {msg.attachmentNames.join(' · ')}
                          </div>
                        )}
                        <p className={`${textSizeClass} leading-relaxed whitespace-pre-wrap`}>{msg.content}</p>
                        {pressingMsgId === msg.id && (
                          <div className="absolute bottom-0 left-0 h-1 bg-emerald-400 animate-hold-2s" />
                        )}
                      </div>
                    )
                  ) : (
                    <div className="w-full space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={EMBLEM_SRC}
                          alt="IMRAN AI"
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                        />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          IMRAN AI Assistant
                        </span>
                      </div>

                      <div className={`pl-0 sm:pl-8.5 space-y-3 ${textSizeClass}`}>
                        {msg.savedMemory && (
                          <div className="max-w-lg rounded-2xl border border-violet-500/35 bg-violet-500/10 dark:bg-violet-950/30 p-3 flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-xl bg-violet-500/20 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                                <Brain className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-violet-800 dark:text-violet-200">
                                    Memori Disimpan
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded-md bg-violet-500/20 text-[10px] font-semibold uppercase text-violet-700 dark:text-violet-300">
                                    {msg.savedMemory.category}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5 break-words">
                                  {msg.savedMemory.content}
                                </p>
                                <div className="flex items-center gap-2 mt-2">
                                  {onOpenMemory && (
                                    <button
                                      type="button"
                                      onClick={onOpenMemory}
                                      className="text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer"
                                    >
                                      Lihat Semua Memori
                                    </button>
                                  )}
                                  {onDeleteSavedMemory && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteSavedMemory(msg.savedMemory!.id)}
                                      className="text-[11px] font-medium text-rose-500 hover:underline cursor-pointer"
                                    >
                                      Padam
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {msg.imageUrl && (
                          <div className="max-w-md rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720]">
                            <img
                              src={msg.imageUrl}
                              alt={msg.imagePrompt || 'Gambar janaan IMRAN AI'}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-[420px] object-cover bg-slate-900"
                            />
                            <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                {msg.imagePrompt ? msg.imagePrompt : 'Visual Dijana Dalam Chat'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={msg.imageUrl}
                                  download={`imran-ai-${msg.id}.png`}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Muat Turun</span>
                                </a>
                                {onSaveImageToStudio && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSaveImageToStudio(
                                        msg.imagePrompt?.slice(0, 48) || 'Imej Dalam Chat',
                                        msg.imageUrl!,
                                        msg.imagePrompt || 'Imej chat IMRAN AI'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-white accent-bg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>Simpan Studio</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        <MarkdownMessage
                          content={msg.content}
                          isStreaming={isStreaming}
                          onGameChoice={(choice) => onSendMessage(choice, [], 'game')}
                          onGameRestart={() =>
                            onSendMessage(
                              'Mula semula permainan baharu yang segar dengan cabaran berbeza.',
                              [],
                              'game'
                            )
                          }
                          onSelectChoice={(choicePrompt) => onSendMessage(choicePrompt, [])}
                          onSaveInteractiveNote={onSaveInteractiveNote}
                          onOpenInWebStudio={onOpenInWebStudio}
                          onOpenLiveAssistant={onOpenLiveAssistant}
                        />

                        {/* Grounded Web Sources */}
                        {msg.sourceUrls.length > 0 && (
                          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Sumber Carian Web ({msg.sourceUrls.length})
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {msg.sourceUrls.map((url, idx) => (
                                <a
                                  key={url + idx}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] text-xs accent-text hover:underline truncate"
                                >
                                  {idx + 1}. {url.replace(/^https?:\/\/(www\.)?/, '')}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Message Action Menu */}
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              onFeedbackMessage(msg.id, msg.feedback === 'like' ? 'none' : 'like')
                            }
                            title="Suka"
                            aria-label="Suka"
                            className={`min-h-[34px] px-2 rounded-lg text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              msg.feedback === 'like'
                                ? 'accent-text accent-soft-bg'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onFeedbackMessage(msg.id, msg.feedback === 'dislike' ? 'none' : 'dislike')
                            }
                            title="Tidak suka"
                            aria-label="Tidak suka"
                            className={`min-h-[34px] px-2 rounded-lg text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              msg.feedback === 'dislike'
                                ? 'text-rose-500 bg-rose-500/10'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg)}
                            title="Dengar jawapan"
                            aria-label="Dengar jawapan"
                            className={`min-h-[34px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              playingMsgId === msg.id
                                ? 'accent-text accent-soft-bg'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{playingMsgId === msg.id ? 'Berhenti' : 'Dengar'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(msg)}
                            title="Salin"
                            aria-label="Salin jawapan"
                            className="min-h-[34px] px-2.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>Disalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onShareMessage(msg)}
                            title="Kongsi"
                            aria-label="Kongsi jawapan"
                            className="min-h-[34px] px-2.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Kongsi</span>
                          </button>

                          <button
                            type="button"
                            disabled={isStreaming}
                            onClick={() => onRegenerateMessage(msg.id)}
                            title="Cuba semula"
                            aria-label="Cuba semula"
                            className="min-h-[34px] px-2.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Cuba semula</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            title="Padam"
                            aria-label="Padam mesej"
                            className="min-h-[34px] px-2 rounded-lg text-xs text-slate-500 hover:text-rose-500 inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Follow-up Suggestions */}
                        {msg.suggestions.length > 0 && (
                          <div className="pt-2 flex flex-wrap gap-2">
                            {msg.suggestions.map((sug, idx) => (
                              <button
                                key={idx}
                                type="button"
                                disabled={isStreaming}
                                onClick={() => onSendMessage(sug, [])}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] hover:border-slate-300 dark:hover:border-slate-600 text-xs text-slate-700 dark:text-slate-300 text-left transition-colors cursor-pointer"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}

            {isStreaming && (
              <div className="animate-message-reveal space-y-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={EMBLEM_SRC}
                    alt="IMRAN AI"
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    IMRAN AI Assistant
                  </span>
                  <Loader2 className="w-3.5 h-3.5 animate-spin accent-text" />
                </div>
                <div className={`pl-0 sm:pl-8.5 space-y-3 ${textSizeClass}`}>
                  {streamingImageUrl && (
                    <div className="max-w-md rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720]">
                      <img
                        src={streamingImageUrl}
                        alt={streamingImagePrompt || 'Gambar janaan IMRAN AI'}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-[420px] object-cover bg-slate-900"
                      />
                    </div>
                  )}
                  {streamingText ? (
                    <MarkdownMessage
                      content={streamingText}
                      isStreaming={true}
                      onOpenLiveAssistant={onOpenLiveAssistant}
                    />
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {streamingStatus || 'Sedang menjana jawapan...'}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Bottom Message Composer */}
      <div className="px-4 lg:px-8 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#0F141B]/90 backdrop-blur-md shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 pr-0.5">
              Mood:
            </span>
            {TONE_OPTIONS.map((opt) => {
              const active = chatTone === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeChatTone(opt.id)}
                  className={`min-h-[28px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                    active
                      ? 'accent-bg text-white border-transparent'
                      : 'bg-slate-50 dark:bg-[#131A24] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161D27] text-xs"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="w-6 h-6 rounded object-cover"
                    />
                  ) : att.kind === 'image' ? (
                    <ImageIcon className="w-4 h-4 accent-text" />
                  ) : att.kind === 'audio' ? (
                    <Music className="w-4 h-4 accent-text" />
                  ) : (
                    <FileText className="w-4 h-4 accent-text" />
                  )}
                  <span className="max-w-[140px] truncate text-slate-700 dark:text-slate-200">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label="Buang lampiran"
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#131A24] p-2 focus-within:border-slate-400 dark:focus-within:border-slate-500 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,audio/*,application/pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.py,.kt"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Lampirkan gambar, fail atau audio (atau seret & lepas)"
              aria-label="Lampirkan fail"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleQuickShareScreen}
              title="Kongsi atau tangkap paparan skrin ke dalam chat"
              aria-label="Kongsi Skrin"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <MonitorUp className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleInteractiveMode}
              title={
                interactiveMode
                  ? 'UI Interaktif & Butang Pilihan Dalam Chat: Aktif'
                  : 'UI Interaktif & Butang Pilihan Dalam Chat: Tidak Aktif'
              }
              aria-label="Mod UI Interaktif"
              className={`min-h-[42px] px-2.5 flex items-center justify-center gap-1 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                interactiveMode
                  ? 'accent-soft-bg accent-text'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">UI</span>
            </button>

            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                isTranscribing
                  ? 'Sedang menukar suara kepada teks...'
                  : isRecording
                    ? 'Sedang mendengar suara anda... Tekan mikrofon untuk berhenti'
                    : 'Tanya IMRAN AI atau seret fail ke sini...'
              }
              className="flex-1 max-h-36 min-h-[42px] py-2.5 px-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none resize-none"
            />

            <button
              type="button"
              onClick={toggleRecording}
              disabled={isTranscribing}
              title={isRecording ? 'Hentikan rakaman suara' : 'Input suara mikrofon'}
              aria-label="Mikrofon"
              className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                isRecording
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isRecording ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>

            <button
              type="submit"
              disabled={isStreaming || (!inputText.trim() && attachments.length === 0)}
              aria-label="Hantar mesej"
              className="min-h-[42px] min-w-[42px] px-3.5 flex items-center justify-center rounded-xl text-white accent-bg disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* 2-Second Long-Press Action Menu for Sent User Prompts */}
      {promptMenuMsg && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setPromptMenuMsg(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilihan prompt mesej"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Tindakan Prompt Anda
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 whitespace-pre-wrap">
                {promptMenuMsg.content}
              </p>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  const target = promptMenuMsg;
                  setPromptMenuMsg(null);
                  setEditingMsgId(target.id);
                  setEditingDraft(target.content);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 cursor-pointer"
              >
                <Pencil className="w-4 h-4 accent-text shrink-0" />
                <span>Edit Prompt</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const target = promptMenuMsg;
                  setPromptMenuMsg(null);
                  try {
                    await navigator.clipboard.writeText(target.content);
                    onNotify('Prompt telah disalin ke papan keratan.');
                  } catch {
                    onNotify('Gagal menyalin prompt.');
                  }
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 cursor-pointer"
              >
                <Copy className="w-4 h-4 accent-text shrink-0" />
                <span>Salin Prompt</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = promptMenuMsg;
                  setPromptMenuMsg(null);
                  onShareMessage(target);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-3 cursor-pointer"
              >
                <Share2 className="w-4 h-4 accent-text shrink-0" />
                <span>Kongsi Prompt</span>
              </button>

              <button
                type="button"
                onClick={() => setPromptMenuMsg(null)}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl text-center text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
