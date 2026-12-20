import React, { useState } from 'react';
import {
  X,
  User as UserIcon,
  Palette,
  Shield,
  Smartphone,
  LogIn,
  LogOut,
  Volume2,
  Loader2,
  KeyRound,
  Trash2,
  CheckCircle2,
  Zap,
  Plug,
  ExternalLink,
  RefreshCw,
  Copy,
  Check,
  Radio,
  Flashlight,
  Download,
} from 'lucide-react';
import {
  AccentColor,
  ConnectorId,
  ConnectorInfo,
  DensityPref,
  FontSizePref,
  PreferredLanguage,
  PreferredModel,
  ThemeMode,
  UserProfile,
  VoiceName,
} from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { executeDeviceAction, QUICK_DEVICE_CONTROLS } from '../lib/deviceActions';

interface SettingsAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'account' | 'appearance' | 'connectors' | 'android';
  isSignedIn: boolean;
  userProfile: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdatePrefs: (updates: Partial<UserProfile>) => Promise<void>;
  onRequestPasswordReset: (email: string) => Promise<void>;
  onClearAllConversations: () => Promise<void>;
  connectors: ConnectorInfo[];
  onRefreshConnectors: () => Promise<void>;
  onTestConnector: (id: ConnectorId) => Promise<{ ok: boolean; latencyMs: number; message: string }>;
  localPrefs: {
    themeMode: ThemeMode;
    accentColor: AccentColor;
    fontSize: FontSizePref;
    density: DensityPref;
    preferredConnector: ConnectorId;
    preferredModel: PreferredModel;
    preferredLanguage: PreferredLanguage;
    voiceName: VoiceName;
    webSearchDefault: boolean;
  };
  onOpenLiveAssistant?: () => void;
  onNotify: (msg: string) => void;
}

type SettingsTab = 'account' | 'appearance' | 'connectors' | 'android';

const ACCENT_OPTIONS: Array<{ id: AccentColor; label: string; hex: string }> = [
  { id: 'emerald', label: 'Zamrud', hex: '#10b981' },
  { id: 'cobalt', label: 'Nilam', hex: '#3b82f6' },
  { id: 'amber', label: 'Ambar', hex: '#f59e0b' },
  { id: 'crimson', label: 'Delima', hex: '#f43f5e' },
  { id: 'indigo', label: 'Indigo', hex: '#6366f1' },
];

const VOICES: Array<{ id: VoiceName; desc: string }> = [
  { id: 'Kore', desc: 'Jelas & Seimbang' },
  { id: 'Puck', desc: 'Ceria & Pantas' },
  { id: 'Charon', desc: 'Dalam & Tenang' },
  { id: 'Fenrir', desc: 'Tegas & Profesional' },
  { id: 'Zephyr', desc: 'Lembut & Mesra' },
];

const ANDROID_TEMPLATE_SNIPPETS: Record<
  'manifest' | 'xml' | 'session' | 'device',
  { title: string; path: string; code: string }
