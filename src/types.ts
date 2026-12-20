export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentColor = 'emerald' | 'cobalt' | 'amber' | 'crimson' | 'indigo';
export type FontSizePref = 'small' | 'medium' | 'large';
export type DensityPref = 'comfortable' | 'compact';
export type PreferredModel = string;
export type ConnectorId =
  | 'auto'
  | 'gemini'
  | 'cloudflare'
  | 'pollinations'
  | 'groq'
  | 'openrouter'
  | 'cerebras'
  | 'mistral'
  | 'huggingface'
  | 'custom';
export type PreferredLanguage = 'ms' | 'en';
export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type ChatTone = 'auto' | 'santai' | 'gembira' | 'gelak' | 'serius' | 'sedih';
export type ChatMode = 'chat' | 'research' | 'learning' | 'game' | 'tools';
export type MessageFeedback = 'none' | 'like' | 'dislike';
export type MemoryCategory = 'keutamaan' | 'konteks' | 'gaya' | 'matlamat';
export type NoteCategory = 'nota' | 'penyelidikan' | 'terjemahan' | 'kod' | 'tugasan';
export type FileFolder = 'umum' | 'kerja' | 'pembelajaran' | 'penyelidikan';
export type StudioCreationKind = 'web' | 'svg' | 'code' | 'image';

export interface ConnectorModelOption {
  id: string;
  label: string;
}

export interface ConnectorInfo {
  id: ConnectorId;
  name: string;
  tagline: string;
  freeTierNote: string;
  envVars: string[];
  signupUrl: string;
  configured: boolean;
  requiresKey: boolean;
  supportsChat: boolean;
  supportsStreaming: boolean;
  supportsImage: boolean;
  models: ConnectorModelOption[];
  defaultModel: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  themeMode: ThemeMode;
  accentColor: AccentColor;
  fontSize?: FontSizePref;
  density?: DensityPref;
  preferredConnector?: ConnectorId;
  preferredModel?: PreferredModel;
  preferredLanguage: PreferredLanguage;
  voiceName: VoiceName;
  memoryEnabled: boolean;
  webSearchDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  lastMessagePreview: string;
  model: string;
  mode: ChatMode;
  isPinned?: boolean;
  projectId?: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  data: string; // base64 for image/audio/pdf, utf8 text for plain text
  kind: 'image' | 'audio' | 'document' | 'text';
  previewUrl?: string;
  sizeBytes: number;
}

export interface UploadedFileRecord {
  id: string;
  ownerId: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'audio' | 'document' | 'text';
  sizeBytes: number;
  folder: FileFolder;
  excerpt: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StudioCreationRecord {
  id: string;
  ownerId: string;
  kind: StudioCreationKind;
  title: string;
  prompt: string;
  content: string;
  summary: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedMemoryNotice {
  id: string;
  category: MemoryCategory;
  content: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  imageUrl?: string;
  imagePrompt?: string;
  savedMemory?: SavedMemoryNotice;
  attachmentNames: string[];
  sourceUrls: string[];
  suggestions: string[];
  feedback: MessageFeedback;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PersonalMemory {
  id: string;
  ownerId: string;
  category: MemoryCategory;
  content: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedNote {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: NoteCategory;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'mcq' | 'tf';
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizData {
  topic: string;
  level: string;
  questions: QuizQuestion[];
}

export interface InteractiveSelectOption {
  id: string;
  letter?: string;
  label: string;
  description?: string;
}

export interface InteractiveSelectData {
  kind: 'quiz' | 'question';
  selectionType: 'single' | 'multiple';
  question: string;
  topic?: string;
  options: InteractiveSelectOption[];
  correctIds?: string[];
  explanation?: string;
  submitLabel?: string;
}

export type DeviceActionType =
  | 'flashlight_on'
  | 'flashlight_off'
  | 'bluetooth'
  | 'open_settings'
  | 'open_app'
  | 'dial'
  | 'sms'
  | 'email'
  | 'maps'
  | 'open_url'
  | 'open_assistant'
  | 'share_screen';

export interface DeviceActionData {
  action: DeviceActionType;
  label: string;
  appName?: string;
  settingKey?:
    | 'bluetooth'
    | 'wifi'
    | 'location'
    | 'mobile_data'
    | 'hotspot'
    | 'airplane'
    | 'sound'
    | 'display'
    | 'battery'
    | 'storage'
    | 'notifications'
    | 'security'
    | 'nfc'
    | 'date'
    | 'language'
    | 'assistant'
    | 'apps'
    | 'general';
  packageName?: string;
  target?: string;
  note?: string;
}

export interface GameChoice {
  id: string;
  label: string;
}

export interface GameStateData {
  title: string;
  level: number;
  scoreDelta: number;
  status: 'playing' | 'won' | 'lost';
  choices: GameChoice[];
}

export interface InteractiveChoiceItem {
  id: string;
  label: string;
  description?: string;
  actionPrompt?: string;
}

export interface InteractiveChoicesData {
  prompt?: string;
  allowMultiple?: boolean;
  choices: InteractiveChoiceItem[];
}

export type InChatUIData =
  | {
      kind: 'checklist';
      title: string;
      subtitle?: string;
      items: Array<{ id: string; label: string; note?: string; done?: boolean }>;
    }
  | {
      kind: 'steps';
      title: string;
      subtitle?: string;
      steps: Array<{ id: string; title: string; detail: string }>;
    }
  | {
      kind: 'comparison';
      title: string;
      subtitle?: string;
      options: Array<{
        id: string;
        name: string;
        summary?: string;
        pros?: string[];
        cons?: string[];
        verdict?: string;
      }>;
    }
  | {
      kind: 'decision';
      title: string;
      question?: string;
      options: Array<{
        id: string;
        label: string;
        detail?: string;
        recommended?: boolean;
      }>;
    }
  | {
      kind: 'html-preview';
      title: string;
      description?: string;
      html: string;
    };

export type WorkflowCategory =
  | 'penyelidikan'
  | 'kandungan'
  | 'pembelajaran'
  | 'koding'
  | 'produktiviti';

export interface WorkflowStepDef {
  id: string;
  title: string;
  instruction: string;
}

export interface WorkflowTemplate {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  category: WorkflowCategory;
  steps: WorkflowStepDef[];
  createdAtMs: number;
  updatedAtMs: number;
}

export type PromptCategory =
  | 'kerja'
  | 'pemasaran'
  | 'kajian'
  | 'kod'
  | 'produktiviti';

export interface PromptTemplate {
  id: string;
  ownerId: string;
  title: string;
  category: PromptCategory;
  promptText: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PluginRecord {
  id: string;
  name: string;
  description: string;
  instruction: string;
  enabled: boolean;
  builtIn?: boolean;
  createdAtMs: number;
}

export interface SkillRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  instruction: string;
  starterPrompt: string;
  enabled: boolean;
  builtIn?: boolean;
  createdAtMs: number;
}

export type ProjectColor = 'emerald' | 'sky' | 'amber' | 'rose' | 'violet';

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  goal: string;
  instruction: string;
  color: ProjectColor;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AppNotificationKind = 'memory' | 'project' | 'push' | 'ai' | 'system';

export interface AppNotificationRecord {
  id: string;
  title: string;
  body: string;
  kind: AppNotificationKind;
  read: boolean;
  createdAtMs: number;
}

export interface NotificationPrefs {
  pushEnabled: boolean;
  notifyOnMemorySaved: boolean;
  notifyOnProjectEvent: boolean;
  notifyOnAiReply: boolean;
}


