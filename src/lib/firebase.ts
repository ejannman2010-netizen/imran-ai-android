import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserLocalPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AccentColor,
  ChatMessage,
  ChatMode,
  ConnectorId,
  Conversation,
  DensityPref,
  FileFolder,
  FontSizePref,
  MemoryCategory,
  MessageFeedback,
  NoteCategory,
  OperationType,
  PersonalMemory,
  PreferredLanguage,
  PreferredModel,
  PromptCategory,
  PromptTemplate,
  SavedNote,
  StudioCreationKind,
  StudioCreationRecord,
  ThemeMode,
  UploadedFileRecord,
  UserProfile,
  VoiceName,
  WorkflowCategory,
  WorkflowStepDef,
  WorkflowTemplate,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  typeof window !== 'undefined'
    ? {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 25 },
      }
    : {},
  firebaseConfig.firestoreDatabaseId
);
export const auth: Auth = (() => {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [browserLocalPersistence, inMemoryPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
})();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (
      code === 'unavailable' ||
      msg.includes('the client is offline') ||
      msg.includes('could not reach cloud firestore')
    ) {
      console.warn('Sambungan Firestore luar talian buat sementara waktu.');
      return false;
    }
    return true;
  }
}

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export const DEFAULT_USER_PREFS: Omit<UserProfile, 'uid' | 'displayName' | 'email'> = {
  photoURL: '',
  themeMode: 'dark',
  accentColor: 'emerald',
  fontSize: 'medium',
  density: 'comfortable',
  preferredConnector: 'auto',
  preferredModel: 'auto-smart',
  preferredLanguage: 'ms',
  voiceName: 'Kore',
  memoryEnabled: true,
  webSearchDefault: false,
};

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...DEFAULT_USER_PREFS,
        ...data,
      };
    }
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Pengguna IMRAN AI').slice(0, 100);
    const email = (user.email || 'pengguna@imran.ai').slice(0, 254);
    const photoURL = (user.photoURL || '').slice(0, 500);
    const newProfile = {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      themeMode: 'dark' as ThemeMode,
      accentColor: 'emerald' as AccentColor,
      fontSize: 'medium' as FontSizePref,
      density: 'comfortable' as DensityPref,
      preferredConnector: 'auto' as ConnectorId,
      preferredModel: 'auto-smart' as PreferredModel,
      preferredLanguage: 'ms' as PreferredLanguage,
      voiceName: 'Kore' as VoiceName,
      memoryEnabled: true,
      webSearchDefault: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    return {
      ...newProfile,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfilePrefs(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'photoURL'
      | 'themeMode'
      | 'accentColor'
      | 'fontSize'
      | 'density'
      | 'preferredConnector'
      | 'preferredModel'
      | 'preferredLanguage'
      | 'voiceName'
      | 'memoryEnabled'
      | 'webSearchDefault'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) {
      payload.displayName = updates.displayName.trim().slice(0, 100) || 'Pengguna IMRAN AI';
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = updates.photoURL.slice(0, 500);
    }
    if (updates.themeMode !== undefined) payload.themeMode = updates.themeMode;
    if (updates.accentColor !== undefined) payload.accentColor = updates.accentColor;
    if (updates.fontSize !== undefined) payload.fontSize = updates.fontSize;
    if (updates.density !== undefined) payload.density = updates.density;
    if (updates.preferredConnector !== undefined) payload.preferredConnector = updates.preferredConnector;
    if (updates.preferredModel !== undefined) payload.preferredModel = updates.preferredModel.slice(0, 120);
    if (updates.preferredLanguage !== undefined) payload.preferredLanguage = updates.preferredLanguage;
    if (updates.voiceName !== undefined) payload.voiceName = updates.voiceName;
    if (updates.memoryEnabled !== undefined) payload.memoryEnabled = Boolean(updates.memoryEnabled);
    if (updates.webSearchDefault !== undefined) payload.webSearchDefault = Boolean(updates.webSearchDefault);

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchConversations(uid: string): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Perbualan Baharu'),
        lastMessagePreview: String(data.lastMessagePreview || ''),
        model: String(data.model || 'gemini-3.5-flash-lite'),
        mode: (data.mode as ChatMode) || 'chat',
        isPinned: Boolean(data.isPinned),
        messageCount: Number(data.messageCount || 0),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createConversationDoc(
  uid: string,
  convId: string,
  title: string,
  mode: ChatMode,
  model: string
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', convId), {
      ownerId: uid,
      title: title.trim().slice(0, 160) || 'Perbualan Baharu',
      lastMessagePreview: '',
      model: model.slice(0, 64),
      mode,
      isPinned: false,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateConversationDoc(
  uid: string,
  convId: string,
  updates: {
    title?: string;
    isPinned?: boolean;
    lastMessagePreview?: string;
    messageCount?: number;
    mode?: ChatMode;
    model?: string;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) payload.title = updates.title.trim().slice(0, 160) || 'Perbualan';
    if (updates.isPinned !== undefined) payload.isPinned = Boolean(updates.isPinned);
    if (updates.lastMessagePreview !== undefined) {
      payload.lastMessagePreview = updates.lastMessagePreview.slice(0, 240);
    }
    if (updates.messageCount !== undefined) {
      payload.messageCount = Math.max(0, Math.min(5000, Math.floor(updates.messageCount)));
    }
    if (updates.mode !== undefined) payload.mode = updates.mode;
    if (updates.model !== undefined) payload.model = updates.model.slice(0, 64);

    await updateDoc(doc(db, 'users', uid, 'conversations', convId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteConversationDoc(uid: string, convId: string): Promise<void> {
  const path = `users/${uid}/conversations/${convId}`;
  try {
    const msgSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'conversations', convId, 'messages'),
        where('ownerId', '==', uid),
        limit(200)
      )
    );
    const batch = writeBatch(db);
    msgSnap.docs.forEach((m) => batch.delete(m.ref));
    batch.delete(doc(db, 'users', uid, 'conversations', convId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMessages(uid: string, convId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${convId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', convId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        conversationId: String(data.conversationId || convId),
        role: (data.role as 'user' | 'assistant') || 'user',
        content: String(data.content || ''),
        attachmentNames: Array.isArray(data.attachmentNames) ? data.attachmentNames.map(String) : [],
        sourceUrls: Array.isArray(data.sourceUrls) ? data.sourceUrls.map(String) : [],
        suggestions: Array.isArray(data.suggestions) ? data.suggestions.map(String) : [],
        feedback: (data.feedback as MessageFeedback) || 'none',
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveMessageDoc(uid: string, convId: string, msg: ChatMessage): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msg.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msg.id), {
      ownerId: uid,
      conversationId: convId,
      role: msg.role,
      content: msg.content.slice(0, 32000),
      attachmentNames: msg.attachmentNames.slice(0, 5).map((s) => s.slice(0, 200)),
      sourceUrls: msg.sourceUrls.slice(0, 10).map((s) => s.slice(0, 500)),
      suggestions: msg.suggestions.slice(0, 4).map((s) => s.slice(0, 200)),
      feedback: msg.feedback || 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMessageFeedbackDoc(
  uid: string,
  convId: string,
  msgId: string,
  feedback: MessageFeedback
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msgId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msgId), {
      feedback,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateMessageContentDoc(
  uid: string,
  convId: string,
  msgId: string,
  content: string,
  sourceUrls: string[],
  suggestions: string[]
): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msgId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msgId), {
      content: content.slice(0, 32000),
      sourceUrls: sourceUrls.slice(0, 10).map((s) => s.slice(0, 500)),
      suggestions: suggestions.slice(0, 4).map((s) => s.slice(0, 200)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMessageDoc(uid: string, convId: string, msgId: string): Promise<void> {
  const path = `users/${uid}/conversations/${convId}/messages/${msgId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', convId, 'messages', msgId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMemories(uid: string): Promise<PersonalMemory[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, 'users', uid, 'memories'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        category: (data.category as MemoryCategory) || 'konteks',
        content: String(data.content || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveMemoryDoc(
  uid: string,
  memoryId: string,
  category: MemoryCategory,
  content: string,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    const ref = doc(db, 'users', uid, 'memories', memoryId);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        category,
        content: content.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        category,
        content: content.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteMemoryDoc(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchNotes(uid: string): Promise<SavedNote[]> {
  const path = `users/${uid}/notes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'notes'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Nota'),
        content: String(data.content || ''),
        category: (data.category as NoteCategory) || 'nota',
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveNoteDoc(
  uid: string,
  noteId: string,
  title: string,
  content: string,
  category: NoteCategory,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    const ref = doc(db, 'users', uid, 'notes', noteId);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        title: title.trim().slice(0, 160) || 'Nota Baharu',
        content: content.trim().slice(0, 16000),
        category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: title.trim().slice(0, 160) || 'Nota Baharu',
        content: content.trim().slice(0, 16000),
        category,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteNoteDoc(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchUploadedFiles(uid: string): Promise<UploadedFileRecord[]> {
  const path = `users/${uid}/files`;
  try {
    const q = query(
      collection(db, 'users', uid, 'files'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        name: String(data.name || 'fail'),
        mimeType: String(data.mimeType || 'application/octet-stream'),
        kind: (data.kind as UploadedFileRecord['kind']) || 'document',
        sizeBytes: Number(data.sizeBytes || 0),
        folder: (data.folder as FileFolder) || 'umum',
        excerpt: String(data.excerpt || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveUploadedFileDoc(
  uid: string,
  fileId: string,
  record: Omit<UploadedFileRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const path = `users/${uid}/files/${fileId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'files', fileId), {
      ownerId: uid,
      name: record.name.trim().slice(0, 200) || 'fail',
      mimeType: record.mimeType.slice(0, 120) || 'application/octet-stream',
      kind: record.kind,
      sizeBytes: Math.max(0, Math.min(52428800, Math.floor(record.sizeBytes))),
      folder: record.folder,
      excerpt: record.excerpt.slice(0, 4000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUploadedFileFolder(
  uid: string,
  fileId: string,
  folder: FileFolder
): Promise<void> {
  const path = `users/${uid}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'files', fileId), {
      folder,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUploadedFileDoc(uid: string, fileId: string): Promise<void> {
  const path = `users/${uid}/files/${fileId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'files', fileId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchStudioCreations(uid: string): Promise<StudioCreationRecord[]> {
  const path = `users/${uid}/creations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'creations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        kind: (data.kind as StudioCreationKind) || 'web',
        title: String(data.title || 'Karya Studio'),
        prompt: String(data.prompt || ''),
        content: String(data.content || ''),
        summary: String(data.summary || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStudioCreationDoc(
  uid: string,
  creationId: string,
  record: Omit<StudioCreationRecord, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const path = `users/${uid}/creations/${creationId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'creations', creationId), {
      ownerId: uid,
      kind: record.kind,
      title: record.title.trim().slice(0, 160) || 'Karya Studio',
      prompt: record.prompt.slice(0, 1000),
      content: record.content.slice(0, 48000) || '<!-- kosong -->',
      summary: record.summary.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteStudioCreationDoc(uid: string, creationId: string): Promise<void> {
  const path = `users/${uid}/creations/${creationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'creations', creationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchWorkflows(uid: string): Promise<WorkflowTemplate[]> {
  const path = `users/${uid}/workflows`;
  try {
    const q = query(
      collection(db, 'users', uid, 'workflows'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawSteps = Array.isArray(data.steps) ? data.steps : [];
      const steps: WorkflowStepDef[] = rawSteps
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .slice(0, 6)
        .map((s, idx) => ({
          id: String(s.id || `step_${idx + 1}`).slice(0, 64),
          title: String(s.title || `Langkah ${idx + 1}`).slice(0, 160),
          instruction: String(s.instruction || '').slice(0, 2000),
        }));
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        name: String(data.name || 'Aliran Kerja'),
        description: String(data.description || ''),
        category: (data.category as WorkflowCategory) || 'produktiviti',
        steps,
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveWorkflowDoc(
  uid: string,
  workflowId: string,
  record: Omit<WorkflowTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const path = `users/${uid}/workflows/${workflowId}`;
  try {
    const safeSteps = record.steps.slice(0, 6).map((s, idx) => ({
      id: (s.id || `step_${idx + 1}`).slice(0, 64),
      title: (s.title.trim() || `Langkah ${idx + 1}`).slice(0, 160),
      instruction: s.instruction.trim().slice(0, 2000) || 'Teruskan analisis.',
    }));
    await setDoc(doc(db, 'users', uid, 'workflows', workflowId), {
      ownerId: uid,
      name: record.name.trim().slice(0, 160) || 'Aliran Kerja Baharu',
      description: record.description.trim().slice(0, 500),
      category: record.category,
      steps: safeSteps,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteWorkflowDoc(uid: string, workflowId: string): Promise<void> {
  const path = `users/${uid}/workflows/${workflowId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workflows', workflowId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchPromptTemplates(uid: string): Promise<PromptTemplate[]> {
  const path = `users/${uid}/prompts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'prompts'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Templat Prompt'),
        category: (data.category as PromptCategory) || 'produktiviti',
        promptText: String(data.promptText || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function savePromptTemplateDoc(
  uid: string,
  promptId: string,
  record: Omit<PromptTemplate, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const path = `users/${uid}/prompts/${promptId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'prompts', promptId), {
      ownerId: uid,
      title: record.title.trim().slice(0, 160) || 'Templat Prompt',
      category: record.category,
      promptText: record.promptText.trim().slice(0, 4000) || 'Bantu saya menyelesaikan tugasan ini.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePromptTemplateDoc(uid: string, promptId: string): Promise<void> {
  const path = `users/${uid}/prompts/${promptId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'prompts', promptId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