> = {
  manifest: {
    title: 'AndroidManifest.xml',
    path: 'android-assistant-template/app/src/main/AndroidManifest.xml',
    code: `<service
    android:name=".ImranVoiceInteractionService"
    android:exported="true"
    android:permission="android.permission.BIND_VOICE_INTERACTION">
    <meta-data
        android:name="android.voice_interaction"
        android:resource="@xml/voice_interaction_service" />
    <intent-filter>
        <action android:name="android.service.voice.VoiceInteractionService" />
    </intent-filter>
</service>

<service
    android:name=".ImranVoiceInteractionSessionService"
    android:exported="true"
    android:permission="android.permission.BIND_VOICE_INTERACTION" />

<service
    android:name=".ImranRecognitionService"
    android:exported="true">
    <meta-data
        android:name="android.speech"
        android:resource="@xml/recognition_service" />
    <intent-filter>
        <action android:name="android.speech.RecognitionService" />
        <category android:name="android.intent.category.DEFAULT" />
    </intent-filter>
</service>`,
  },
  xml: {
    title: 'voice_interaction_service.xml',
    path: 'android-assistant-template/app/src/main/res/xml/voice_interaction_service.xml',
    code: `<?xml version="1.0" encoding="utf-8"?>
<voice-interaction-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:sessionService="com.imranai.assistant.ImranVoiceInteractionSessionService"
    android:recognitionService="com.imranai.assistant.ImranRecognitionService"
    android:settingsActivity="com.imranai.assistant.MainActivity"
    android:supportsAssist="true"
    android:supportsLaunchVoiceAssistFromKeyguard="true"
    android:supportsLocalInteraction="true" />`,
  },
  session: {
    title: 'ImranVoiceInteractionSession.kt',
    path: 'android-assistant-template/app/src/main/java/com/imranai/assistant/ImranVoiceInteractionSession.kt',
    code: `override fun onHandleAssist(state: AssistState) {
    val assistContent = state.assistContent
    val screenContext = assistContent?.structuredData ?: assistContent?.webUri?.toString()
    // Hantar konteks skrin + suara ke API IMRAN AI (/api/chat/stream)
    assistantOverlay.attachScreenContext(screenContext)
}`,
  },
  device: {
    title: 'DeviceController.kt',
    path: 'android-assistant-template/app/src/main/java/com/imranai/assistant/DeviceController.kt',
    code: `fun setFlashlight(context: Context, enable: Boolean) {
    val cam = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
    val id = cam.cameraIdList.firstOrNull {
        cam.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
    } ?: return
    cam.setTorchMode(id, enable)
}`,
  },
};

