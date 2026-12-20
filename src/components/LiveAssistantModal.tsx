import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  MonitorOff,
  PhoneOff,
  Maximize2,
  Send,
  BookmarkPlus,
  Radio,
  Volume2,
  Loader2,
  Flashlight,
  Keyboard,
  Smartphone,
  ExternalLink,
  Camera,
} from 'lucide-react';
import { AttachmentPayload, DeviceActionData, NoteCategory, PreferredLanguage, VoiceName } from '../types';
import {
  executeDeviceAction,
  isFlashlightOn,
  normalizeDeviceActionPayload,
  QUICK_DEVICE_CONTROLS,
  setDeviceFlashlight,
} from '../lib/deviceActions';

interface LiveAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultVoice: VoiceName;
  defaultLanguage: PreferredLanguage;
  onSaveTranscriptToNote: (title: string, content: string, category: NoteCategory) => void;
  onSendToMainChat?: (text: string) => void;
  onCaptureScreenToChat?: (attachment: AttachmentPayload, promptText: string) => void;
  onNotify: (msg: string) => void;
}

interface TranscriptEntry {
  id: string;
  speaker: 'Anda' | 'IMRAN AI';
  text: string;
}

const VOICES: VoiceName[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const STYLES = [
  { id: 'mesra', label: 'Mesra & Semula Jadi' },
  { id: 'profesional', label: 'Profesional' },
  { id: 'ringkas', label: 'Ringkas & Pantas' },
  { id: 'tutor', label: 'Tutor Sabar' },
];

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return arrayBufferToBase64(int16.buffer);
}

