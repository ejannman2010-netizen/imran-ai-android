import React, { useState } from 'react';
import {
  Menu,
  Puzzle,
  Zap,
  FolderKanban,
  Bell,
  Plus,
  Trash2,
  Check,
  Send,
  Play,
  X,
  Brain,
  BellRing,
  CheckCheck,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  AppNotificationRecord,
  Conversation,
  NotificationPrefs,
  PluginRecord,
  ProjectColor,
  ProjectRecord,
  SkillRecord,
} from '../types';
import { getNotificationPermissionState, requestPushPermission } from '../lib/extensions';

export type HubTab = 'plugins' | 'skills' | 'projects' | 'notifications';

interface ExtensionsHubPanelProps {
  onOpenSidebar: () => void;
  activeTab: HubTab;
  onChangeTab: (tab: HubTab) => void;
  plugins: PluginRecord[];
  onTogglePlugin: (id: string) => void;
  onAddPlugin: (plugin: Omit<PluginRecord, 'id' | 'createdAtMs'>) => void;
  onDeletePlugin: (id: string) => void;
  skills: SkillRecord[];
  onToggleSkill: (id: string) => void;
  onAddSkill: (skill: Omit<SkillRecord, 'id' | 'createdAtMs'>) => void;
  onDeleteSkill: (id: string) => void;
  onUseSkillInChat: (skill: SkillRecord) => void;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  conversations: Conversation[];
  onSelectActiveProject: (projectId: string | null, openChat?: boolean) => void;
  onAddProject: (project: Omit<ProjectRecord, 'id' | 'createdAtMs' | 'updatedAtMs'>) => void;
  onDeleteProject: (id: string) => void;
  notifications: AppNotificationRecord[];
  notificationPrefs: NotificationPrefs;
  onUpdateNotificationPrefs: (updates: Partial<NotificationPrefs>) => void;
  onSendPushText: (title: string, body: string, delaySeconds: number) => Promise<void>;
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
  onDeleteNotification: (id: string) => void;
  onNotify: (msg: string) => void;
}