export const SettingsAccountModal: React.FC<SettingsAccountModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'account',
  isSignedIn,
  userProfile,
  onSignIn,
  onSignOut,
  onUpdatePrefs,
  onRequestPasswordReset,
  onClearAllConversations,
  connectors,
  onRefreshConnectors,
  onTestConnector,
  localPrefs,
  onOpenLiveAssistant,
  onNotify,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [displayNameDraft, setDisplayNameDraft] = useState(userProfile?.displayName || '');
  const [resetEmail, setResetEmail] = useState(userProfile?.email || '');
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [testingConnId, setTestingConnId] = useState<ConnectorId | null>(null);
  const [showAdvancedConnectors, setShowAdvancedConnectors] = useState(false);
  const [androidCodeTab, setAndroidCodeTab] = useState<'manifest' | 'xml' | 'session' | 'device'>('manifest');
  const [copiedAndroidCode, setCopiedAndroidCode] = useState(false);
  const [deviceActionResult, setDeviceActionResult] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; latencyMs: number; message: string }>
  >({});

  React.useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const activeTheme = userProfile?.themeMode ?? localPrefs.themeMode;
  const activeAccent = userProfile?.accentColor ?? localPrefs.accentColor;
  const activeFontSize = userProfile?.fontSize ?? localPrefs.fontSize;
  const activeDensity = userProfile?.density ?? localPrefs.density;
  const activeConnector = userProfile?.preferredConnector ?? localPrefs.preferredConnector;
  const activeModel = userProfile?.preferredModel ?? localPrefs.preferredModel;
  const activeLang = userProfile?.preferredLanguage ?? localPrefs.preferredLanguage;
  const activeVoice = userProfile?.voiceName ?? localPrefs.voiceName;
  const activeWebSearch = userProfile?.webSearchDefault ?? localPrefs.webSearchDefault;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayNameDraft.trim()) return;
    setSavingProfile(true);
    try {
      await onUpdatePrefs({ displayName: displayNameDraft.trim() });
      onNotify('Profil pengguna berjaya dikemas kini.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTestVoice = async () => {
    setIsTestingVoice(true);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text:
            activeLang === 'en'
              ? 'Hello, I am IMRAN AI Assistant. Ready to help you today.'
              : 'Salam sejahtera, saya IMRAN AI Assistant. Sedia membantu anda hari ini.',
          voice: activeVoice,
          language: activeLang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Gagal menguji suara.');
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      await audio.play();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memainkan sampel suara.');
    } finally {
      setIsTestingVoice(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] text-slate-900 dark:text-slate-100 overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2 className="text-base font-semibold">Tetapan & Akaun IMRAN AI</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tetapan"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'account'
                ? 'bg-white dark:bg-[#18202B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Akaun & Keselamatan</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('appearance')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'appearance'
                ? 'bg-white dark:bg-[#18202B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Tema, Model & Suara</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('connectors')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'connectors'
                ? 'bg-white dark:bg-[#18202B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Plug className="w-3.5 h-3.5" />
            <span>Penyambung AI</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('android')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === 'android'
                ? 'bg-white dark:bg-[#18202B] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Status Fasa &amp; PWA</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {tab === 'account' && (
            <div className="space-y-6">
              {isSignedIn && userProfile ? (
                <>
                  <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B]">
                    <div className="flex items-center gap-3 min-w-0">
                      {userProfile.photoURL ? (
                        <img
                          src={userProfile.photoURL}
                          alt={userProfile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full accent-soft-bg accent-text flex items-center justify-center shrink-0">
                          <UserIcon className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{userProfile.displayName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {userProfile.email}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onSignOut}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Keluar</span>
                    </button>
                  </div>

                  <form onSubmit={handleSaveName} className="space-y-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Nama Paparan Profil
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={displayNameDraft}
                        onChange={(e) => setDisplayNameDraft(e.target.value)}
                        placeholder={userProfile.displayName}
                        className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-sm outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="px-4 h-10 rounded-xl text-xs font-semibold text-white accent-bg cursor-pointer disabled:opacity-50"
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan'}
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-3">
                  <h3 className="text-sm font-semibold">Daftar atau Log Masuk Akaun</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Log masuk atau daftar akaun menggunakan Google. Tiada penyegerakan tambahan diperlukan — aplikasi boleh terus digunakan dalam talian dan luar talian.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Log Masuk / Daftar dengan Google</span>
                  </button>
                </div>
              )}

              {/* Security & Password Recovery */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 accent-text" />
                  <h3 className="text-sm font-semibold">Keselamatan & Pemulihan Kata Laluan</h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Pengesahan Google dilindungi oleh keselamatan dua langkah Google. Jika anda turut mengaktifkan penyedia E-mel/Kata Laluan pada konsol Firebase anda, anda boleh menghantar pautan tetapan semula kata laluan di bawah.
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="emel@contoh.com"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onRequestPasswordReset(resetEmail)}
                    className="px-3.5 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Pulih Kata Laluan</span>
                  </button>
                </div>
              </div>

              {/* Data Cleanup */}
              <div className="p-4 rounded-xl border border-rose-500/25 bg-rose-500/5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Padam Semua Sejarah Perbualan
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Tindakan ini akan memadamkan semua sejarah chat anda secara kekal.
                  </p>
                </div>

                {confirmClearAll ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearAllConversations();
                        setConfirmClearAll(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Sahkan Padam
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="px-3.5 py-2 rounded-xl border border-rose-500/40 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Padam Semua</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="space-y-6">
              {/* Theme Mode */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mod Paparan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'dark', label: 'Tema Gelap' },
                    { id: 'light', label: 'Tema Terang' },
                    { id: 'system', label: 'Ikut Sistem' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ themeMode: opt.id as ThemeMode })}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        activeTheme === opt.id
                          ? 'accent-border accent-soft-bg accent-text font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent Color */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Pilihan Warna Tema
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {ACCENT_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ accentColor: c.id })}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                        activeAccent === c.id
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size & Density (Phase 2) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Saiz Teks Perbualan
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'small', label: 'Kecil' },
                      { id: 'medium', label: 'Sederhana' },
                      { id: 'large', label: 'Besar' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ fontSize: s.id as FontSizePref })}
                        className={`h-9 rounded-lg border text-xs font-medium cursor-pointer ${
                          activeFontSize === s.id
                            ? 'accent-border accent-soft-bg accent-text'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ketumpatan Ruang Chat
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'comfortable', label: 'Selesa' },
                      { id: 'compact', label: 'Kompak' },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdatePrefs({ density: d.id as DensityPref })}
                        className={`h-9 rounded-lg border text-xs font-medium cursor-pointer ${
                          activeDensity === d.id
                            ? 'accent-border accent-soft-bg accent-text'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* AI Speed / Model Selector */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Zap className="w-3.5 h-3.5 accent-text" />
                  <span>Enjin Model & Kelajuan Respons AI</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ preferredModel: 'gemini-3.5-flash-lite' })}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeModel === 'gemini-3.5-flash-lite'
                        ? 'accent-border accent-soft-bg'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">Mod Pantas (Disyorkan)</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Respons segera ~1 saat · Sesuai untuk chat & carian web
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ preferredModel: 'gemini-4-hydrogen' })}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      activeModel === 'gemini-4-hydrogen'
                        ? 'accent-border accent-soft-bg'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">Mod Mendalam</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Penalaran lanjutan · Masa respons lebih lama
                    </div>
                  </button>
                </div>
              </div>

              {/* Language & Web Search Default */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Bahasa Utama Pembantu
                  </label>
                  <select
                    value={activeLang}
                    onChange={(e) =>
                      onUpdatePrefs({ preferredLanguage: e.target.value as PreferredLanguage })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  >
                    <option value="ms">Bahasa Melayu (Utama)</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Carian Web Lalai
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ webSearchDefault: !activeWebSearch })}
                    className={`w-full h-10 px-3 rounded-xl border text-xs font-medium text-left flex items-center justify-between cursor-pointer ${
                      activeWebSearch
                        ? 'accent-border accent-soft-bg accent-text'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span>Aktifkan Carian Web Masa Nyata</span>
                    <span>{activeWebSearch ? 'Aktif' : 'Tidak'}</span>
                  </button>
                </div>
              </div>

              {/* Voice TTS */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Suara Pembantu AI (Text-to-Speech)
                  </label>
                  <button
                    type="button"
                    onClick={handleTestVoice}
                    disabled={isTestingVoice}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {isTestingVoice ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 accent-text" />
                    )}
                    <span>Uji Suara</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {VOICES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ voiceName: v.id })}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        activeVoice === v.id
                          ? 'accent-border accent-soft-bg'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">{v.id}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{v.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'connectors' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-lg">
                  <h3 className="text-sm font-semibold">Sambungan AI Automatik (Tanpa Isi Kunci)</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    IMRAN AI menyambung secara automatik kepada penyedia AI yang sedia aktif tanpa anda perlu mengisi sebarang kunci API. Jika penyedia utama sibuk, sistem beralih ke penyambung sandaran secara automatik.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRefreshConnectors()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Muat Semula Status</span>
                </button>
              </div>

              {(() => {
                const readyConnectors = connectors.filter((c) => c.configured);
                const optionalConnectors = connectors.filter((c) => !c.configured);
                const renderConnectorCard = (c: ConnectorInfo) => {
                  const isActive = activeConnector === c.id;
                  const result = testResults[c.id];
                  return (
                    <div
                      key={c.id}
                      className={`p-4 rounded-xl border transition-colors space-y-3 ${
                        isActive
                          ? 'accent-border accent-soft-bg'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A24]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold">{c.name}</span>
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              · {c.configured ? 'Sedia Automatik' : 'Pilihan Lanjutan'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400">{c.tagline}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={testingConnId === c.id}
                            onClick={async () => {
                              setTestingConnId(c.id);
                              try {
                                const res = await onTestConnector(c.id);
                                setTestResults((prev) => ({ ...prev, [c.id]: res }));
                              } finally {
                                setTestingConnId(null);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                          >
                            {testingConnId === c.id ? 'Menguji...' : 'Uji Sambungan'}
                          </button>

                          {c.configured && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdatePrefs({
                                  preferredConnector: c.id,
                                  preferredModel: c.defaultModel,
                                });
                                onNotify(`Penyambung aktif ditukar kepada ${c.name}.`);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                isActive
                                  ? 'accent-bg text-white'
                                  : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                              }`}
                            >
                              {isActive ? 'Sedang Digunakan' : 'Guna Penyambung'}
                            </button>
                          )}
                        </div>
                      </div>

                      {!c.configured && c.envVars.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>Secrets Pelayan (Pilihan):</span>
                            {c.envVars.map((v) => (
                              <code
                                key={v}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono"
                              >
                                {v}
                              </code>
                            ))}
                          </div>
                          {c.signupUrl && (
                            <a
                              href={c.signupUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 accent-text hover:underline font-medium"
                            >
                              <span>Pautan Penyedia</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}

                      {isActive && c.models.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {c.models.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onUpdatePrefs({ preferredModel: m.id })}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                                activeModel === m.id
                                  ? 'accent-border bg-white dark:bg-[#0D131B] accent-text'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {result && (
                        <p
                          className={`text-xs ${
                            result.ok
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {result.message} ({result.latencyMs}ms)
                        </p>
                      )}
                    </div>
                  );
                };

                return (
                  <div className="space-y-3">
                    <div className="space-y-2.5">{readyConnectors.map(renderConnectorCard)}</div>
                    {optionalConnectors.length > 0 && (
                      <div className="pt-1 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setShowAdvancedConnectors((v) => !v)}
                          className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          {showAdvancedConnectors
                            ? 'Sembunyikan Penyambung Lanjutan'
                            : `Lihat ${optionalConnectors.length} Penyambung Tambahan (Pilihan Lanjutan)`}
                        </button>
                        {showAdvancedConnectors && (
                          <div className="space-y-2.5">
                            {optionalConnectors.map(renderConnectorCard)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {tab === 'android' && (
            <div className="space-y-5">
              {/* Quick Device Control Test in Browser / Android PWA */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flashlight className="w-4 h-4 accent-text" />
                    <h3 className="text-sm font-semibold">Kawalan Peranti &amp; Pembuka Aplikasi</h3>
                  </div>
                  {onOpenLiveAssistant && (
                    <button
                      type="button"
                      onClick={onOpenLiveAssistant}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Buka Pembantu Terapung</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Lampu suluh perkakasan, Bluetooth, Wi-Fi, Tetapan Android, dan aplikasi (WhatsApp, YouTube, Maps, dll.) boleh dikawal terus melalui chat atau butang di bawah:
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_DEVICE_CONTROLS.map((ctrl) => (
                    <button
                      key={ctrl.id}
                      type="button"
                      onClick={async () => {
                        const res = await executeDeviceAction(ctrl.action, onOpenLiveAssistant);
                        setDeviceActionResult(res.message);
                        onNotify(res.message);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A24] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                    >
                      {ctrl.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await executeDeviceAction({
                        action: 'open_settings',
                        label: 'Tetapan Pembantu Lalai',
                        settingKey: 'assistant',
                      });
                      setDeviceActionResult(res.message);
                      onNotify(res.message);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border accent-border accent-soft-bg text-xs font-semibold accent-text cursor-pointer"
                  >
                    Tetapan Pembantu Lalai Android
                  </button>
                </div>
                {deviceActionResult && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                    Status: {deviceActionResult}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold">Pasang Aplikasi Web Progresif (PWA)</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Pasang IMRAN AI pada Android, iOS Safari, atau desktop dengan pintasan terus ke Pembantu Suara dan sokongan luar talian.
                </p>
                <PWAInstallButton variant="settings" onNotify={onNotify} />
              </div>

              {/* Native Android VoiceInteractionService Companion */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">
                    Projek Natif Android Default Digital Assistant (Kotlin / Android 9+)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Pelayar web dan PWA tidak dibenarkan mendaftar terus dalam senarai <em>Default Digital Assistant</em> Android. Pasang APK natif IMRAN AI (v2.5.0 — sokongan <strong>Android 9 ke atas</strong>, <strong>2 togol Quick Settings berasingan</strong>: <em>IMRAN AI</em> untuk buka aplikasi utama &amp; <em>IMRAN AI Assistant</em> untuk aktifkan pembantu digital suara / VoiceInteractionService, butang Live tetingkap terapung bar kompak bawah dengan Mic &amp; Hantar menyala, memori automatik dengan kad &ldquo;Memori Disimpan&rdquo;, log masuk pantas, Plugins, Skills, Projek, Push Notifikasi teks natif Android, mod dalam talian &amp; luar talian, jana gambar terus dalam chat, tekan &amp; tahan 2 saat untuk Edit/Salin/Kongsi prompt, Pelayar Web Masa Nyata [Auto Web], mood ekspresif &amp; emoji, Kongsi Skrin &amp; Kamera langsung, serta 5 pilihan suara rasmi IMRAN AI) di bawah.
                  </p>
                  <div className="pt-2">
                    <a
                      href="/downloads/imran-ai-assistant.apk"
                      download="imran-ai-assistant.apk"
                      className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-2 hover:opacity-95"
                    >
                      <Download className="w-4 h-4" />
                      <span>Muat Turun APK Pembantu Digital (Xiaomi 11T / Android 14)</span>
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['manifest', 'xml', 'session', 'device'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAndroidCodeTab(key)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                        androidCodeTab === key
                          ? 'accent-border accent-soft-bg accent-text font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {ANDROID_TEMPLATE_SNIPPETS[key].title}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200">
                  <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="font-mono truncate">{ANDROID_TEMPLATE_SNIPPETS[androidCodeTab].path}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(ANDROID_TEMPLATE_SNIPPETS[androidCodeTab].code);
                        setCopiedAndroidCode(true);
                        setTimeout(() => setCopiedAndroidCode(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer shrink-0"
                    >
                      {copiedAndroidCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedAndroidCode ? 'Disalin' : 'Salin'}</span>
                    </button>
                  </div>
                  <pre className="p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
                    <code>{ANDROID_TEMPLATE_SNIPPETS[androidCodeTab].code}</code>
                  </pre>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <p>
                    <strong>Xiaomi 11T (MIUI) / HyperOS:</strong> <em>Settings &gt; Apps &gt; Manage apps &gt; ⋮ &gt; Default apps &gt; Assist &amp; voice input &gt; Digital assistant app &gt; IMRAN AI</em>.
                  </p>
                  <p>
                    <strong>Google Pixel (Android 10+):</strong> <em>Settings &gt; Apps &gt; Default apps &gt; Digital assistant app &gt; Default digital assistant app &gt; IMRAN AI</em>.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D131B] space-y-2.5">
                <h3 className="text-sm font-semibold">Ringkasan Keupayaan Semasa (Fasa 1–5+)</h3>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Sistem Pilihan Jawapan Interaktif (Single &amp; Multiple Choice), Kuiz Semakan Automatik &amp; Penjanaan Gambar Terus Dalam Chat.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Pembantu Suara Langsung, Kawalan Lampu Suluh, Bluetooth, Tetapan &amp; Pelancar Aplikasi Android.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Aliran Kerja Automasi, Studio Penciptaan, Buku Nota, Fail Vault, Wawasan Produktiviti &amp; PWA Luar Talian.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