export const LiveAssistantModal: React.FC<LiveAssistantModalProps> = ({
  isOpen,
  onClose,
  defaultVoice,
  defaultLanguage,
  onSaveTranscriptToNote,
  onSendToMainChat,
  onCaptureScreenToChat,
  onNotify,
}) => {
  const [voice, setVoice] = useState<VoiceName>(defaultVoice);
  const [language, setLanguage] = useState<PreferredLanguage>(defaultLanguage);
  const [style, setStyle] = useState<string>('mesra');

  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [minimized, setMinimized] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [torchActive, setTorchActive] = useState<boolean>(() => isFlashlightOn());
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [videoMode, setVideoMode] = useState<'none' | 'camera' | 'screen'>('none');
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [quickText, setQuickText] = useState('');
  const [voiceActionBanner, setVoiceActionBanner] = useState<{
    action: DeviceActionData;
    message: string;
    ok: boolean;
  } | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const micMutedRef = useRef<boolean>(false);
  const videoModeRef = useRef<'none' | 'camera' | 'screen'>('none');
  const sessionAttemptRef = useRef<number>(0);

  const videoStreamRef = useRef<MediaStream | null>(null);
  const videoElemRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    micMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  useEffect(() => {
    videoModeRef.current = videoMode;
  }, [videoMode]);

  const stopVideoStream = () => {
    if (videoIntervalRef.current) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    videoStreamRef.current?.getTracks().forEach((t) => t.stop());
    videoStreamRef.current = null;
    if (videoElemRef.current) {
      videoElemRef.current.srcObject = null;
    }
    setVideoMode('none');
  };

  const clearAudioPlayback = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    });
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
    setIsAiSpeaking(false);
  };

  const stopSession = () => {
    sessionAttemptRef.current += 1;
    stopVideoStream();
    clearAudioPlayback();

    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;

    inputAudioCtxRef.current?.close().catch(() => {});
    inputAudioCtxRef.current = null;

    outputAudioCtxRef.current?.close().catch(() => {});
    outputAudioCtxRef.current = null;

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setStatus('idle');
    setIsAiSpeaking(false);
  };

  useEffect(() => {
    if (!isOpen && status !== 'idle') {
      stopSession();
    }
    return () => {
      // Clean up on unmount
    };
  }, [isOpen]);

  const playPcm24kChunk = (base64: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;
    setIsAiSpeaking(true);

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        setIsAiSpeaking(false);
      }
    };
  };

  const appendTranscript = (speaker: 'Anda' | 'IMRAN AI', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim() },
        ];
      }
      return [...prev, { id: `tr_${Date.now()}_${Math.random()}`, speaker, text: clean }];
    });
  };

  const startSession = async () => {
    if (status !== 'idle' || wsRef.current) return;
    const attemptId = ++sessionAttemptRef.current;
    setStatus('connecting');
    setTranscripts([]);
    setVoiceActionBanner(null);

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (attemptId !== sessionAttemptRef.current) {
        micStream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStreamRef.current = micStream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/live?voice=${encodeURIComponent(
        voice
      )}&language=${encodeURIComponent(language)}&style=${encodeURIComponent(style)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('live');
        const source = inputCtx.createMediaStreamSource(micStream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        source.connect(processor);
        processor.connect(inputCtx.destination);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (micMutedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const channelData = ev.inputBuffer.getChannelData(0);
          const base64 = float32ToPcm16Base64(channelData);
          ws.send(JSON.stringify({ type: 'audio', data: base64 }));
        };
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            callId?: string;
            payload?: Record<string, unknown>;
          };
          if (msg.type === 'audio' && msg.data) {
            playPcm24kChunk(msg.data);
          } else if (msg.type === 'interrupted') {
            clearAudioPlayback();
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendTranscript('Anda', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            appendTranscript('IMRAN AI', msg.text);
          } else if (msg.type === 'device_action' && msg.payload) {
            const actionData = normalizeDeviceActionPayload(msg.payload);
            let res: { ok: boolean; message: string; torchActive?: boolean };
            if (actionData.action === 'share_screen') {
              if (videoModeRef.current !== 'screen') {
                await toggleVideoFeed('screen');
              }
              res = {
                ok: true,
                message: 'Butang dan pemilih Kongsi Skrin telah dibuka pada paparan pembantu.',
              };
            } else {
              res = await executeDeviceAction(actionData);
              if (typeof res.torchActive === 'boolean') {
                setTorchActive(res.torchActive);
              }
            }
            setVoiceActionBanner({
              action: actionData,
              message: res.message,
              ok: res.ok,
            });
            onNotify(res.message);
            if (msg.callId && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'tool_result',
                  callId: msg.callId,
                  ok: res.ok,
                  message: res.message,
                })
              );
            }
          } else if (msg.type === 'error' && msg.message) {
            onNotify(msg.message);
            stopSession();
          } else if (msg.type === 'closed') {
            stopSession();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        onNotify('Sambungan Live Assistant terganggu. Pastikan mikrofon & API tersedia.');
        stopSession();
      };

      ws.onclose = () => {
        stopSession();
      };
    } catch (err) {
      onNotify(
        err instanceof Error
          ? `Tidak dapat memulakan sesi suara: ${err.message}`
          : 'Kebenaran mikrofon diperlukan untuk IMRAN AI Live Assistant.'
      );
      stopSession();
    }
  };

  const toggleVideoFeed = async (target: 'camera' | 'screen') => {
    if (videoMode === target) {
      stopVideoStream();
      return;
    }

    if (!navigator.mediaDevices) {
      onNotify('Pelayar ini tidak menyokong akses kamera atau perkongsian skrin.');
      return;
    }

    if (target === 'screen' && typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      onNotify(
        'Pelayar mudah alih ini tidak menyokong perkongsian skrin web secara langsung. Cuba pelayar desktop Chrome/Edge atau aplikasi Android natif.'
      );
      return;
    }

    stopVideoStream();
    try {
      let stream: MediaStream;
      if (target === 'camera') {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
      } else {
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 5, max: 15 } },
            audio: false,
          });
        } catch (constraintErr) {
          if (
            constraintErr instanceof DOMException &&
            (constraintErr.name === 'OverconstrainedError' || constraintErr.name === 'TypeError')
          ) {
            stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          } else {
            throw constraintErr;
          }
        }
      }

      videoStreamRef.current = stream;
      setVideoMode(target);

      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => stopVideoStream();
      }

      window.setTimeout(() => {
        if (videoElemRef.current) {
          videoElemRef.current.srcObject = stream;
          videoElemRef.current.play().catch(() => {});
        }
      }, 60);

      videoIntervalRef.current = window.setInterval(() => {
        const videoEl = videoElemRef.current;
        const canvas = canvasRef.current;
        const ws = wsRef.current;
        if (!videoEl || !canvas || !ws || ws.readyState !== WebSocket.OPEN) return;
        if (videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return;

        canvas.width = Math.min(640, videoEl.videoWidth);
        canvas.height = Math.round((canvas.width / videoEl.videoWidth) * videoEl.videoHeight);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        const base64 = dataUrl.split(',')[1];
        if (base64) {
          ws.send(JSON.stringify({ type: 'video', data: base64 }));
        }
      }, 1000);
    } catch (err) {
      if (target === 'camera') {
        onNotify('Kebenaran kamera tidak diberikan atau kamera tidak ditemui.');
      } else {
        const name = err instanceof Error ? err.name : '';
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (name === 'NotAllowedError' || msg.includes('permission') || msg.includes('policy')) {
          onNotify(
            'Kebenaran perkongsian skrin ditolak atau disekat. Sila pilih skrin/tab apabila diminta atau muat semula halaman.'
          );
        } else if (name === 'NotSupportedError') {
          onNotify('Peranti atau pelayar ini tidak menyokong perkongsian skrin (getDisplayMedia).');
        } else {
          onNotify('Perkongsian skrin dibatalkan.');
        }
      }
      stopVideoStream();
    }
  };

  const handleCaptureAndSendToChat = () => {
    const videoEl = videoElemRef.current;
    const canvas = canvasRef.current;
    if (!videoEl || !canvas || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      onNotify('Paparan video/skrin belum bersedia untuk ditangkap.');
      return;
    }
    canvas.width = Math.min(1280, videoEl.videoWidth);
    canvas.height = Math.round((canvas.width / videoEl.videoWidth) * videoEl.videoHeight);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1];
    if (!base64 || !onCaptureScreenToChat) return;

    const attachment: AttachmentPayload = {
      id: `scr_${Date.now()}`,
      name: videoMode === 'screen' ? 'skrin-dikongsi.jpg' : 'kamera-live.jpg',
      mimeType: 'image/jpeg',
      data: base64,
      kind: 'image',
      previewUrl: dataUrl,
      sizeBytes: Math.round((base64.length * 3) / 4),
    };
    const prompt =
      videoMode === 'screen'
        ? 'Tolong analisis dan terangkan apa yang terdapat pada skrin yang saya kongsikan ini.'
        : 'Tolong analisis gambar dari kamera saya ini.';
    onCaptureScreenToChat(attachment, prompt);
    stopVideoStream();
    onClose();
  };

  const handleToggleFlashlight = async () => {
    const next = !torchActive;
    const res = await setDeviceFlashlight(next);
    setTorchActive(res.active);
    onNotify(res.message);
  };

  const sendQuickLiveText = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = quickText.trim();
    if (!txt) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: txt }));
      appendTranscript('Anda', txt);
      setQuickText('');
      return;
    }
    if (onSendToMainChat) {
      onSendToMainChat(txt);
      setQuickText('');
      onClose();
    }
  };

  if (!isOpen) return null;

  // Floating Compact IMRAN AI Live Dock Mode (tetap muncul di bawah walaupun tetingkap utama ditutup)
  if (minimized) {
    const micGlowing = status === 'live' && !isMicMuted;
    return (
      <div className="fixed bottom-16 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md rounded-3xl border-2 border-cyan-400/70 bg-[#0A1018]/95 backdrop-blur-md text-white shadow-[0_0_28px_rgba(34,211,238,0.28)] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <div
              className={`relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                micGlowing
                  ? 'bg-emerald-400 text-slate-950 ring-2 ring-cyan-300 shadow-[0_0_16px_rgba(52,211,153,0.7)]'
                  : 'bg-slate-800 text-emerald-300 ring-1 ring-slate-600'
              }`}
            >
              {isAiSpeaking ? <Volume2 className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
              {status === 'live' && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-cyan-300 animate-pulse" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold tracking-tight text-white truncate">
                IMRAN AI Live
              </div>
              <div
                className={`text-[11px] truncate ${
                  isAiSpeaking
                    ? 'text-emerald-300'
                    : micGlowing
                      ? 'text-cyan-300'
                      : 'text-slate-400'
                }`}
              >
                {status === 'connecting'
                  ? 'Menyambung sesi Live...'
                  : status === 'live'
                    ? isAiSpeaking
                      ? 'IMRAN AI sedang bercakap...'
                      : isMicMuted
                        ? 'Mic ditutup · Tekan untuk buka'
                        : 'Mic ON · Sila bercakap atau taip...'
                    : 'Tekan Mic untuk terus borak Live'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleFlashlight}
              title={torchActive ? 'Matikan lampu suluh' : 'Hidupkan lampu suluh'}
              aria-label="Lampu suluh"
              className={`p-1.5 rounded-xl cursor-pointer ${
                torchActive
                  ? 'bg-amber-400/20 text-amber-300'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMinimized(false)}
              title="Buka semula tetingkap penuh"
              aria-label="Besarkan Live Assistant"
              className="px-2 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Buka</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopSession();
                setMinimized(false);
                onClose();
              }}
              aria-label="Tamatkan Live Assistant"
              className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/15 cursor-pointer"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bar Voice MIC + Input ringkas + Hantar sentiasa boleh ditekan & menyala */}
        <form onSubmit={sendQuickLiveText} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (status === 'idle') {
                setIsMicMuted(false);
                void startSession();
              } else {
                setIsMicMuted((m) => !m);
              }
            }}
            className={`min-h-[40px] px-3.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
              micGlowing
                ? 'bg-cyan-400 text-slate-950 ring-2 ring-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.65)]'
                : status === 'connecting'
                  ? 'bg-cyan-500/40 text-cyan-100'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {status === 'connecting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isMicMuted && status === 'live' ? (
              <MicOff className="w-3.5 h-3.5" />
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
            <span>
              {status === 'connecting'
                ? 'Live...'
                : micGlowing
                  ? 'Mic ON'
                  : 'Buka Mic'}
            </span>
          </button>

          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Bercakap atau taip..."
            className="flex-1 min-w-0 h-10 px-3 rounded-2xl border border-slate-700 bg-slate-900/90 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
          />

          <button
            type="submit"
            onClick={(e) => {
              if (!quickText.trim()) {
                e.preventDefault();
                if (status === 'idle') {
                  setIsMicMuted(false);
                  void startSession();
                } else {
                  onNotify('Mic sedang aktif — sila bercakap atau taip mesej untuk Hantar.');
                }
              }
            }}
            className={`min-h-[40px] px-3.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
              quickText.trim() || micGlowing
                ? 'bg-emerald-400 text-slate-950 ring-2 ring-emerald-200 shadow-[0_0_16px_rgba(52,211,153,0.6)] hover:bg-emerald-300'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Hantar</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F141B] text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg accent-soft-bg accent-text flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">IMRAN AI Live Assistant</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Suara masa nyata · Kamera &amp; skrin · Kawalan peranti pantas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMinimized(false);
                onClose();
              }}
              title="Buka aplikasi IMRAN AI penuh"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Buka Aplikasi Penuh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMinimized(true);
                if (status === 'idle') {
                  setIsMicMuted(false);
                  void startSession();
                }
              }}
              title="Tutup tetingkap & kekal Live di bar bawah"
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-[0_0_12px_rgba(34,211,238,0.45)]"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopSession();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Voice & Language Pre-Session / Live Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Suara Pembantu
              </label>
              <select
                value={voice}
                disabled={status !== 'idle'}
                onChange={(e) => setVoice(e.target.value as VoiceName)}
                className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A24] text-xs outline-none disabled:opacity-60"
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Bahasa
              </label>
              <select
                value={language}
                disabled={status !== 'idle'}
                onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
                className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A24] text-xs outline-none disabled:opacity-60"
              >
                <option value="ms">Bahasa Melayu</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Gaya Pertuturan
              </label>
              <select
                value={style}
                disabled={status !== 'idle'}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A24] text-xs outline-none disabled:opacity-60"
              >
                {STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Interactive Stage: Acoustic Orb + Optional Camera/Screen Preview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] p-6 flex flex-col items-center justify-center text-center space-y-4 min-h-[220px]">
              <div className="relative flex items-center justify-center">
                {status === 'live' && !isMicMuted && (
                  <span
                    className={`absolute w-28 h-28 rounded-full border-2 accent-border transition-transform duration-300 ${
                      isAiSpeaking ? 'scale-110 opacity-80' : 'scale-100 opacity-35'
                    }`}
                  />
                )}
                <div
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                    status === 'live'
                      ? isAiSpeaking
                        ? 'accent-bg text-white scale-105'
                        : 'accent-soft-bg accent-text'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {status === 'connecting' ? (
                    <Loader2 className="w-8 h-8 animate-spin" />
                  ) : isAiSpeaking ? (
                    <Volume2 className="w-8 h-8" />
                  ) : isMicMuted ? (
                    <MicOff className="w-8 h-8" />
                  ) : (
                    <Mic className="w-8 h-8" />
                  )}
                </div>
              </div>

              <div className="space-y-2 w-full">
                {/* Animated Voice Waveform */}
                <div className="flex items-center justify-center gap-1.5 h-8" aria-hidden="true">
                  {[14, 24, 18, 28, 20, 26, 16].map((barH, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full transition-all duration-300 ${
                        status === 'live' && !isMicMuted
                          ? isAiSpeaking
                            ? 'accent-bg animate-pulse'
                            : 'bg-emerald-500/75 animate-pulse'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      style={{
                        height:
                          status === 'live' && !isMicMuted
                            ? `${isAiSpeaking ? barH : Math.max(10, Math.round(barH * 0.65))}px`
                            : '8px',
                        animationDelay: `${idx * 90}ms`,
                      }}
                    />
                  ))}
                </div>

                <div className="text-sm font-semibold">
                  {status === 'idle' && 'Sedia untuk Sesi Suara Langsung'}
                  {status === 'connecting' && 'Menyambungkan ke IMRAN AI Live...'}
                  {status === 'live' &&
                    (isAiSpeaking
                      ? 'IMRAN AI sedang bercakap...'
                      : isMicMuted
                        ? 'Mikrofon disenyapkan'
                        : 'IMRAN AI sedang mendengar anda...')}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {status === 'live'
                    ? 'Anda boleh mencelah pada bila-bila masa dengan bercakap.'
                    : 'Tekan "Mula Sesi Langsung" untuk berbual dua hala.'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] overflow-hidden min-h-[220px] flex flex-col items-center justify-center relative">
              {videoMode !== 'none' ? (
                <>
                  <video
                    ref={videoElemRef}
                    muted
                    playsInline
                    className="w-full h-[220px] object-cover bg-black"
                  />
                  <span className="px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] absolute top-2.5 left-2.5">
                    {videoMode === 'camera' ? 'Kamera Langsung (1 FPS)' : 'Kongsi Skrin (1 FPS)'}
                  </span>
                  {onCaptureScreenToChat && (
                    <button
                      type="button"
                      onClick={handleCaptureAndSendToChat}
                      className="px-3 py-1.5 rounded-lg accent-bg text-white text-[11px] font-semibold inline-flex items-center gap-1.5 absolute bottom-2.5 right-2.5 shadow-lg cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Tanya AI Tentang Paparan Ini</span>
                    </button>
                  )}
                </>
              ) : (
                <div className="p-6 text-center space-y-2">
                  <MonitorUp className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                    Tekan <strong>Kongsi Skrin</strong> atau <strong>Kamera</strong> di bawah supaya IMRAN AI boleh melihat skrin anda secara langsung atau menganalisisnya dalam chat.
                  </p>
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>
          </div>

          {/* Primary Controls: Live Voice, Mic, Camera, Screen Share, Keyboard, Flashlight */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={startSession}
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white accent-bg inline-flex items-center gap-2 cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>Mula Sesi Suara</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsMicMuted((m) => !m)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                    isMicMuted
                      ? 'border-rose-500/60 bg-rose-500/10 text-rose-500'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{isMicMuted ? 'Nyahsenyap' : 'Mikrofon'}</span>
                </button>

                <button
                  type="button"
                  onClick={stopSession}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Tamatkan Sesi</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => toggleVideoFeed('screen')}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                videoMode === 'screen'
                  ? 'accent-border accent-soft-bg accent-text'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {videoMode === 'screen' ? (
                <MonitorOff className="w-4 h-4" />
              ) : (
                <MonitorUp className="w-4 h-4" />
              )}
              <span>{videoMode === 'screen' ? 'Henti Skrin' : 'Kongsi Skrin'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleVideoFeed('camera')}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                videoMode === 'camera'
                  ? 'accent-border accent-soft-bg accent-text'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {videoMode === 'camera' ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              <span>{videoMode === 'camera' ? 'Tutup Kamera' : 'Kamera'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowKeyboard((v) => !v);
                window.setTimeout(() => quickInputRef.current?.focus(), 60);
              }}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                showKeyboard
                  ? 'accent-border accent-soft-bg accent-text'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Keyboard className="w-4 h-4" />
              <span>Papan Kekunci</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFlashlight}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                torchActive
                  ? 'accent-border accent-soft-bg accent-text'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Flashlight className="w-4 h-4" />
              <span>{torchActive ? 'Matikan Lampu Suluh' : 'Lampu Suluh'}</span>
            </button>
          </div>

          {/* Voice-triggered Action Status Card */}
          {voiceActionBanner && (
            <div className="rounded-xl border accent-border accent-soft-bg p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold accent-text truncate">
                  Arahan Suara: {voiceActionBanner.action.label}
                </div>
                <div className="text-[11px] text-slate-700 dark:text-slate-200">
                  {voiceActionBanner.message}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    if (voiceActionBanner.action.action === 'share_screen') {
                      await toggleVideoFeed('screen');
                      return;
                    }
                    const res = await executeDeviceAction(voiceActionBanner.action);
                    if (typeof res.torchActive === 'boolean') {
                      setTorchActive(res.torchActive);
                    }
                    setVoiceActionBanner({
                      action: voiceActionBanner.action,
                      message: res.message,
                      ok: res.ok,
                    });
                    onNotify(res.message);
                  }}
                  className="px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-semibold cursor-pointer"
                >
                  Jalankan
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceActionBanner(null)}
                  className="px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {/* Quick Device & App Controls */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Smartphone className="w-3.5 h-3.5 accent-text" />
                <span>Kawalan Suara &amp; Aplikasi Android</span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Sebut terus semasa Live (cth: &ldquo;Buka Bluetooth&rdquo;, &ldquo;Hidupkan lampu suluh&rdquo;, &ldquo;Buka WhatsApp&rdquo;)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_DEVICE_CONTROLS.map((ctrl) => (
                <button
                  key={ctrl.id}
                  type="button"
                  onClick={async () => {
                    const actionPayload =
                      ctrl.id === 'torch_on' && torchActive
                        ? { action: 'flashlight_off' as const, label: 'Matikan Lampu Suluh', appName: 'Lampu Suluh' }
                        : ctrl.action;
                    const res = await executeDeviceAction(actionPayload);
                    if (typeof res.torchActive === 'boolean') {
                      setTorchActive(res.torchActive);
                    }
                    onNotify(res.message);
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                >
                  {ctrl.id === 'torch_on' && torchActive ? 'Matikan Lampu Suluh' : ctrl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Transcript & Quick Text Input */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F14] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">Transkrip Langsung</span>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const text = transcripts.map((t) => `${t.speaker}: ${t.text}`).join('\n\n');
                    onSaveTranscriptToNote(
                      `Transkrip Live ${new Date().toLocaleDateString('ms-MY')}`,
                      text,
                      'nota'
                    );
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Simpan ke Nota</span>
                </button>
              )}
            </div>

            <div className="max-h-40 overflow-y-auto space-y-2 text-xs">
              {transcripts.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400 py-3 text-center">
                  Transkrip pertuturan anda dan IMRAN AI akan muncul di sini.
                </p>
              ) : (
                transcripts.map((entry) => (
                  <div key={entry.id} className="leading-relaxed">
                    <strong className={entry.speaker === 'IMRAN AI' ? 'accent-text' : ''}>
                      {entry.speaker}:{' '}
                    </strong>
                    <span className="text-slate-700 dark:text-slate-300">{entry.text}</span>
                  </div>
                ))
              )}
            </div>

            {(status === 'live' || showKeyboard) && (
              <form
                onSubmit={sendQuickLiveText}
                className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800"
              >
                <input
                  ref={quickInputRef}
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder={
                    status === 'live'
                      ? 'Taip mesej terus ke sesi live...'
                      : 'Taip arahan terus ke ruang chat IMRAN AI...'
                  }
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111720] text-xs outline-none"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-lg text-white accent-bg inline-flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
