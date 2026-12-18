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
import { OfflineIndicator } from './components/OfflineIndicator';
import { LiveAssistantModal } from './components/LiveAssistantModal';
import { SettingsAccountModal } from './components/SettingsAccountModal';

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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'account' | 'appearance' | 'connectors' | 'android'>('account');
  const [liveOpen, setLiveOpen] = useState(false);
  const [webStudioDraft, setWebStudioDraft] = useState<{ title: string; html: string } | null>(
    null
  );
  const [connectors, setConnectors] = useState<ConnectorInfo[]>([]);

  const [mode, setMode] = useState<ChatMode>('chat');
  const [webSearch, setWebSearch] = useState(false);
  const [interactiveMode, setInteractiveMode] = useState(true);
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
    if (!firebaseUser) {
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
    }
  }, [
    firebaseUser,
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
    testFirestoreConnection();
    refreshConnectors();
    const unsub = subscribeAuth(async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const [
            profile,
            convs,
            mems,
            userNotes,
            userFiles,
            userCreations,
            userWorkflows,
            userPrompts,
          ] = await Promise.all([
            ensureUserProfile(user),
            fetchConversations(user.uid),
            fetchMemories(user.uid),
            fetchNotes(user.uid),
            fetchUploadedFiles(user.uid),
            fetchStudioCreations(user.uid),
            fetchWorkflows(user.uid),
            fetchPromptTemplates(user.uid),
          ]);
          setUserProfile(profile);
          setWebSearch(profile.webSearchDefault);
          setConversations(convs);
          setMemories(mems);
          setNotes(userNotes);
          setUploadedFiles(userFiles);
          setStudioCreations(userCreations);
          setWorkflows(userWorkflows);
          setPrompts(userPrompts);
          if (convs.length > 0) {
            setActiveConvId(convs[0].id);
            const firstMsgs = mergeCachedImages(await fetchMessages(user.uid, convs[0].id));
            setMessagesByConv((prev) => ({ ...prev, [convs[0].id]: firstMsgs }));
          } else {
            setActiveConvId(null);
          }
        } catch (err) {
          notify(formatAppErrorMessage(err, 'Gagal memuat data akaun.'));
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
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
      await signInWithGooglePopup();
      notify('Berjaya log masuk dan menyegerakkan akaun.');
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
  }) => {
    setIsStreaming(true);
    setStreamingText('');
    setStreamingStatus(null);
    setStreamingImageUrl(null);
    setStreamingImagePrompt(null);

    let assembledText = '';
    let assembledImageUrl: string | undefined;
    let assembledImagePrompt: string | undefined;
    let finalSources: string[] = [];
    let finalSuggestions: string[] = [];

    try {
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
          webSearch,
          preferredLanguage: effectiveLang,
          memories: effectiveMemoryEnabled
            ? memories.map((m) => ({ category: m.category, content: m.content }))
            : [],
          connector: effectiveConnector,
          model: effectiveModel,
          interactiveMode,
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

      const now = Date.now();
      const msgId = params.existingAssistantMsgId || makeSafeId('msg');
      if (assembledImageUrl) {
        writeChatImageCache(msgId, assembledImageUrl, assembledImagePrompt);
      }

      const assistantMsg: ChatMessage = {
        id: msgId,
        ownerId: firebaseUser?.uid || 'guest',
        conversationId: params.convId,
        role: 'assistant',
        content: assembledText || (assembledImageUrl ? 'Berikut ialah gambar yang dijana untuk anda.' : 'Tiada jawapan dijana.'),
        ...(assembledImageUrl ? { imageUrl: assembledImageUrl } : {}),
        ...(assembledImagePrompt ? { imagePrompt: assembledImagePrompt } : {}),
        attachmentNames: [],
        sourceUrls: finalSources,
        suggestions: finalSuggestions,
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

      if (firebaseUser) {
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
      }
    } catch (err) {
      notify(formatAppErrorMessage(err, 'Gagal menjana jawapan AI.'));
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
    overrideMode?: ChatMode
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
        messageCount: 1,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConvId(convId);

      if (firebaseUser) {
        await createConversationDoc(
          firebaseUser.uid,
          convId,
          titleSeed,
          targetMode,
          effectiveModel
        );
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

    if (firebaseUser) {
      await saveMessageDoc(firebaseUser.uid, convId, userMsg);
    }

    await streamChatCompletion({
      convId,
      history: priorMessages,
      userText: userMsg.content,
      attachments,
      targetMode,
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
    if (firebaseUser) {
      await saveMemoryDoc(firebaseUser.uid, id, category, content, !editId);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (firebaseUser) {
      await deleteMemoryDoc(firebaseUser.uid, id);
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
        onChangeView={setActiveView}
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
