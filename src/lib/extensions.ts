import {
  AppNotificationRecord,
  MemoryCategory,
  NotificationPrefs,
  PluginRecord,
  ProjectRecord,
  SkillRecord,
} from '../types';

export const EXTENSIONS_STORAGE_KEY = 'imran_ai_extensions_v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  pushEnabled: true,
  notifyOnMemorySaved: true,
  notifyOnProjectEvent: true,
  notifyOnAiReply: false,
};

export const DEFAULT_PLUGINS: PluginRecord[] = [
  {
    id: 'plug-web-live',
    name: 'Carian Web Masa Nyata',
    description: 'Bantu semak fakta terkini, berita, dan rujukan pautan semasa secara langsung.',
    instruction:
      'Gunakan hasil carian web masa nyata apabila soalan memerlukan fakta terkini, harga, berita, atau maklumat semasa.',
    enabled: true,
    builtIn: true,
    createdAtMs: 1700000000001,
  },
  {
    id: 'plug-code-files',
    name: 'Penjana Kod & Fail',
    description: 'Sediakan blok fail lengkap sedia muat turun (.py, .html, .js, .sh, .csv, .md).',
    instruction:
      'Apabila pengguna meminta kod, skrip, atau fail, sentiasa bungkus dalam blok kod berpagar lengkap dengan format bahasa:nama_fail.ext.',
    enabled: true,
    builtIn: true,
    createdAtMs: 1700000000002,
  },
  {
    id: 'plug-smart-calc',
    name: 'Kalkulator & Analisis Pintar',
    description: 'Tunjukkan langkah pengiraan matematik, bajet, diskaun, dan penukaran unit dengan jelas.',
    instruction:
      'Untuk sebarang pengiraan atau soalan kewangan/matematik, paparkan formula ringkas, langkah kiraan bernombor, dan jawapan akhir yang ditebalkan.',
    enabled: true,
    builtIn: true,
    createdAtMs: 1700000000003,
  },
  {
    id: 'plug-translator',
    name: 'Penterjemah BM ↔ EN',
    description: 'Terjemahan semula jadi Bahasa Melayu dan Inggeris beserta nada formal atau santai.',
    instruction:
      'Apabila diminta menterjemah teks, berikan hasil terjemahan yang tepat serta semula jadi, dan sertakan satu alternatif nada ringkas jika berguna.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000004,
  },
  {
    id: 'plug-doc-summary',
    name: 'Ringkasan Dokumen Pantas',
    description: 'Ringkaskan teks panjang atau lampiran kepada isi penting, tindakan, dan kesimpulan.',
    instruction:
      'Apabila merumuskan teks panjang, susun mengikut bahagian Ringkasan Ringkas, Poin Utama, dan Langkah Seterusnya.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000005,
  },
  {
    id: 'plug-reminder',
    name: 'Pengurus Peringatan & Jadual',
    description: 'Format tugasan harian, senarai semak, dan peringatan berjadual secara kemas.',
    instruction:
      'Apabila pengguna menyebut jadual, tugasan, atau peringatan, susun dalam bentuk senarai semak jelas dengan keutamaan dan cadangan masa.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000006,
  },
];

