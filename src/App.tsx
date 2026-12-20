import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  MessageSquare,
  Brain,
  Sparkles,
  Workflow as WorkflowIcon,
  BarChart3,
} from 'lucide-react';
import {
  AccentColor,
  AttachmentPayload,
  ChatMessage,
  ChatMode,
  ChatTone,
  ConnectorId,
  ConnectorInfo,
  Conversation,
  DensityPref,
  FileFolder,
  FontSizePref,
  MemoryCategory,
  MessageFeedback,
  NoteCategory,
  PersonalMemory,
  PreferredLanguage,
  PreferredModel,
  PromptCategory,
  PromptTemplate,
  SavedNote,
  StudioCreationRecord,
  ThemeMode,
  UploadedFileRecord,
  UserProfile,
  VoiceName,
  WorkflowCategory,
  WorkflowStepDef,
  WorkflowTemplate,
  AppNotificationKind,
  AppNotificationRecord,
  NotificationPrefs,
  PluginRecord,
  ProjectRecord,
  SavedMemoryNotice,
  SkillRecord,
} from './types';
import {
  createConversationDoc,
  DEFAULT_USER_PREFS,
  deleteConversationDoc,
  deleteMemoryDoc,
  deleteMessageDoc,
  deleteNoteDoc,
  deletePromptTemplateDoc,
  deleteStudioCreationDoc,
  deleteUploadedFileDoc,
  deleteWorkflowDoc,
  ensureUserProfile,
  fetchConversations,
  fetchMemories,
  fetchMessages,
  fetchNotes,
  fetchPromptTemplates,
  fetchStudioCreations,
  fetchUploadedFiles,
  fetchWorkflows,
  makeSafeId,
  requestPasswordReset,
  saveMemoryDoc,
  saveMessageDoc,
  saveNoteDoc,
  savePromptTemplateDoc,
  saveStudioCreationDoc,
  saveUploadedFileDoc,
  saveWorkflowDoc,
  signInWithGooglePopup,
  signOutAccount,
  subscribeAuth,
  testFirestoreConnection,
  updateConversationDoc,
  updateMessageContentDoc,
  updateMessageFeedbackDoc,
  updateUploadedFileFolder,
  updateUserProfilePrefs,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ActiveNavView, Sidebar } from './components/Sidebar';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ToolsPanel } from './components/ToolsPanel';
import { MemoryNotesPanel } from './components/MemoryNotesPanel';
import { StudioPanel } from './components/StudioPanel';
import { WorkflowsPanel } from './components/WorkflowsPanel';
import { InsightsPanel } from './components/InsightsPanel';
import { WebBrowserPanel } from './components/WebBrowserPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LiveAssistantModal } from './components/LiveAssistantModal';
import { SettingsAccountModal } from './components/SettingsAccountModal';
import { ExtensionsHubPanel, HubTab } from './components/ExtensionsHubPanel';
import { generateOfflineAssistantReply } from './lib/offlineEngine';
import {
  detectExplicitMemoryIntent,
  loadExtensionsState,
  saveExtensionsState,
  sendTextPushNotification,
} from './lib/extensions';

const GUEST_STORAGE_KEY = 'imran_ai_guest_state_v2';
const CHAT_IMAGES_CACHE_KEY = 'imran_ai_chat_images_v1';

type CachedChatImage = { imageUrl: string; imagePrompt?: string };