const PROJECT_COLORS: Array<{ id: ProjectColor; label: string; dot: string; badge: string }> = [
  { id: 'emerald', label: 'Hijau', dot: 'bg-emerald-500', badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { id: 'sky', label: 'Biru', dot: 'bg-sky-500', badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  { id: 'amber', label: 'Jingga', dot: 'bg-amber-500', badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  { id: 'rose', label: 'Merah Jambu', dot: 'bg-rose-500', badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
  { id: 'violet', label: 'Ungu', dot: 'bg-violet-500', badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
];

export const ExtensionsHubPanel: React.FC<ExtensionsHubPanelProps> = ({
  onOpenSidebar,
  activeTab,
  onChangeTab,
  plugins,
  onTogglePlugin,
  onAddPlugin,
  onDeletePlugin,
  skills,
  onToggleSkill,
  onAddSkill,
  onDeleteSkill,
  onUseSkillInChat,
  projects,
  activeProjectId,
  conversations,
  onSelectActiveProject,
  onAddProject,
  onDeleteProject,
  notifications,
  notificationPrefs,
  onUpdateNotificationPrefs,
  onSendPushText,
  onMarkAllRead,
  onClearNotifications,
  onDeleteNotification,
  onNotify,
}) => {
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermissionState()
  );

  // Add plugin form state
  const [showAddPlugin, setShowAddPlugin] = useState(false);
  const [plugName, setPlugName] = useState('');
  const [plugDesc, setPlugDesc] = useState('');
  const [plugInstr, setPlugInstr] = useState('');

  // Add skill form state
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [skillName, setSkillName] = useState('');
  const [skillCat, setSkillCat] = useState('Produktiviti');
  const [skillDesc, setSkillDesc] = useState('');
  const [skillInstr, setSkillInstr] = useState('');
  const [skillPrompt, setSkillPrompt] = useState('');

  // Add project form state
  const [showAddProject, setShowAddProject] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projGoal, setProjGoal] = useState('');
  const [projInstr, setProjInstr] = useState('');
  const [projColor, setProjColor] = useState<ProjectColor>('emerald');

  // Push notification composer state
  const [pushTitle, setPushTitle] = useState('Peringatan IMRAN AI');
  const [pushBody, setPushBody] = useState('');
  const [pushDelay, setPushDelay] = useState(0);
  const [sendingPush, setSendingPush] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activePluginCount = plugins.filter((p) => p.enabled).length;
  const activeSkillCount = skills.filter((s) => s.enabled).length;

  const handleRequestPush = async () => {
    const result = await requestPushPermission();
    setPermState(result);
    if (result === 'granted') {
      onUpdateNotificationPrefs({ pushEnabled: true });
      onNotify('Push Notifikasi peranti berjaya diaktifkan.');
    } else if (result === 'denied') {
      onNotify('Izin notifikasi disekat oleh pelayar. Anda masih terima notifikasi dalam aplikasi.');
    } else {
      onNotify('Pelayar ini tidak menyokong Push Notifikasi OS — mod dalam aplikasi digunakan.');
    }
  };

  const handleSubmitPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plugName.trim() || !plugInstr.trim()) {
      onNotify('Sila isi nama dan arahan plugin.');
      return;
    }
    onAddPlugin({
      name: plugName.trim(),
      description: plugDesc.trim() || 'Plugin tersuai untuk ruang kerja IMRAN AI.',
      instruction: plugInstr.trim(),
      enabled: true,
      builtIn: false,
    });
    setPlugName('');
    setPlugDesc('');
    setPlugInstr('');
    setShowAddPlugin(false);
  };

  const handleSubmitSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim() || !skillInstr.trim()) {
      onNotify('Sila isi nama dan arahan skill.');
      return;
    }
    onAddSkill({
      name: skillName.trim(),
      category: skillCat.trim() || 'Umum',
      description: skillDesc.trim() || 'Skill tersuai IMRAN AI.',
      instruction: skillInstr.trim(),
      starterPrompt:
        skillPrompt.trim() || `Gunakan skill ${skillName.trim()} untuk bantu saya sekarang.`,
      enabled: true,
      builtIn: false,
    });
    setSkillName('');
    setSkillDesc('');
    setSkillInstr('');
    setSkillPrompt('');
    setShowAddSkill(false);
  };

  const handleSubmitProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) {
      onNotify('Sila masukkan nama projek.');
      return;
    }
    onAddProject({
      name: projName.trim(),
      description: projDesc.trim() || 'Ruang kerja projek khusus.',
      goal: projGoal.trim(),
      instruction: projInstr.trim(),
      color: projColor,
    });
    setProjName('');
    setProjDesc('');
    setProjGoal('');
    setProjInstr('');
    setProjColor('emerald');
    setShowAddProject(false);
  };

  const handleSubmitPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushBody.trim()) {
      onNotify('Sila tulis mesej teks notifikasi terlebih dahulu.');
      return;
    }
    setSendingPush(true);
    try {
      await onSendPushText(pushTitle.trim() || 'IMRAN AI', pushBody.trim(), pushDelay);
      setPushBody('');
    } finally {
      setSendingPush(false);
    }
  };

  const formatTime = (ms: number) => {
    try {
      return new Date(ms).toLocaleString('ms-MY', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return '';
    }
  };

  const tabs: Array<{ id: HubTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }> = [
    { id: 'plugins', label: 'Plugins', icon: Puzzle, badge: activePluginCount },
    { id: 'skills', label: 'Skills', icon: Zap, badge: activeSkillCount },
    { id: 'projects', label: 'Projek', icon: FolderKanban, badge: projects.length },
    { id: 'notifications', label: 'Notifikasi', icon: Bell, badge: unreadCount },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-[#0B0F14]">
      <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0F141B]/85 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Buka menu sisi"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm lg:text-base font-semibold text-slate-900 dark:text-white truncate">
              Hab Plugins, Skills, Projek &amp; Notifikasi
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
              Sesuaikan kuasa IMRAN AI, urus projek berasingan, dan hantar Push Notifikasi teks terus.
            </p>
          </div>
        </div>
      </header>

      <div className="px-4 lg:px-6 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0F141B] shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'accent-bg text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-[#161D27] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                      active
                        ? 'bg-white/25 text-white'
                        : t.id === 'notifications'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* PLUGINS TAB */}
          {activeTab === 'plugins' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Plugins IMRAN AI ({activePluginCount} aktif)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Plugin yang dihidupkan akan terus memandu cara IMRAN AI menjawab dalam chat utama.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddPlugin((v) => !v)}
                  className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showAddPlugin ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showAddPlugin ? 'Tutup Borang' : 'Tambah Plugin'}</span>
                </button>
              </div>

              {showAddPlugin && (
                <form
                  onSubmit={handleSubmitPlugin}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Plugin Tersuai Baharu
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={plugName}
                      onChange={(e) => setPlugName(e.target.value)}
                      placeholder="Nama plugin (cth: Pakar Kewangan)"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={plugDesc}
                      onChange={(e) => setPlugDesc(e.target.value)}
                      placeholder="Penerangan ringkas"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={plugInstr}
                    onChange={(e) => setPlugInstr(e.target.value)}
                    placeholder="Arahan untuk AI bila plugin ini aktif..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Simpan Plugin</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plugins.map((plug) => (
                  <div
                    key={plug.id}
                    className={`rounded-2xl border p-4 transition-colors space-y-3 bg-white dark:bg-[#111720] ${
                      plug.enabled
                        ? 'border-emerald-500/50 dark:border-emerald-500/40'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            plug.enabled
                              ? 'accent-soft-bg accent-text'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          }`}
                        >
                          <Puzzle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {plug.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {plug.description}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={plug.enabled}
                        onClick={() => onTogglePlugin(plug.id)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                          plug.enabled ? 'accent-bg' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            plug.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
                      <span
                        className={`font-medium ${
                          plug.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {plug.enabled ? 'Aktif dalam Chat' : 'Tidak Aktif'}
                      </span>
                      {!plug.builtIn && (
                        <button
                          type="button"
                          onClick={() => onDeletePlugin(plug.id)}
                          className="text-rose-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Padam</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* SKILLS TAB */}
          {activeTab === 'skills' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Skills &amp; Kepakaran ({activeSkillCount} aktif)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hidupkan kepakaran pilihan atau tekan &ldquo;Guna Sekarang&rdquo; untuk terus mula dalam chat.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSkill((v) => !v)}
                  className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showAddSkill ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showAddSkill ? 'Tutup Borang' : 'Cipta Skill'}</span>
                </button>
              </div>

              {showAddSkill && (
                <form
                  onSubmit={handleSubmitSkill}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={skillName}
                      onChange={(e) => setSkillName(e.target.value)}
                      placeholder="Nama skill (cth: Pakar Resepi)"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={skillCat}
                      onChange={(e) => setSkillCat(e.target.value)}
                      placeholder="Kategori (cth: Gaya Hidup)"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={skillDesc}
                    onChange={(e) => setSkillDesc(e.target.value)}
                    placeholder="Penerangan ringkas skill"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                  <textarea
                    rows={2}
                    value={skillInstr}
                    onChange={(e) => setSkillInstr(e.target.value)}
                    placeholder="Arahan sistem untuk skill ini..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                  />
                  <input
                    type="text"
                    value={skillPrompt}
                    onChange={(e) => setSkillPrompt(e.target.value)}
                    placeholder="Prompt permulaan bila tekan Guna Sekarang (pilihan)"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Simpan Skill</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {skills.map((skill) => (
                  <div
                    key={skill.id}
                    className={`rounded-2xl border p-4 bg-white dark:bg-[#111720] space-y-3 ${
                      skill.enabled
                        ? 'border-emerald-500/50 dark:border-emerald-500/40'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {skill.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                            {skill.category}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {skill.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={skill.enabled}
                        onClick={() => onToggleSkill(skill.id)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                          skill.enabled ? 'accent-bg' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            skill.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => onUseSkillInChat(skill)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>Guna Sekarang</span>
                      </button>
                      {!skill.builtIn && (
                        <button
                          type="button"
                          onClick={() => onDeleteSkill(skill.id)}
                          className="text-[11px] text-rose-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Padam</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Ruang Kerja Projek ({projects.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Kumpulkan matlamat &amp; arahan khusus mengikut projek supaya chat sentiasa fokus.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddProject((v) => !v)}
                  className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showAddProject ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showAddProject ? 'Tutup Borang' : 'Projek Baharu'}</span>
                </button>
              </div>

              {showAddProject && (
                <form
                  onSubmit={handleSubmitProject}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={projName}
                      onChange={(e) => setProjName(e.target.value)}
                      placeholder="Nama projek (cth: Kedai Online Baju)"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={projGoal}
                      onChange={(e) => setProjGoal(e.target.value)}
                      placeholder="Matlamat projek (pilihan)"
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={projDesc}
                    onChange={(e) => setProjDesc(e.target.value)}
                    placeholder="Penerangan ringkas"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                  <textarea
                    rows={2}
                    value={projInstr}
                    onChange={(e) => setProjInstr(e.target.value)}
                    placeholder="Arahan khusus untuk IMRAN AI dalam projek ini..."
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500">Warna:</span>
                      {PROJECT_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setProjColor(c.id)}
                          title={c.label}
                          className={`w-6 h-6 rounded-full ${c.dot} cursor-pointer transition-transform ${
                            projColor === c.id ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Cipta Projek</span>
                    </button>
                  </div>
                </form>
              )}

              {projects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#111720]/60 p-8 text-center space-y-2">
                  <FolderKanban className="w-8 h-8 mx-auto text-slate-400" />
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Belum ada projek lagi
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Cipta projek seperti Bisnes, Belajar, atau Aplikasi supaya IMRAN AI sentiasa ingat matlamat dan arahan khusus anda.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {projects.map((proj) => {
                    const colorDef = PROJECT_COLORS.find((c) => c.id === proj.color) || PROJECT_COLORS[0];
                    const isActive = activeProjectId === proj.id;
                    const linkedCount = conversations.filter((c) => c.projectId === proj.id).length;

                    return (
                      <div
                        key={proj.id}
                        className={`rounded-2xl border p-4 bg-white dark:bg-[#111720] space-y-3 ${
                          isActive
                            ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-3 h-3 rounded-full shrink-0 ${colorDef.dot}`} />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {proj.name}
                            </h3>
                          </div>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {proj.description}
                        </p>
                        {proj.goal && (
                          <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#161D27] text-slate-700 dark:text-slate-300">
                            <span className="font-semibold">Matlamat:</span> {proj.goal}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectActiveProject(proj.id, true)}
                              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Buka Chat Projek</span>
                            </button>
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => onSelectActiveProject(null, false)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                Nyahaktif
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>{linkedCount} chat</span>
                            <button
                              type="button"
                              onClick={() => onDeleteProject(proj.id)}
                              className="text-rose-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* NOTIFICATIONS & PUSH TEXT TAB */}
          {activeTab === 'notifications' && (
            <div className="space-y-4">
              {/* Push permission & auto triggers */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl accent-soft-bg accent-text flex items-center justify-center shrink-0">
                      <BellRing className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                        Push Notifikasi Teks Peranti
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Status izin:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {permState === 'granted'
                            ? 'Dibenarkan (Push OS aktif)'
                            : permState === 'denied'
                            ? 'Disekat di pelayar (Notifikasi dalam app kekal aktif)'
                            : permState === 'unsupported'
                            ? 'Notifikasi dalam app aktif'
                            : 'Belum diaktifkan'}
                        </span>
                      </p>
                    </div>
                  </div>
                  {permState !== 'granted' && permState !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={handleRequestPush}
                      className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bell className="w-4 h-4" />
                      <span>Aktifkan Push Notifikasi</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {[
                    {
                      key: 'notifyOnMemorySaved' as const,
                      label: 'Bila Memori Disimpan',
                      value: notificationPrefs.notifyOnMemorySaved,
                    },
                    {
                      key: 'notifyOnProjectEvent' as const,
                      label: 'Bila Projek Dikemas Kini',
                      value: notificationPrefs.notifyOnProjectEvent,
                    },
                    {
                      key: 'notifyOnAiReply' as const,
                      label: 'Bila Jawapan AI Siap',
                      value: notificationPrefs.notifyOnAiReply,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onUpdateNotificationPrefs({ [opt.key]: !opt.value })
                      }
                      className={`px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        opt.value
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span className="text-[10px] font-bold">{opt.value ? 'ON' : 'OFF'}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Send Push Notification Text Composer */}
              <form
                onSubmit={handleSubmitPush}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] p-4 space-y-3"
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 accent-text" />
                  <span>Hantar Push Notifikasi Teks</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={pushTitle}
                    onChange={(e) => setPushTitle(e.target.value)}
                    placeholder="Tajuk notifikasi"
                    className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  />
                  <select
                    value={pushDelay}
                    onChange={(e) => setPushDelay(Number(e.target.value))}
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none"
                  >
                    <option value={0}>Hantar Sekarang</option>
                    <option value={5}>Lewat 5 saat</option>
                    <option value={15}>Lewat 15 saat</option>
                    <option value={30}>Lewat 30 saat</option>
                    <option value={60}>Lewat 1 minit</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={pushBody}
                  onChange={(e) => setPushBody(e.target.value)}
                  placeholder="Tulis mesej teks Push Notifikasi anda (cth: Jangan lupa minum air & semak kerja hari ini!)"
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D131B] text-xs outline-none resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Notifikasi masuk ke Pusat Notifikasi &amp; Push OS (jika dibenarkan).
                  </span>
                  <button
                    type="submit"
                    disabled={sendingPush}
                    className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-white accent-bg inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <BellRing className="w-4 h-4" />
                    <span>{pushDelay > 0 ? `Jadual (${pushDelay}s)` : 'Hantar Push'}</span>
                  </button>
                </div>
              </form>

              {/* Notification Center Log */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111720] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Sejarah Notifikasi ({notifications.length})
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Tanda Dibaca</span>
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearNotifications}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tiada notifikasi buat masa ini.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {notifications.map((item) => (
                      <li
                        key={item.id}
                        className={`px-4 py-3 flex items-start justify-between gap-3 ${
                          !item.read ? 'bg-emerald-500/5' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              item.kind === 'memory'
                                ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                                : item.kind === 'project'
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                                : 'accent-soft-bg accent-text'
                            }`}
                          >
                            {item.kind === 'memory' ? (
                              <Brain className="w-4 h-4" />
                            ) : item.kind === 'project' ? (
                              <FolderKanban className="w-4 h-4" />
                            ) : (
                              <Bell className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </span>
                              {!item.read && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                              {item.body}
                            </p>
                            <div className="text-[10px] text-slate-400 mt-1">
                              {formatTime(item.createdAtMs)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteNotification(item.id)}
                          aria-label="Padam notifikasi"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