export const DEFAULT_SKILLS: SkillRecord[] = [
  {
    id: 'skill-email',
    name: 'Penulis E-mel Rasmi',
    category: 'Komunikasi',
    description: 'Karang e-mel profesional Bahasa Melayu atau Inggeris dengan subjek dan penutup kemas.',
    instruction: 'Bertindak sebagai penulis komunikasi korporat yang jelas, sopan, dan padat.',
    starterPrompt:
      'Bantu saya karang e-mel rasmi yang kemas dan sopan. Tanya tujuan, penerima, dan isi penting jika perlu.',
    enabled: true,
    builtIn: true,
    createdAtMs: 1700000000011,
  },
  {
    id: 'skill-coder',
    name: 'Jurulatih Koding',
    category: 'Teknologi',
    description: 'Bina kod bersih, terangkan ralat langkah demi langkah, dan cadangkan pembaikan terbaik.',
    instruction: 'Berikan penyelesaian kod yang bersih, selamat, dan mudah difahami oleh pembangun semua tahap.',
    starterPrompt:
      'Bertindak sebagai jurulatih koding saya. Bantu saya bina atau semak kod dengan penerangan mudah dan contoh lengkap.',
    enabled: true,
    builtIn: true,
    createdAtMs: 1700000000012,
  },
  {
    id: 'skill-seo',
    name: 'Pakar SEO & Konten',
    category: 'Pemasaran',
    description: 'Cipta tajuk menarik, penerangan meta, skrip video pendek, dan kata kunci berimpak tinggi.',
    instruction: 'Fokus pada keterbacaan, tajuk yang memikat, kata kunci relevan, dan seruan tindakan jelas.',
    starterPrompt:
      'Bantu saya rancang kandungan SEO atau skrip media sosial yang menarik dengan tajuk dan kata kunci terbaik.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000013,
  },
  {
    id: 'skill-business',
    name: 'Perancang Bisnes',
    category: 'Strategi',
    description: 'Rangka idea perniagaan, strategi harga, bajet asas, dan pelan pemasaran 30 hari.',
    instruction: 'Fikir secara praktikal untuk pasaran Malaysia/Asia Tenggara dengan contoh angka yang realistik.',
    starterPrompt:
      'Bantu saya rangka pelan bisnes praktikal lengkap dengan sasaran pelanggan, strategi harga, dan langkah mula 30 hari.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000014,
  },
  {
    id: 'skill-analyst',
    name: 'Penganalisis Data',
    category: 'Analisis',
    description: 'Tafsir jadual, KPI, trend jualan, serta cadangkan keputusan berasaskan data.',
    instruction: 'Kenal pasti corak, anomali, perbandingan utama, dan cadangan tindakan boleh laksana.',
    starterPrompt:
      'Saya mahu analisis data atau KPI. Terangkan format terbaik untuk saya kongsikan data supaya kita boleh buat rumusan tepat.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000015,
  },
  {
    id: 'skill-tutor-bm',
    name: 'Guru Bahasa Melayu',
    category: 'Pendidikan',
    description: 'Semak tatabahasa, ejaan, karangan, dan peribahasa mengikut gaya bahasa yang betul.',
    instruction: 'Perbetulkan kesalahan ejaan/tatabahasa dengan sopan dan jelaskan sebab pembetulan secara ringkas.',
    starterPrompt:
      'Bertindak sebagai guru Bahasa Melayu. Bantu saya semak tatabahasa atau tulis karangan dengan gaya bahasa yang baik.',
    enabled: false,
    builtIn: true,
    createdAtMs: 1700000000016,
  },
];

export interface PersistedExtensionsState {
  plugins: PluginRecord[];
  skills: SkillRecord[];
  projects: ProjectRecord[];
  activeProjectId: string | null;
  notifications: AppNotificationRecord[];
  notificationPrefs: NotificationPrefs;
}

