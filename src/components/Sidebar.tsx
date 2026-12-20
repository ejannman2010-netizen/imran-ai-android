import React, { useMemo, useState } from 'react';
import {
  MessageSquarePlus,
  Search,
  MessageSquare,
  Wrench,
  Brain,
  Settings,
  Trash2,
  Pencil,
  Share2,
  Check,
  X,
  LogIn,
  LogOut,
  User as UserIcon,
  Pin,
  PinOff,
  Download,
  Sparkles,
  Radio,
  Workflow,
  BarChart3,
  Globe,
  Puzzle,
  FolderKanban,
  Bell,
} from 'lucide-react';
import { ChatMode, Conversation, UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveNavView =
  | 'chat'
  | 'browser'
  | 'studio'
  | 'workflows'
  | 'tools'
  | 'memory'
  | 'insights'
  | 'extensions';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeView: ActiveNavView;
  activeHubTab?: 'plugins' | 'skills' | 'projects' | 'notifications';
  onChangeView: (view: ActiveNavView) => void;
  onOpenHubTab?: (tab: 'plugins' | 'skills' | 'projects' | 'notifications') => void;
  unreadNotifications?: number;
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onTogglePinConversation: (id: string, pinned: boolean) => void;
  onExportConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onShareConversation: (id: string) => void;
  onOpenSettings: () => void;
  onOpenLiveAssistant: () => void;
  userProfile: UserProfile | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const EMBLEM_SRC = '/src/assets/images/imran_ai_emblem_1797556041758.jpg';

const MODE_FILTERS: Array<{ id: 'all' | ChatMode; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'chat', label: 'Chat' },
  { id: 'research', label: 'Kaji' },
  { id: 'learning', label: 'Kuiz' },
  { id: 'game', label: 'Main' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeView,
  activeHubTab,
  onChangeView,
  onOpenHubTab,
  unreadNotifications = 0,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onTogglePinConversation,
  onExportConversation,
  onDeleteConversation,
  onShareConversation,
  onOpenSettings,
  onOpenLiveAssistant,
  userProfile,
  isSignedIn,
  onSignIn,
  onSignOut,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | ChatMode>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = conversations.filter((c) => {
      const matchesMode = modeFilter === 'all' || c.mode === modeFilter;
      const matchesSearch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q);
      return matchesMode && matchesSearch;
    });
    return [...list].sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return b.updatedAtMs - a.updatedAtMs;
    });
  }, [conversations, searchQuery, modeFilter]);

  const startRename = (c: Conversation) => {
    setEditingId(c.id);
    setEditTitle(c.title);
    setConfirmDeleteId(null);
  };

  const commitRename = (id: string) => {
    if (editTitle.trim()) {
      onRenameConversation(id, editTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[285px] flex flex-col bg-white dark:bg-[#0F141B] border-r border-slate-200 dark:border-slate-800/80 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-900 shrink-0 flex items-center justify-center">
              {!imgError ? (
                <img
                  src={EMBLEM_SRC}
                  alt="Logo IMRAN AI"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-emerald-400">IA</span>
              )}
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              IMRAN AI
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu sisi"
            className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Action & Module Navigation */}
        <div className="p-3 space-y-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onNewConversation();
                onChangeView('chat');
                onClose();
              }}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-white accent-bg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4 shrink-0" />
              <span>Chat Baharu</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenLiveAssistant();
                onClose();
              }}
              title="Buka IMRAN AI Live Assistant"
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161D27] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Radio className="w-4 h-4 accent-text shrink-0" />
              <span>Live</span>
            </button>
          </div>

          <nav className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#161D27]">
            <button
              type="button"
              onClick={() => {
                onChangeView('chat');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'chat'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('studio');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'studio'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Studio</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('workflows');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'workflows'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Workflow className="w-3.5 h-3.5 shrink-0" />
              <span>Aliran</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('tools');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'tools'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>Alat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('memory');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'memory'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Brain className="w-3.5 h-3.5 shrink-0" />
              <span>Fail</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('insights');
                onClose();
              }}
              className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'insights'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Wawasan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenHubTab) {
                  onOpenHubTab('plugins');
                } else {
                  onChangeView('extensions');
                }
                onClose();
              }}
              className={`min-h-[34px] px-1.5 py-1.5 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'extensions' && (activeHubTab === 'plugins' || activeHubTab === 'skills')
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Puzzle className="w-3.5 h-3.5 shrink-0" />
              <span>Plugins</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenHubTab) {
                  onOpenHubTab('projects');
                } else {
                  onChangeView('extensions');
                }
                onClose();
              }}
              className={`min-h-[34px] px-1.5 py-1.5 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'extensions' && activeHubTab === 'projects'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 shrink-0" />
              <span>Projek</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenHubTab) {
                  onOpenHubTab('notifications');
                } else {
                  onChangeView('extensions');
                }
                onClose();
              }}
              className={`relative min-h-[34px] px-1.5 py-1.5 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'extensions' && activeHubTab === 'notifications'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>Notif</span>
              {unreadNotifications > 0 && (
                <span className="ml-0.5 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold leading-tight">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeView('browser');
                onClose();
              }}
              className={`col-span-3 min-h-[34px] px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeView === 'browser'
                  ? 'bg-white dark:bg-[#0F141B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>Pelayar Web Masa Nyata</span>
            </button>
          </nav>
        </div>

        {/* Conversation History Search, Filter & List */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3 pt-3 pb-2 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sejarah chat..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-[#161D27] border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {MODE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setModeFilter(f.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    modeFilter === f.id
                      ? 'accent-soft-bg accent-text'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
            {filteredConversations.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {searchQuery || modeFilter !== 'all'
                    ? 'Tiada perbualan sepadan.'
                    : 'Belum ada sejarah perbualan.'}
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId && activeView === 'chat';
                const isEditing = editingId === conv.id;
                const isConfirmingDelete = confirmDeleteId === conv.id;

                return (
                  <div
                    key={conv.id}
                    className={`group rounded-xl px-2.5 py-2 transition-colors ${
                      isActive
                        ? 'bg-slate-100 dark:bg-[#18202B] text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-[#161D27]/70'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(conv.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="flex-1 min-w-0 h-8 px-2 rounded-md bg-white dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(conv.id)}
                          aria-label="Simpan nama"
                          className="p-1.5 rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Batal"
                          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : isConfirmingDelete ? (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-rose-600 dark:text-rose-400 font-medium truncate">
                          Padam perbualan?
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteConversation(conv.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-medium cursor-pointer"
                          >
                            Padam
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-800 text-[11px] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onChangeView('chat');
                            onClose();
                          }}
                          className="flex-1 min-w-0 text-left py-0.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            {conv.isPinned && (
                              <Pin className="w-3 h-3 accent-text shrink-0" />
                            )}
                            <span className="text-xs font-medium truncate">{conv.title}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {conv.lastMessagePreview || 'Perbualan baharu'}
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinConversation(conv.id, !conv.isPinned)}
                            title={conv.isPinned ? 'Nyahsemat' : 'Sematkan'}
                            aria-label="Sematkan perbualan"
                            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            {conv.isPinned ? (
                              <PinOff className="w-3.5 h-3.5 accent-text" />
                            ) : (
                              <Pin className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startRename(conv)}
                            title="Namakan semula"
                            aria-label="Namakan semula"
                            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportConversation(conv.id)}
                            title="Muat turun transkrip (.md)"
                            aria-label="Eksport perbualan"
                            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onShareConversation(conv.id)}
                            title="Kongsi"
                            aria-label="Kongsi perbualan"
                            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(conv.id)}
                            title="Padam"
                            aria-label="Padam perbualan"
                            className="p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Account & Settings Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2 shrink-0">
          {isSignedIn && userProfile ? (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-[#161D27]">
              <div className="flex items-center gap-2.5 min-w-0">
                {userProfile.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full accent-soft-bg accent-text flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {userProfile.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {userProfile.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Log keluar"
                aria-label="Log keluar"
                className="p-2 rounded-lg text-slate-500 hover:text-rose-500 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161D27] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4 accent-text" />
              <span>Log Masuk / Daftar</span>
            </button>
          )}

          <PWAInstallButton variant="sidebar" />

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#161D27] flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              <span>Tetapan &amp; Akaun</span>
            </span>
            <span className="text-[11px] text-slate-400">Tema · PWA · Model</span>
          </button>
        </div>
      </aside>
    </>
  );
};