function readChatImagesCache(): Record<string, CachedChatImage> {
  try {
    const raw = localStorage.getItem(CHAT_IMAGES_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CachedChatImage>;
  } catch {
    return {};
  }
}

function writeChatImageCache(msgId: string, imageUrl: string, imagePrompt?: string) {
  try {
    const current = readChatImagesCache();
    const keys = Object.keys(current);
    if (keys.length >= 25) {
      delete current[keys[0]];
    }
    current[msgId] = { imageUrl, imagePrompt };
    localStorage.setItem(CHAT_IMAGES_CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

function mergeCachedImages(msgs: ChatMessage[]): ChatMessage[] {
  const cache = readChatImagesCache();
  return msgs.map((m) => {
    if (!m.imageUrl && cache[m.id]) {
      return { ...m, imageUrl: cache[m.id].imageUrl, imagePrompt: cache[m.id].imagePrompt };
    }
    return m;
  });
}

interface LocalPrefs {
  themeMode: ThemeMode;
  accentColor: AccentColor;
  fontSize: FontSizePref;
  density: DensityPref;
  preferredConnector: ConnectorId;
  preferredModel: PreferredModel;
  preferredLanguage: PreferredLanguage;
  voiceName: VoiceName;
  memoryEnabled: boolean;
  webSearchDefault: boolean;
}

const INITIAL_LOCAL_PREFS: LocalPrefs = {
  themeMode: DEFAULT_USER_PREFS.themeMode,
  accentColor: DEFAULT_USER_PREFS.accentColor,
  fontSize: DEFAULT_USER_PREFS.fontSize || 'medium',
  density: DEFAULT_USER_PREFS.density || 'comfortable',
  preferredConnector: DEFAULT_USER_PREFS.preferredConnector || 'auto',
  preferredModel: DEFAULT_USER_PREFS.preferredModel || 'auto-smart',
  preferredLanguage: DEFAULT_USER_PREFS.preferredLanguage,
  voiceName: DEFAULT_USER_PREFS.voiceName,
  memoryEnabled: DEFAULT_USER_PREFS.memoryEnabled,
  webSearchDefault: DEFAULT_USER_PREFS.webSearchDefault,
};

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [localPrefs, setLocalPrefs] = useState<LocalPrefs>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.prefs) return { ...INITIAL_LOCAL_PREFS, ...parsed.prefs };
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_LOCAL_PREFS;
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).conversations || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).messagesByConv || {};
    } catch {
      // ignore
    }
    return {};
  });

  const [memories, setMemories] = useState<PersonalMemory[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).memories || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [notes, setNotes] = useState<SavedNote[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).notes || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileRecord[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).uploadedFiles || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [studioCreations, setStudioCreations] = useState<StudioCreationRecord[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).studioCreations || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [workflows, setWorkflows] = useState<WorkflowTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).workflows || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [prompts, setPrompts] = useState<PromptTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_STORAGE_KEY);
      if (saved) return JSON.parse(saved).prompts || [];
    } catch {
      // ignore
    }
    return [];
  });

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<ActiveNavView>('chat');
  const [hubTab, setHubTab] = useState<HubTab>('plugins');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'account' | 'appearance' | 'connectors' | 'android'>('account');
  const [liveOpen, setLiveOpen] = useState(false);
  const [webStudioDraft, setWebStudioDraft] = useState<{ title: string; html: string } | null>(
    null
  );
  const [connectors, setConnectors] = useState<ConnectorInfo[]>([]);

  const [extState, setExtState] = useState(() => loadExtensionsState());
  const { plugins, skills, projects, activeProjectId, notifications, notificationPrefs } = extState;
  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    saveExtensionsState(extState);
  }, [extState]);

  const addNotification = async (params: {
    title: string;
    body: string;
    kind: AppNotificationKind;
    triggerPush?: boolean;
  }) => {
    const record: AppNotificationRecord = {
      id: makeSafeId('notif'),
      title: params.title,
      body: params.body,
      kind: params.kind,
      read: false,
      createdAtMs: Date.now(),
    };
    setExtState((prev) => ({
      ...prev,
      notifications: [record, ...prev.notifications].slice(0, 60),
    }));

    const nativeBridge = (
      window as unknown as {
        ImranAndroidBridge?: { showPushNotification?: (title: string, body: string) => boolean };
      }
    ).ImranAndroidBridge;

    if (params.triggerPush && notificationPrefs.pushEnabled) {
      if (nativeBridge?.showPushNotification) {
        try {
          nativeBridge.showPushNotification(params.title, params.body);
          return { pushed: true, method: 'android' as const };
        } catch {
          // fallback to web notification
        }
      }
      return await sendTextPushNotification({
        title: params.title,
        body: params.body,
        tag: record.id,
      });
    }
    return { pushed: false, method: 'in-app' as const };
  };

  const [mode, setMode] = useState<ChatMode>('chat');
  const [webSearch, setWebSearch] = useState(false);
  const [interactiveMode, setInteractiveMode] = useState(true);
  const [chatTone, setChatTone] = useState<ChatTone>(() => {
    const allowed: ChatTone[] = ['auto', 'santai', 'gembira', 'gelak', 'serius', 'sedih'];
    try {
      const bridge = (window as unknown as { ImranAndroidBridge?: { getChatTone?: () => string } })
        .ImranAndroidBridge;
      const fromBridge = bridge?.getChatTone?.() as ChatTone | undefined;
      if (fromBridge && allowed.includes(fromBridge)) return fromBridge;
      const saved = localStorage.getItem('imran_chat_tone') as ChatTone | null;
      if (saved && allowed.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [streamingImageUrl, setStreamingImageUrl] = useState<string | null>(null);
  const [streamingImagePrompt, setStreamingImagePrompt] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const formatAppErrorMessage = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    const lower = raw.toLowerCase();
    if (
      lower.includes('the client is offline') ||
      lower.includes('code=unavailable') ||
      lower.includes('unavailable') ||
      lower.includes('could not reach cloud firestore')
    ) {
      return 'Sambungan pelayan data sementara tidak tersedia. Aplikasi terus berfungsi dalam mod luar talian.';
    }
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed?.error) return parsed.error;
      } catch {
        // ignore JSON parse errors
      }
    }
    return raw || fallback;
  };

  const refreshConnectors = async () => {
    try {
      const resp = await fetch('/api/connectors');
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data.connectors)) {
          setConnectors(data.connectors);
        }
      }
    } catch {
      // ignore transient error
    }
  };

  const handleTestConnector = async (id: ConnectorId) => {
    const resp = await fetch('/api/connectors/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectorId: id }),
    });
    return resp.json() as Promise<{ ok: boolean; latencyMs: number; message: string }>;
  };

  const effectiveTheme = userProfile?.themeMode ?? localPrefs.themeMode;
  const effectiveAccent = userProfile?.accentColor ?? localPrefs.accentColor;
  const effectiveFontSize = userProfile?.fontSize ?? localPrefs.fontSize;
  const effectiveDensity = userProfile?.density ?? localPrefs.density;
  const effectiveConnector = userProfile?.preferredConnector ?? localPrefs.preferredConnector;
  const effectiveModel = userProfile?.preferredModel ?? localPrefs.preferredModel;
  const effectiveLang = userProfile?.preferredLanguage ?? localPrefs.preferredLanguage;
  const effectiveVoice = userProfile?.voiceName ?? localPrefs.voiceName;
  const effectiveMemoryEnabled = userProfile?.memoryEnabled ?? localPrefs.memoryEnabled;

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', effectiveAccent);

    const applyDark = (dark: boolean) => {
      if (dark) root.classList.add('dark');
      else root.classList.remove('dark');
    };

    if (effectiveTheme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      applyDark(mq.matches);
      const handler = (e: MediaQueryListEvent) => applyDark(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    } else {
      applyDark(effectiveTheme === 'dark');
    }
  }, [effectiveTheme, effectiveAccent]);

  useEffect(() => {
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEY,
        JSON.stringify({
          prefs: localPrefs,
          conversations: conversations.slice(0, 25),
          messagesByConv,
          memories,
          notes,
          uploadedFiles,
          studioCreations: studioCreations.slice(0, 30),
          workflows: workflows.slice(0, 25),
          prompts: prompts.slice(0, 30),
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [
    localPrefs,
    conversations,
    messagesByConv,
    memories,
    notes,
    uploadedFiles,
    studioCreations,
    workflows,
    prompts,
  ]);

  useEffect(() => {
    refreshConnectors();
    if (navigator.onLine) {
      testFirestoreConnection();
    }
    const buildInstantProfile = (user: User): UserProfile => ({
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna IMRAN AI',
      email: user.email || '',
      photoURL: user.photoURL || undefined,
      themeMode: localPrefs.themeMode,
      accentColor: localPrefs.accentColor,
      fontSize: localPrefs.fontSize,
      density: localPrefs.density,
      preferredConnector: localPrefs.preferredConnector,
      preferredModel: localPrefs.preferredModel,
      preferredLanguage: localPrefs.preferredLanguage,
      voiceName: localPrefs.voiceName,
      memoryEnabled: localPrefs.memoryEnabled,
      webSearchDefault: localPrefs.webSearchDefault,
    });

    // Safety fallback: ensure app never stalls waiting for auth cookies/storage in strict WebViews
    const authReadyTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 1500);

    const unsub = subscribeAuth((user) => {
      window.clearTimeout(authReadyTimer);
      setFirebaseUser(user);
      if (user) {
        // Set user profile immediately — zero blocking spinner on login/register!
        setUserProfile(buildInstantProfile(user));
        setAuthReady(true);

        if (!navigator.onLine) return;

        // Hydrate Firestore records silently in the background
        void (async () => {
          try {
            const [
              profileRes,
              convsRes,
              memsRes,
              notesRes,
              filesRes,
              creationsRes,
              workflowsRes,
              promptsRes,
            ] = await Promise.allSettled([
              ensureUserProfile(user),
              fetchConversations(user.uid),
              fetchMemories(user.uid),
              fetchNotes(user.uid),
              fetchUploadedFiles(user.uid),
              fetchStudioCreations(user.uid),
              fetchWorkflows(user.uid),
              fetchPromptTemplates(user.uid),
            ]);

            if (profileRes.status === 'fulfilled' && profileRes.value) {
              setUserProfile(profileRes.value);
              setWebSearch(profileRes.value.webSearchDefault);
            }
            if (convsRes.status === 'fulfilled' && convsRes.value.length > 0) {
              setConversations(convsRes.value);
              setActiveConvId((prev) => prev || convsRes.value[0].id);
              const firstMsgs = mergeCachedImages(
                await fetchMessages(user.uid, convsRes.value[0].id)
              );
              setMessagesByConv((prev) => ({ ...prev, [convsRes.value[0].id]: firstMsgs }));
            }
            if (memsRes.status === 'fulfilled' && memsRes.value.length > 0) {
              setMemories((prev) => {
                const seen = new Set(prev.map((m) => `${m.category}:${m.content.toLowerCase()}`));
                const merged = [...prev];
                for (const m of memsRes.value) {
                  const key = `${m.category}:${m.content.toLowerCase()}`;
                  if (!seen.has(key)) {
                    seen.add(key);
                    merged.push(m);
                  }
                }
                return merged;
              });
            }
            if (notesRes.status === 'fulfilled' && notesRes.value.length > 0) {
              setNotes(notesRes.value);
            }
            if (filesRes.status === 'fulfilled' && filesRes.value.length > 0) {
              setUploadedFiles(filesRes.value);
            }
            if (creationsRes.status === 'fulfilled' && creationsRes.value.length > 0) {
              setStudioCreations(creationsRes.value);
            }
            if (workflowsRes.status === 'fulfilled' && workflowsRes.value.length > 0) {
              setWorkflows(workflowsRes.value);
            }
            if (promptsRes.status === 'fulfilled' && promptsRes.value.length > 0) {
              setPrompts(promptsRes.value);
            }
          } catch {
            // Keep instant local state active seamlessly
          }
        })();
      } else {
        setUserProfile(null);
        setAuthReady(true);
      }
    });
    return () => {
      window.clearTimeout(authReadyTimer);
      unsub();
    };
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('assistant') === '1') {
        setLiveOpen(true);
      }
    } catch {
      // ignore invalid URL search params
    }
  }, []);

  const handleSelectConversation = async (id: string) => {
    setActiveConvId(id);
    const conv = conversations.find((c) => c.id === id);
    if (conv) setMode(conv.mode);

    if (firebaseUser && !messagesByConv[id]) {
      try {
        const msgs = mergeCachedImages(await fetchMessages(firebaseUser.uid, id));
        setMessagesByConv((prev) => ({ ...prev, [id]: msgs }));
      } catch (err) {
        notify(formatAppErrorMessage(err, 'Gagal memuat mesej perbualan.'));
      }
    }
  };

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMode('chat');
    setStreamingText('');
    setStreamingStatus(null);
  };

  const handleSignIn = async () => {
    try {
      const user = await signInWithGooglePopup();
      if (user) {
        setFirebaseUser(user);
        setUserProfile({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna IMRAN AI',
          email: user.email || '',
          photoURL: user.photoURL || undefined,
          themeMode: localPrefs.themeMode,
          accentColor: localPrefs.accentColor,
          fontSize: localPrefs.fontSize,
          density: localPrefs.density,
          preferredConnector: localPrefs.preferredConnector,
          preferredModel: localPrefs.preferredModel,
          preferredLanguage: localPrefs.preferredLanguage,
          voiceName: localPrefs.voiceName,
          memoryEnabled: localPrefs.memoryEnabled,
          webSearchDefault: localPrefs.webSearchDefault,
        });
        setAuthReady(true);
      }
      notify('Berjaya log masuk — sedia digunakan!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Log masuk dibatalkan atau gagal.');
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setUserProfile(null);
    setActiveConvId(null);
    setConversations([]);
    setMessagesByConv({});
    setMemories([]);
    setNotes([]);
    setUploadedFiles([]);
    setStudioCreations([]);
    setWorkflows([]);
    setPrompts([]);
    notify('Anda telah log keluar.');
  };

  const handleUpdatePrefs = async (updates: Partial<UserProfile>) => {
    if (firebaseUser && userProfile) {
      setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      await updateUserProfilePrefs(firebaseUser.uid, updates);
    } else {
      setLocalPrefs((prev) => ({
        ...prev,
        ...(updates.themeMode !== undefined ? { themeMode: updates.themeMode } : {}),
        ...(updates.accentColor !== undefined ? { accentColor: updates.accentColor } : {}),
        ...(updates.fontSize !== undefined ? { fontSize: updates.fontSize } : {}),
        ...(updates.density !== undefined ? { density: updates.density } : {}),
        ...(updates.preferredConnector !== undefined
          ? { preferredConnector: updates.preferredConnector }
          : {}),
        ...(updates.preferredModel !== undefined ? { preferredModel: updates.preferredModel } : {}),
        ...(updates.preferredLanguage !== undefined
          ? { preferredLanguage: updates.preferredLanguage }
          : {}),
        ...(updates.voiceName !== undefined ? { voiceName: updates.voiceName } : {}),
        ...(updates.memoryEnabled !== undefined ? { memoryEnabled: updates.memoryEnabled } : {}),
        ...(updates.webSearchDefault !== undefined
          ? { webSearchDefault: updates.webSearchDefault }
          : {}),
      }));
    }
  };

  const handleAddUploadedFile = async (
    record: Omit<UploadedFileRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => {
    const id = makeSafeId('file');
    const now = Date.now();
    const item: UploadedFileRecord = {
      id,
      ownerId: firebaseUser?.uid || 'guest',
      ...record,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setUploadedFiles((prev) => [item, ...prev]);
    if (firebaseUser) {
      await saveUploadedFileDoc(firebaseUser.uid, id, record);
    }
  };

  const handleChangeFileFolder = async (id: string, folder: FileFolder) => {
    setUploadedFiles((prev) => prev.map((f) => (f.id === id ? { ...f, folder } : f)));
    if (firebaseUser) {
      await updateUploadedFileFolder(firebaseUser.uid, id, folder);
    }
  };

  const handleDeleteUploadedFile = async (id: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== id));
    if (firebaseUser) {
      await deleteUploadedFileDoc(firebaseUser.uid, id);
    }
  };

  const handleSaveStudioCreation = async (
    record: Omit<StudioCreationRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => {
    const id = makeSafeId('studio');
    const now = Date.now();
    const item: StudioCreationRecord = {
      id,
      ownerId: firebaseUser?.uid || 'guest',
      ...record,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setStudioCreations((prev) => [item, ...prev]);
    if (firebaseUser) {
      await saveStudioCreationDoc(firebaseUser.uid, id, record);
    }
  };

  const handleDeleteStudioCreation = async (id: string) => {
    setStudioCreations((prev) => prev.filter((c) => c.id !== id));
    if (firebaseUser) {
      await deleteStudioCreationDoc(firebaseUser.uid, id);
    }
  };

  const handleSaveWorkflow = async (
    record: Omit<WorkflowTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => {
    const id = makeSafeId('wf');
    const now = Date.now();
    const item: WorkflowTemplate = {
      id,
      ownerId: firebaseUser?.uid || 'guest',
      ...record,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setWorkflows((prev) => [item, ...prev]);
    if (firebaseUser) {
      await saveWorkflowDoc(firebaseUser.uid, id, record);
    }
  };

  const handleDeleteWorkflow = async (id: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
    if (firebaseUser) {
      await deleteWorkflowDoc(firebaseUser.uid, id);
    }
  };

  const handleSavePromptTemplate = async (
    record: Omit<PromptTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
  ) => {
    const id = makeSafeId('prm');
    const now = Date.now();
    const item: PromptTemplate = {
      id,
      ownerId: firebaseUser?.uid || 'guest',
      ...record,
      createdAtMs: now,
      updatedAtMs: now,
    };
    setPrompts((prev) => [item, ...prev]);
    if (firebaseUser) {
      await savePromptTemplateDoc(firebaseUser.uid, id, record);
    }
  };

  const handleDeletePromptTemplate = async (id: string) => {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    if (firebaseUser) {
      await deletePromptTemplateDoc(firebaseUser.uid, id);
    }
  };

  const streamChatCompletion = async (params: {
    convId: string;
    history: ChatMessage[];
    userText: string;
    attachments: AttachmentPayload[];
    targetMode: ChatMode;
    existingAssistantMsgId?: string;
    extraActiveSkill?: { name: string; instruction: string };
  }) => {
    setIsStreaming(true);
    setStreamingText('');
    setStreamingStatus(null);
    setStreamingImageUrl(null);
    setStreamingImagePrompt(null);

    let assembledText = '';
    let assembledImageUrl: string | undefined;
    let assembledImagePrompt: string | undefined;
    let savedMemoryNotice: SavedMemoryNotice | undefined;
    let finalSources: string[] = [];
    let finalSuggestions: string[] = [];

    const recordAutoMemory = (category: MemoryCategory, content: string): SavedMemoryNotice => {
      const cleanContent = content.trim().slice(0, 280);
      const existing = memories.find(
        (m) => m.content.trim().toLowerCase() === cleanContent.toLowerCase()
      );
      if (existing) {
        return { id: existing.id, category: existing.category, content: existing.content };
      }
      const id = makeSafeId('mem');
      const now = Date.now();
      const newMem: PersonalMemory = {
        id,
        ownerId: firebaseUser?.uid || 'guest',
        category,
        content: cleanContent,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setMemories((prev) => [newMem, ...prev]);
      if (firebaseUser && navigator.onLine) {
        void saveMemoryDoc(firebaseUser.uid, id, category, cleanContent, true).catch(() => undefined);
      }
      notify(`Memori Disimpan: ${cleanContent}`);
      void addNotification({
        title: 'Memori Disimpan',
        body: `[${category}] ${cleanContent}`,
        kind: 'memory',
        triggerPush: notificationPrefs.notifyOnMemorySaved,
      });
      return { id, category, content: cleanContent };
    };

    const explicitMemory = detectExplicitMemoryIntent(params.userText);
    if (explicitMemory) {
      savedMemoryNotice = recordAutoMemory(explicitMemory.category, explicitMemory.content);
    }

    const commitAssistantMessage = async (
      content: string,
      imgUrl?: string,
      imgPrompt?: string,
      sources: string[] = [],
      suggestions: string[] = [],
      memNotice?: SavedMemoryNotice
    ) => {
      const now = Date.now();
      const msgId = params.existingAssistantMsgId || makeSafeId('msg');
      if (imgUrl) {
        writeChatImageCache(msgId, imgUrl, imgPrompt);
      }

      const assistantMsg: ChatMessage = {
        id: msgId,
        ownerId: firebaseUser?.uid || 'guest',
        conversationId: params.convId,
        role: 'assistant',
        content,
        ...(imgUrl ? { imageUrl: imgUrl } : {}),
        ...(imgPrompt ? { imagePrompt: imgPrompt } : {}),
        ...(memNotice ? { savedMemory: memNotice } : {}),
        attachmentNames: [],
        sourceUrls: sources,
        suggestions,
        feedback: 'none',
        createdAtMs: now,
        updatedAtMs: now,
      };

      setMessagesByConv((prev) => {
        const list = prev[params.convId] || [];
        if (params.existingAssistantMsgId) {
          return {
            ...prev,
            [params.convId]: list.map((m) =>
              m.id === params.existingAssistantMsgId ? assistantMsg : m
            ),
          };
        }
        return { ...prev, [params.convId]: [...list, assistantMsg] };
      });

      const preview = assistantMsg.content.replace(/[#*`]/g, '').slice(0, 120);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === params.convId
            ? {
                ...c,
                lastMessagePreview: preview,
                messageCount: params.existingAssistantMsgId ? c.messageCount : c.messageCount + 1,
                updatedAtMs: now,
              }
            : c
        )
      );

      if (firebaseUser && navigator.onLine) {
        try {
          if (params.existingAssistantMsgId) {
            await updateMessageContentDoc(
              firebaseUser.uid,
              params.convId,
              assistantMsg.id,
              assistantMsg.content,
              assistantMsg.sourceUrls,
              assistantMsg.suggestions
            );
          } else {
            await saveMessageDoc(firebaseUser.uid, params.convId, assistantMsg);
            await updateConversationDoc(firebaseUser.uid, params.convId, {
              lastMessagePreview: preview,
              messageCount: (messagesByConv[params.convId]?.length || 0) + 2,
              mode: params.targetMode,
            });
          }
        } catch {
          // Keep locally cached copy seamlessly when offline or network blips
        }
      }
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offline = generateOfflineAssistantReply({
        prompt: params.userText,
        tone: chatTone,
        notes,
        conversations,
        messagesByConv,
        reason: 'offline',
      });
      await commitAssistantMessage(
        offline.content,
        offline.imageUrl,
        offline.imagePrompt,
        [],
        offline.suggestions,
        savedMemoryNotice
      );
      setIsStreaming(false);
      setStreamingText('');
      setStreamingStatus(null);
      setStreamingImageUrl(null);
      setStreamingImagePrompt(null);
      return;
    }

    try {
      const activePluginPayload = plugins
        .filter((p) => p.enabled)
        .map((p) => ({ name: p.name, instruction: p.instruction }));
      const activeSkillPayload = [
        ...skills
          .filter((s) => s.enabled)
          .map((s) => ({ name: s.name, instruction: s.instruction })),
        ...(params.extraActiveSkill &&
        !skills.some((s) => s.enabled && s.name === params.extraActiveSkill!.name)
          ? [params.extraActiveSkill]
          : []),
      ];

      const resp = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: params.history.map((m) => ({ role: m.role, content: m.content })),
          message: params.userText,
          attachments: params.attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
            kind: a.kind,
          })),
          mode: params.targetMode,
          webSearch: webSearch ? true : 'auto',
          preferredLanguage: effectiveLang,
          memories: effectiveMemoryEnabled
            ? memories.map((m) => ({ category: m.category, content: m.content }))
            : [],
          connector: effectiveConnector,
          model: effectiveModel,
          interactiveMode,
          tone: chatTone,
          activePlugins: activePluginPayload,
          activeSkills: activeSkillPayload,
          activeProject: activeProject
            ? {
                name: activeProject.name,
                goal: activeProject.goal,
                instruction: activeProject.instruction,
              }
            : null,
        }),
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({ error: 'Ralat pelayan AI.' }));
        throw new Error(errData.error || 'Gagal berhubung dengan pelayan AI.');
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const evt = JSON.parse(jsonStr);

          if (evt.type === 'status' && evt.text) {
            setStreamingStatus(evt.text);
          } else if (evt.type === 'memory_saved' && evt.content) {
            const cat = (
              evt.category === 'keutamaan' || evt.category === 'gaya' || evt.category === 'matlamat'
                ? evt.category
                : 'konteks'
            ) as MemoryCategory;
            if (!savedMemoryNotice) {
              savedMemoryNotice = recordAutoMemory(cat, String(evt.content));
            }
          } else if (evt.type === 'image' && evt.imageUrl) {
            assembledImageUrl = evt.imageUrl;
            assembledImagePrompt = evt.imagePrompt || undefined;
            setStreamingImageUrl(evt.imageUrl);
            setStreamingImagePrompt(evt.imagePrompt || null);
          } else if (evt.type === 'delta' && evt.text) {
            assembledText += evt.text;
            setStreamingText(assembledText);
          } else if (evt.type === 'done') {
            if (Array.isArray(evt.sources)) {
              finalSources = evt.sources
                .map((s: { url?: string }) => s.url)
                .filter((u: unknown): u is string => typeof u === 'string');
            }
            if (Array.isArray(evt.suggestions)) {
              finalSuggestions = evt.suggestions;
            }
          } else if (evt.type === 'error') {
            throw new Error(evt.message || 'Penstriman AI terganggu.');
          }
        }
      }

      let safeContent = assembledText.trim();
      let finalImg = assembledImageUrl;
      let finalImgPrompt = assembledImagePrompt;
      let finalSugs = finalSuggestions;

      if (!safeContent) {
        if (finalImg) {
          safeContent = `Berikut ialah gambar yang saya hasilkan untuk "${params.userText}". 🎨`;
        } else {
          const fallback = generateOfflineAssistantReply({
            prompt: params.userText,
            tone: chatTone,
            notes,
            conversations,
            messagesByConv,
            reason: 'unreachable',
          });
          safeContent = fallback.content;
          if (!finalImg && fallback.imageUrl) {
            finalImg = fallback.imageUrl;
            finalImgPrompt = fallback.imagePrompt;
          }
          if (finalSugs.length === 0) finalSugs = fallback.suggestions;
        }
      }

      await commitAssistantMessage(
        safeContent,
        finalImg,
        finalImgPrompt,
        finalSources,
        finalSugs,
        savedMemoryNotice
      );
      if (notificationPrefs.notifyOnAiReply) {
        void addNotification({
          title: 'Jawapan IMRAN AI Siap',
          body: safeContent.replace(/[#*`]/g, '').slice(0, 120),
          kind: 'ai',
          triggerPush: true,
        });
      }
    } catch (err) {
      if (assembledText.trim() || assembledImageUrl) {
        await commitAssistantMessage(
          assembledText.trim() || `Berikut ialah gambar yang saya hasilkan untuk "${params.userText}". 🎨`,
          assembledImageUrl,
          assembledImagePrompt,
          finalSources,
          finalSuggestions,
          savedMemoryNotice
        );
      } else {
        const offline = generateOfflineAssistantReply({
          prompt: params.userText,
          tone: chatTone,
          notes,
          conversations,
          messagesByConv,
          reason: navigator.onLine ? 'unreachable' : 'offline',
        });
        await commitAssistantMessage(
          offline.content,
          offline.imageUrl,
          offline.imagePrompt,
          [],
          offline.suggestions,
          savedMemoryNotice
        );
        notify(
          navigator.onLine
            ? formatAppErrorMessage(err, 'Menggunakan jawapan sandaran tempatan sementara.')
            : 'Mod luar talian aktif — dijawab terus dari peranti.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      setStreamingStatus(null);
      setStreamingImageUrl(null);
      setStreamingImagePrompt(null);
    }
  };

  const handleSendMessage = async (
    text: string,
    attachments: AttachmentPayload[],
    overrideMode?: ChatMode,
    extraActiveSkill?: { name: string; instruction: string }
  ) => {
    const targetMode = overrideMode || mode;
    if (overrideMode) setMode(overrideMode);

    // Record uploaded attachments in File Vault (Phase 2)
    for (const att of attachments) {
      handleAddUploadedFile({
        name: att.name,
        mimeType: att.mimeType,
        kind: att.kind,
        sizeBytes: att.sizeBytes,
        folder: targetMode === 'research' ? 'penyelidikan' : targetMode === 'learning' ? 'pembelajaran' : 'umum',
        excerpt:
          att.kind === 'text'
            ? att.data.slice(0, 3500)
            : `Dilampirkan dalam perbualan (${att.mimeType})`,
      });
    }

    let convId = activeConvId;
    const now = Date.now();
    const titleSeed =
      text.trim().slice(0, 48) || attachments[0]?.name || 'Perbualan Baharu';

    if (!convId) {
      convId = makeSafeId('conv');
      const newConv: Conversation = {
        id: convId,
        ownerId: firebaseUser?.uid || 'guest',
        title: titleSeed,
        lastMessagePreview: text.trim().slice(0, 120),
        model: effectiveModel,
        mode: targetMode,
        isPinned: false,
        ...(activeProjectId ? { projectId: activeProjectId } : {}),
        messageCount: 1,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConvId(convId);

      if (firebaseUser && navigator.onLine) {
        try {
          await createConversationDoc(
            firebaseUser.uid,
            convId,
            titleSeed,
            targetMode,
            effectiveModel
          );
        } catch {
          // offline safe
        }
      }
    }

    const priorMessages = messagesByConv[convId] || [];
    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      ownerId: firebaseUser?.uid || 'guest',
      conversationId: convId,
      role: 'user',
      content: text.trim() || 'Sila analisis lampiran berikut.',
      attachmentNames: attachments.map((a) => a.name),
      sourceUrls: [],
      suggestions: [],
      feedback: 'none',
      createdAtMs: now,
      updatedAtMs: now,
    };

    setMessagesByConv((prev) => ({
      ...prev,
      [convId!]: [...(prev[convId!] || []), userMsg],
    }));

    if (firebaseUser && navigator.onLine) {
      try {
        await saveMessageDoc(firebaseUser.uid, convId, userMsg);
      } catch {
        // offline safe
      }
    }

    await streamChatCompletion({
      convId,
      history: priorMessages,
      userText: userMsg.content,
      attachments,
      targetMode,
      extraActiveSkill,
    });
  };

  const handleEditUserMessage = async (msgId: string, newText: string) => {
    if (!activeConvId || isStreaming) return;
    const cleaned = newText.trim();
    if (!cleaned) return;
    const msgs = messagesByConv[activeConvId] || [];
    const targetIdx = msgs.findIndex((m) => m.id === msgId);
    if (targetIdx === -1) return;

    const historyBefore = msgs.slice(0, targetIdx);
    const updatedUserMsg: ChatMessage = {
      ...msgs[targetIdx],
      content: cleaned,
      updatedAtMs: Date.now(),
    };
    const truncated = [...historyBefore, updatedUserMsg];

    setMessagesByConv((prev) => ({
      ...prev,
      [activeConvId]: truncated,
    }));

    if (firebaseUser && navigator.onLine) {
      try {
        await updateMessageContentDoc(
          firebaseUser.uid,
          activeConvId,
          updatedUserMsg.id,
          cleaned,
          [],
          []
        );
      } catch {
        // offline safe
      }
    }

    notify('Prompt dikemas kini dan dihantar semula.');
    await streamChatCompletion({
      convId: activeConvId,
      history: historyBefore,
      userText: cleaned,
      attachments: [],
      targetMode: mode,
    });
  };

  const handleRegenerateMessage = async (assistantMsgId: string) => {
    if (!activeConvId || isStreaming) return;
    const msgs = messagesByConv[activeConvId] || [];
    const idx = msgs.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;

    const precedingUser = [...msgs.slice(0, idx)]
      .reverse()
      .find((m) => m.role === 'user');
    if (!precedingUser) return;

    const historyBefore = msgs.slice(0, msgs.indexOf(precedingUser));
    await streamChatCompletion({
      convId: activeConvId,
      history: historyBefore,
      userText: precedingUser.content,
      attachments: [],
      targetMode: mode,
      existingAssistantMsgId: assistantMsgId,
    });
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!activeConvId) return;
    setMessagesByConv((prev) => ({
      ...prev,
      [activeConvId]: (prev[activeConvId] || []).filter((m) => m.id !== msgId),
    }));
    if (firebaseUser) {
      await deleteMessageDoc(firebaseUser.uid, activeConvId, msgId);
    }
  };

  const handleFeedbackMessage = async (msgId: string, feedback: MessageFeedback) => {
    if (!activeConvId) return;
    setMessagesByConv((prev) => ({
      ...prev,
      [activeConvId]: (prev[activeConvId] || []).map((m) =>
        m.id === msgId ? { ...m, feedback } : m
      ),
    }));
    if (firebaseUser) {
      await updateMessageFeedbackDoc(firebaseUser.uid, activeConvId, msgId, feedback);
    }
  };

  const handleRenameConversation = async (id: string, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
    if (firebaseUser) {
      await updateConversationDoc(firebaseUser.uid, id, { title: newTitle });
    }
  };

  const handleTogglePinConversation = async (id: string, pinned: boolean) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isPinned: pinned } : c))
    );
    if (firebaseUser) {
      await updateConversationDoc(firebaseUser.uid, id, { isPinned: pinned });
    }
  };

  const handleExportConversation = async (id: string) => {
    const conv = conversations.find((c) => c.id === id);
    let msgs = messagesByConv[id] || [];
    if (msgs.length === 0 && firebaseUser) {
      msgs = await fetchMessages(firebaseUser.uid, id);
    }
    const md = `# ${conv?.title || 'Perbualan IMRAN AI'}\n\n${msgs
      .map((m) => `### ${m.role === 'user' ? 'Anda' : 'IMRAN AI Assistant'}\n\n${m.content}`)
      .join('\n\n---\n\n')}`;

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(conv?.title || 'imran-ai').replace(/[^a-zA-Z0-9\-_]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Transkrip perbualan dimuat turun (.md).');
  };

  const handleDeleteConversation = async (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setMessagesByConv((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activeConvId === id) setActiveConvId(null);
    if (firebaseUser) {
      await deleteConversationDoc(firebaseUser.uid, id);
    }
  };

  const handleShareText = async (title: string, text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    notify('Kandungan telah disalin ke papan keratan untuk dikongsi.');
  };

  const handleShareConversation = async (id: string) => {
    const conv = conversations.find((c) => c.id === id);
    const msgs = messagesByConv[id] || [];
    const transcript = msgs
      .map((m) => `${m.role === 'user' ? 'Anda' : 'IMRAN AI'}: ${m.content}`)
      .join('\n\n');
    await handleShareText(conv?.title || 'Perbualan IMRAN AI', transcript || conv?.title || '');
  };

  const handleSaveMemory = async (
    category: MemoryCategory,
    content: string,
    editId?: string
  ) => {
    const id = editId || makeSafeId('mem');
    const now = Date.now();
    if (editId) {
      setMemories((prev) =>
        prev.map((m) => (m.id === editId ? { ...m, category, content, updatedAtMs: now } : m))
      );
    } else {
      setMemories((prev) => [
        { id, ownerId: firebaseUser?.uid || 'guest', category, content, createdAtMs: now, updatedAtMs: now },
        ...prev,
      ]);
    }
    if (firebaseUser && navigator.onLine) {
      void saveMemoryDoc(firebaseUser.uid, id, category, content, !editId).catch(() => undefined);
    }
    if (!editId) {
      notify(`Memori Disimpan: ${content}`);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (firebaseUser && navigator.onLine) {
      void deleteMemoryDoc(firebaseUser.uid, id).catch(() => undefined);
    }
  };

  const handleSaveNote = async (
    title: string,
    content: string,
    category: NoteCategory,
    editId?: string
  ) => {
    const id = editId || makeSafeId('note');
    const now = Date.now();
    if (editId) {
      setNotes((prev) =>
        prev.map((n) => (n.id === editId ? { ...n, title, content, category, updatedAtMs: now } : n))
      );
    } else {
      setNotes((prev) => [
        { id, ownerId: firebaseUser?.uid || 'guest', title, content, category, createdAtMs: now, updatedAtMs: now },
        ...prev,
      ]);
    }
    if (firebaseUser) {
      await saveNoteDoc(firebaseUser.uid, id, title, content, category, !editId);
    }
    notify('Disimpan ke Buku Nota.');
  };

  const handleDeleteNote = async (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (firebaseUser) {
      await deleteNoteDoc(firebaseUser.uid, id);
    }
  };

  const handleClearAllConversations = async () => {
    const ids = conversations.map((c) => c.id);
    setConversations([]);
    setMessagesByConv({});
    setActiveConvId(null);
    if (firebaseUser) {
      await Promise.all(ids.map((id) => deleteConversationDoc(firebaseUser.uid, id)));
    }
    notify('Semua sejarah perbualan telah dipadam.');
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId);
  const currentMessages = activeConvId ? messagesByConv[activeConvId] || [] : [];

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F14] text-slate-500 dark:text-slate-400 text-sm">
        Menyediakan ruang kerja IMRAN AI...
      </div>
    );
  }

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeView={activeView}
        activeHubTab={hubTab}
        onChangeView={setActiveView}
        onOpenHubTab={(tab) => {
          setHubTab(tab);
          setActiveView('extensions');
        }}
        unreadNotifications={unreadNotifications}
        conversations={conversations}
        activeConversationId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onExportConversation={handleExportConversation}
        onDeleteConversation={handleDeleteConversation}
        onShareConversation={handleShareConversation}
        onOpenSettings={() => {
          setSettingsTab('account');
          setSettingsOpen(true);
        }}
        onOpenLiveAssistant={() => setLiveOpen(true)}
        userProfile={userProfile}
        isSignedIn={Boolean(firebaseUser)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full pb-14 lg:pb-0">
        {activeView === 'chat' && (
          <ChatWorkspace
            onOpenSidebar={() => setSidebarOpen(true)}
            conversationTitle={activeConversation?.title || 'Perbualan Baharu'}
            messages={currentMessages}
            isStreaming={isStreaming}
            streamingText={streamingText}
            streamingStatus={streamingStatus}
            streamingImageUrl={streamingImageUrl}
            streamingImagePrompt={streamingImagePrompt}
            mode={mode}
            onChangeMode={setMode}
            webSearch={webSearch}
            onToggleWebSearch={() => setWebSearch((v) => !v)}
            connectors={connectors}
            activeConnector={effectiveConnector}
            preferredModel={effectiveModel}
            onSelectConnector={(connectorId, modelId) => {
              handleUpdatePrefs({ preferredConnector: connectorId, preferredModel: modelId });
              const cName = connectors.find((c) => c.id === connectorId)?.name || connectorId;
              notify(`Penyambung ditukar kepada ${cName} (${modelId}).`);
            }}
            onOpenConnectorHub={() => {
              setSettingsTab('connectors');
              setSettingsOpen(true);
            }}
            fontSize={effectiveFontSize}
            density={effectiveDensity}
            onSendMessage={handleSendMessage}
            onEditUserMessage={handleEditUserMessage}
            onRegenerateMessage={handleRegenerateMessage}
            onDeleteMessage={handleDeleteMessage}
            onFeedbackMessage={handleFeedbackMessage}
            onShareMessage={(msg) => handleShareText('Jawapan IMRAN AI', msg.content)}
            voiceName={effectiveVoice}
            preferredLanguage={effectiveLang}
            themeMode={effectiveTheme}
            onToggleQuickTheme={() =>
              handleUpdatePrefs({ themeMode: effectiveTheme === 'light' ? 'dark' : 'light' })
            }
            interactiveMode={interactiveMode}
            chatTone={chatTone}
            onChangeChatTone={(nextTone) => {
              setChatTone(nextTone);
              try {
                localStorage.setItem('imran_chat_tone', nextTone);
                const bridge = (
                  window as unknown as { ImranAndroidBridge?: { setChatTone?: (t: string) => boolean } }
                ).ImranAndroidBridge;
                bridge?.setChatTone?.(nextTone);
              } catch {
                // ignore storage errors
              }
            }}
            onToggleInteractiveMode={() => {
              setInteractiveMode((prev) => {
                const next = !prev;
                notify(
                  next
                    ? 'Butang Pilihan & UI Interaktif Dalam Chat diaktifkan.'
                    : 'Mod teks biasa tanpa kad UI interaktif diaktifkan.'
                );
                return next;
              });
            }}
            onOpenLiveAssistant={() => setLiveOpen(true)}
            onOpenWebBrowser={() => setActiveView('browser')}
            onSaveInteractiveNote={(title, content, category) =>
              handleSaveNote(title, content, category)
            }
            onSaveImageToStudio={async (title, imageUrl, prompt) => {
              await handleSaveStudioCreation({
                kind: 'image',
                title,
                prompt,
                content: imageUrl,
                summary: `Dijana terus dalam chat: ${prompt}`,
              });
              notify('Gambar chat berjaya disimpan ke Studio Penciptaan.');
            }}
            onOpenInWebStudio={(title, html) => {
              setWebStudioDraft({ title, html });
              setActiveView('studio');
            }}
            unreadNotifications={unreadNotifications}
            onOpenNotifications={() => {
              setHubTab('notifications');
              setActiveView('extensions');
            }}
            activeProjectName={activeProject?.name || null}
            onClearActiveProject={() => {
              setExtState((prev) => ({ ...prev, activeProjectId: null }));
              notify('Projek aktif ditutup.');
            }}
            onOpenMemory={() => setActiveView('memory')}
            onDeleteSavedMemory={handleDeleteMemory}
            memoryEnabled={effectiveMemoryEnabled}
            onToggleMemoryEnabled={() => {
              const next = !effectiveMemoryEnabled;
              void handleUpdatePrefs({ memoryEnabled: next });
              notify(next ? 'Memori Jangka Panjang: ON' : 'Memori Jangka Panjang: OFF');
            }}
            pushEnabled={notificationPrefs.pushEnabled}
            onTogglePushEnabled={() => {
              const next = !notificationPrefs.pushEnabled;
              setExtState((prev) => ({
                ...prev,
                notificationPrefs: { ...prev.notificationPrefs, pushEnabled: next },
              }));
              notify(next ? 'Push Notifikasi Teks: ON' : 'Push Notifikasi Teks: OFF');
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'extensions' && (
          <ExtensionsHubPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            activeTab={hubTab}
            onChangeTab={setHubTab}
            plugins={plugins}
            onTogglePlugin={(id) => {
              setExtState((prev) => ({
                ...prev,
                plugins: prev.plugins.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
              }));
            }}
            onAddPlugin={(plug) => {
              const newPlug: PluginRecord = {
                ...plug,
                id: makeSafeId('plug'),
                createdAtMs: Date.now(),
              };
              setExtState((prev) => ({ ...prev, plugins: [newPlug, ...prev.plugins] }));
              notify(`Plugin "${newPlug.name}" ditambah.`);
            }}
            onDeletePlugin={(id) => {
              setExtState((prev) => ({ ...prev, plugins: prev.plugins.filter((p) => p.id !== id) }));
              notify('Plugin dipadam.');
            }}
            skills={skills}
            onToggleSkill={(id) => {
              setExtState((prev) => ({
                ...prev,
                skills: prev.skills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
              }));
            }}
            onAddSkill={(sk) => {
              const newSkill: SkillRecord = {
                ...sk,
                id: makeSafeId('skill'),
                createdAtMs: Date.now(),
              };
              setExtState((prev) => ({ ...prev, skills: [newSkill, ...prev.skills] }));
              notify(`Skill "${newSkill.name}" disimpan.`);
            }}
            onDeleteSkill={(id) => {
              setExtState((prev) => ({ ...prev, skills: prev.skills.filter((s) => s.id !== id) }));
              notify('Skill dipadam.');
            }}
            onUseSkillInChat={(skill) => {
              setExtState((prev) => ({
                ...prev,
                skills: prev.skills.map((s) => (s.id === skill.id ? { ...s, enabled: true } : s)),
              }));
              setActiveView('chat');
              void handleSendMessage(skill.starterPrompt, [], 'chat', {
                name: skill.name,
                instruction: skill.instruction,
              });
            }}
            projects={projects}
            activeProjectId={activeProjectId}
            conversations={conversations}
            onSelectActiveProject={(projId, openChat) => {
              setExtState((prev) => ({ ...prev, activeProjectId: projId }));
              if (projId) {
                const target = projects.find((p) => p.id === projId);
                notify(`Projek "${target?.name || ''}" diaktifkan.`);
                if (openChat) {
                  handleNewConversation();
                  setActiveView('chat');
                }
              } else {
                notify('Projek dinyahaktifkan.');
              }
            }}
            onAddProject={(proj) => {
              const now = Date.now();
              const newProj: ProjectRecord = {
                ...proj,
                id: makeSafeId('proj'),
                createdAtMs: now,
                updatedAtMs: now,
              };
              setExtState((prev) => ({
                ...prev,
                projects: [newProj, ...prev.projects],
                activeProjectId: newProj.id,
              }));
              notify(`Projek "${newProj.name}" dicipta.`);
              void addNotification({
                title: 'Projek Baharu Dicipta',
                body: `Projek "${newProj.name}" sedia digunakan dalam chat.`,
                kind: 'project',
                triggerPush: notificationPrefs.notifyOnProjectEvent,
              });
            }}
            onDeleteProject={(id) => {
              setExtState((prev) => ({
                ...prev,
                projects: prev.projects.filter((p) => p.id !== id),
                activeProjectId: prev.activeProjectId === id ? null : prev.activeProjectId,
              }));
              notify('Projek dipadam.');
            }}
            notifications={notifications}
            notificationPrefs={notificationPrefs}
            onUpdateNotificationPrefs={(updates: Partial<NotificationPrefs>) => {
              setExtState((prev) => ({
                ...prev,
                notificationPrefs: { ...prev.notificationPrefs, ...updates },
              }));
            }}
            onSendPushText={async (title, body, delaySeconds) => {
              const dispatch = async () => {
                const res = await addNotification({
                  title,
                  body,
                  kind: 'push',
                  triggerPush: true,
                });
                notify(
                  res.pushed
                    ? `Push Notifikasi dihantar: "${title}"`
                    : `Notifikasi disimpan dalam app: "${title}"`
                );
              };
              if (delaySeconds > 0) {
                notify(`Push Notifikasi dijadualkan dalam ${delaySeconds} saat.`);
                window.setTimeout(() => {
                  void dispatch();
                }, delaySeconds * 1000);
              } else {
                await dispatch();
              }
            }}
            onMarkAllRead={() => {
              setExtState((prev) => ({
                ...prev,
                notifications: prev.notifications.map((n) => ({ ...n, read: true })),
              }));
            }}
            onClearNotifications={() => {
              setExtState((prev) => ({ ...prev, notifications: [] }));
              notify('Sejarah notifikasi dikosongkan.');
            }}
            onDeleteNotification={(id) => {
              setExtState((prev) => ({
                ...prev,
                notifications: prev.notifications.filter((n) => n.id !== id),
              }));
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'browser' && (
          <WebBrowserPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            preferredLanguage={effectiveLang}
            onAskAiWithContext={(prompt) => {
              setActiveView('chat');
              void handleSendMessage(prompt, []);
            }}
            onNotify={notify}
          />
        )}
        {activeView === 'studio' && (
          <StudioPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            creations={studioCreations}
            connectors={connectors}
            onSaveCreation={handleSaveStudioCreation}
            onDeleteCreation={handleDeleteStudioCreation}
            onSaveToNote={(title, content, category) => handleSaveNote(title, content, category)}
            initialWebDraft={webStudioDraft}
            onClearWebDraft={() => setWebStudioDraft(null)}
            onNotify={notify}
          />
        )}

        {activeView === 'workflows' && (
          <WorkflowsPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            workflows={workflows}
            prompts={prompts}
            notes={notes}
            uploadedFiles={uploadedFiles}
            preferredLanguage={effectiveLang}
            onSaveWorkflow={handleSaveWorkflow}
            onDeleteWorkflow={handleDeleteWorkflow}
            onSavePrompt={handleSavePromptTemplate}
            onDeletePrompt={handleDeletePromptTemplate}
            onSaveToNote={(title, content, category) => handleSaveNote(title, content, category)}
            onLaunchInChat={(prompt) => {
              setActiveView('chat');
              handleNewConversation();
              handleSendMessage(prompt, [], 'chat');
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'tools' && (
          <ToolsPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            onSaveToNote={(title, content, category) => handleSaveNote(title, content, category)}
            onContinueInChat={(prompt) => {
              setActiveView('chat');
              handleNewConversation();
              handleSendMessage(prompt, [], 'chat');
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'memory' && (
          <MemoryNotesPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            memoryEnabled={effectiveMemoryEnabled}
            onToggleMemoryEnabled={(enabled) => handleUpdatePrefs({ memoryEnabled: enabled })}
            memories={memories}
            onSaveMemory={handleSaveMemory}
            onDeleteMemory={handleDeleteMemory}
            notes={notes}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onAskAboutNote={(note) => {
              setActiveView('chat');
              handleNewConversation();
              handleSendMessage(
                `Sila analisis dan bantu saya berdasarkan nota bertajuk "${note.title}" ini:\n\n${note.content}`,
                [],
                'research'
              );
            }}
            uploadedFiles={uploadedFiles}
            onAddUploadedFile={handleAddUploadedFile}
            onChangeFileFolder={handleChangeFileFolder}
            onDeleteUploadedFile={handleDeleteUploadedFile}
            onAskAboutFile={(file) => {
              setActiveView('chat');
              handleNewConversation();
              handleSendMessage(
                `Berdasarkan fail "${file.name}" (${file.mimeType}) ini, bantu saya meringkaskan dan menganalisisnya:\n\n${file.excerpt}`,
                [],
                'research'
              );
            }}
            onNotify={notify}
          />
        )}

        {activeView === 'insights' && (
          <InsightsPanel
            onOpenSidebar={() => setSidebarOpen(true)}
            conversations={conversations}
            messagesByConv={messagesByConv}
            notes={notes}
            memories={memories}
            uploadedFiles={uploadedFiles}
            studioCreations={studioCreations}
            workflows={workflows}
            prompts={prompts}
            voiceName={effectiveVoice}
            preferredLanguage={effectiveLang}
            onSaveToNote={(title, content, category) => handleSaveNote(title, content, category)}
            onImportWorkspace={async (payload) => {
              let imported = 0;
              for (const n of payload.notes || []) {
                await handleSaveNote(n.title, n.content, n.category);
                imported += 1;
              }
              for (const m of payload.memories || []) {
                await handleSaveMemory(m.category, m.content);
                imported += 1;
              }
              for (const w of payload.workflows || []) {
                await handleSaveWorkflow(w);
                imported += 1;
              }
              for (const p of payload.prompts || []) {
                await handleSavePromptTemplate(p);
                imported += 1;
              }
              return imported;
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/90 dark:bg-[#0F141B]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => setActiveView('chat')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeView === 'chat' ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('studio')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeView === 'studio' ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Studio</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('workflows')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeView === 'workflows' ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <WorkflowIcon className="w-4 h-4" />
          <span>Aliran</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('memory')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeView === 'memory' ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Fail</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('insights')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeView === 'insights' ? 'accent-text' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Wawasan</span>
        </button>
      </nav>

      <LiveAssistantModal
        isOpen={liveOpen}
        onClose={() => setLiveOpen(false)}
        defaultVoice={effectiveVoice}
        defaultLanguage={effectiveLang}
        onSaveTranscriptToNote={(title, content, category) =>
          handleSaveNote(title, content, category)
        }
        onSendToMainChat={(txt) => {
          setActiveView('chat');
          handleSendMessage(txt, [], 'chat');
        }}
        onCaptureScreenToChat={(att, promptText) => {
          setActiveView('chat');
          handleSendMessage(promptText, [att], 'chat');
        }}
        onNotify={notify}
      />

      <SettingsAccountModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        initialTab={settingsTab}
        isSignedIn={Boolean(firebaseUser)}
        userProfile={userProfile}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onUpdatePrefs={handleUpdatePrefs}
        onRequestPasswordReset={async (email) => {
          if (!email.trim()) {
            notify('Sila masukkan alamat e-mel yang sah.');
            return;
          }
          try {
            await requestPasswordReset(email);
            notify('Pautan pemulihan kata laluan telah dihantar jika akaun e-mel wujud.');
          } catch (err) {
            notify(
              err instanceof Error
                ? `Pemulihan kata laluan: ${err.message}`
                : 'Gagal menghantar e-mel pemulihan.'
            );
          }
        }}
        onClearAllConversations={handleClearAllConversations}
        connectors={connectors}
        onRefreshConnectors={refreshConnectors}
        onTestConnector={handleTestConnector}
        localPrefs={localPrefs}
        onOpenLiveAssistant={() => {
          setSettingsOpen(false);
          setLiveOpen(true);
        }}
        onNotify={notify}
      />

      <OfflineIndicator />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-6 right-4 z-50 max-w-sm px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