export function loadExtensionsState(): PersistedExtensionsState {
  try {
    const raw = localStorage.getItem(EXTENSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedExtensionsState>;
      const plugins =
        Array.isArray(parsed.plugins) && parsed.plugins.length > 0
          ? parsed.plugins
          : DEFAULT_PLUGINS;
      const skills =
        Array.isArray(parsed.skills) && parsed.skills.length > 0
          ? parsed.skills
          : DEFAULT_SKILLS;
      const projects = Array.isArray(parsed.projects) ? parsed.projects : [];
      const notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
      const notificationPrefs: NotificationPrefs = {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...(parsed.notificationPrefs || {}),
      };
      const activeProjectId =
        typeof parsed.activeProjectId === 'string' &&
        projects.some((p) => p.id === parsed.activeProjectId)
          ? parsed.activeProjectId
          : null;
      return { plugins, skills, projects, activeProjectId, notifications, notificationPrefs };
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    plugins: DEFAULT_PLUGINS,
    skills: DEFAULT_SKILLS,
    projects: [],
    activeProjectId: null,
    notifications: [
      {
        id: 'notif-welcome',
        title: 'Selamat Datang ke IMRAN AI',
        body: 'Memori automatik, Plugins, Skills, Projek, dan Push Notifikasi teks kini sedia digunakan.',
        kind: 'system',
        read: false,
        createdAtMs: Date.now(),
      },
    ],
    notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  };
}

export function saveExtensionsState(state: PersistedExtensionsState): void {
  try {
    localStorage.setItem(
      EXTENSIONS_STORAGE_KEY,
      JSON.stringify({
        ...state,
        notifications: state.notifications.slice(0, 60),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function guessMemoryCategory(text: string): MemoryCategory {
  const lower = text.toLowerCase();
  if (/(suka|minat|gemar|tak suka|tidak suka|lebih suka|favorit|prefer|like|love|hate)/.test(lower)) {
    return 'keutamaan';
  }
  if (/(gaya|bahasa|nada|ringkas|santai|formal|emoji|panjang|pendek|style|tone)/.test(lower)) {
    return 'gaya';
  }
  if (/(matlamat|target|misi|projek|belajar|kerja|impian|goal|plan|bisnes)/.test(lower)) {
    return 'matlamat';
  }
  return 'konteks';
}

export function detectExplicitMemoryIntent(
  rawText: string
): { category: MemoryCategory; content: string } | null {
  const text = rawText.trim();
  if (text.length < 6) return null;

  const patterns: RegExp[] = [
    /^(?:tolong\s+|sila\s+|hey\s+|hi\s+|imran[,\s]+)?(?:ingat|ingatkan)(?:\s+yang|\s+bahawa|\s+ni|\s+ini|:)?\s+(.+)/i,
    /^(?:tolong\s+|sila\s+)?jangan\s+lupa(?:\s+yang|\s+bahawa|:)?\s+(.+)/i,
    /^(?:tolong\s+|sila\s+)?simpan\s+(?:dalam|ke\s+dalam)\s+memori(?:\s+yang|\s+bahawa|:)?\s+(.+)/i,
    /^(?:please\s+)?remember(?:\s+that|:)?\s+(.+)/i,
    /^(?:please\s+)?don['’]?t\s+forget(?:\s+that|:)?\s+(.+)/i,
    /^(?:please\s+)?save\s+(?:this\s+)?to\s+memory(?:\s+that|:)?\s+(.+)/i,
    /(?:ingat\s+ya|ingat\s+tau|sila\s+ingat|tolong\s+ingat)(?:\s+yang|\s+bahawa|:)?\s+(.+)/i,
  ];

  for (const rx of patterns) {
    const match = text.match(rx);
    if (match && match[1]) {
      const cleaned = match[1]
        .replace(/[.!?\s]+$/, '')
        .replace(/\b(ye|ya|tau|ok|okay|plz|please)$/i, '')
        .trim();
      if (cleaned.length >= 3 && cleaned.length <= 280) {
        return {
          category: guessMemoryCategory(cleaned),
          content: cleaned,
        };
      }
    }
  }

  return null;
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendTextPushNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): Promise<{
  pushed: boolean;
  method: 'sw' | 'notification' | 'in-app';
  permission: NotificationPermission | 'unsupported';
}> {
  const permission = getNotificationPermissionState();
  if (permission !== 'granted') {
    return { pushed: false, method: 'in-app', permission };
  }

  const title = params.title.trim() || 'IMRAN AI';
  const body = params.body.trim();

  // Prefer Service Worker registration for reliable Android Chrome / PWA push notifications
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: params.tag || `imran-push-${Date.now()}`,
        });
        return { pushed: true, method: 'sw', permission };
      }
    } catch {
      // fall through to window Notification API
    }
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: params.tag || `imran-push-${Date.now()}`,
    });
    return { pushed: true, method: 'notification', permission };
  } catch {
    return { pushed: false, method: 'in-app', permission };
  }
}
