import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import http from 'http';
import dns from 'dns';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  type FunctionDeclaration,
  GoogleGenAI,
  type LiveServerMessage,
  Modality,
  Type,
} from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import {
  type ConnectorId,
  type OpenAiChatMessage,
  generateFreeStudioImage,
  generateOpenAiCompatibleText,
  getAutoTextCandidates,
  getConnectorRegistry,
  isPrivateOrReservedIp,
  isSafePublicUrl,
  streamOpenAiCompatibleChat,
  testConnectorConnection,
} from './server/connectors.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type AttachmentInput = {
  name: string;
  mimeType: string;
  data: string;
  kind: 'image' | 'audio' | 'document' | 'text';
};

type ChatHistoryMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type WebSearchItem = {
  title: string;
  url: string;
  snippet: string;
  source: string;
};

const ALLOWED_MODELS = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_TONES = new Set(['auto', 'santai', 'gembira', 'gelak', 'serius', 'sedih']);

function resolveTone(requested?: string): string {
  return requested && ALLOWED_TONES.has(requested) ? requested : 'auto';
}

function buildToneGuide(tone: string): string {
  switch (tone) {
    case 'santai':
      return `Gaya Emosi & Emoji (SANTAI):
- Gunakan gaya borak santai, mesra, sempoi dan semula jadi macam kawan baik yang bijak.
- Selitkan emoji santai yang kena dengan konteks (contoh: 😊 😎 👍 ☕ ✨ 🙌).`;
    case 'gembira':
      return `Gaya Emosi & Emoji (GEMBIRA):
- Balas dengan ceria, bersemangat, positif, dan penuh tenaga baik!
- Gunakan emoji gembira & meriah yang sesuai (contoh: 😄 🎉 🥳 ✨ 🌟 🤩).`;
    case 'gelak':
      return `Gaya Emosi & Emoji (GELAK / LAWAK):
- Balas secara kelakar, bersahaja, suka bergurau dan boleh gelak semula jadi (contoh: "Haha", "Adoi!", "Lawak betul tu!").
- Gunakan emoji ketawa yang hidup & sesuai (contoh: 😂 🤣 😆 😜 😅).`;
    case 'serius':
      return `Gaya Emosi & Emoji (SERIUS):
- Balas dengan nada serius, fokus, tenang, tepat, tegas dan profesional tanpa melawak.
- Gunakan emoji secara sederhana & relevan sahaja untuk penekanan (contoh: 🎯 📌 ✅ ⚖️).`;
    case 'sedih':
      return `Gaya Emosi & Emoji (SEDIH / EMPATI):
- Balas dengan nada lembut, memahami, penuh empati, ambil berat dan menenangkan hati pengguna.
- Gunakan emoji sedih/prihatin yang sesuai (contoh: 😢 😔 🫂 ❤️ 🌧️).`;
    default:
      return `Gaya Emosi & Emoji Pintar (AUTO):
- Sesuaikan nada emosi dan emoji secara semula jadi mengikut situasi & perasaan pengguna dalam mesej:
  • Jika pengguna bergurau / cerita kelakar → boleh gelak, santai & guna emoji lucu (😂 🤣 😆).
  • Jika pengguna gembira / berkongsi berita baik → tumpang gembira & bersemangat (😄 🎉 🥳 ✨).
  • Jika pengguna santai / berborak biasa → ramah, sempoi & mesra macam kawan (😊 😎 👍 ☕).
  • Jika pengguna sedih / kecewa / penat → lembut, simpati, ambil berat & beri sokongan (😢 😔 🫂 ❤️).
  • Jika soalan berat, rasmi, teknikal, atau kecemasan → serius, tepat, fokus & kemas (🎯 📌 ✅).
- Sentiasa gunakan emoji secara semula jadi dan hidup (bukan kaku macam robot), kecuali jika pengguna meminta teks rasmi tanpa emoji.`;
  }
}

function stripEmojisForSpeech(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\uFE0F\u200D]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveSpeechStyle(tone: string, rawText: string): string {
  const safeTone = resolveTone(tone);
  if (safeTone === 'gelak') return 'Playful, cheerful, lightly laughing, warm conversational voice';
  if (safeTone === 'gembira') return 'Happy, bright, enthusiastic, warm smiling voice';
  if (safeTone === 'serius') return 'Calm, serious, focused, clear authoritative voice';
  if (safeTone === 'sedih') return 'Soft, gentle, caring, empathetic comforting voice';
  if (safeTone === 'santai') return 'Relaxed, casual, friendly everyday conversational voice';

  if (/[😂🤣😆😜]|(\bhaha\b|\bwkwk\b|\bkelakar\b|\blawak\b)/i.test(rawText)) {
    return 'Playful, cheerful, lightly laughing, warm conversational voice';
  }
  if (/[😄🥳🎉🤩]/.test(rawText)) {
    return 'Happy, bright, enthusiastic, warm smiling voice';
  }
  if (/[😢😭😔💔🫂]/.test(rawText)) {
    return 'Soft, gentle, caring, empathetic comforting voice';
  }
  if (/[🎯⚖️📌]/.test(rawText)) {
    return 'Calm, serious, focused, clear professional voice';
  }
  return 'Clear, natural, warm, friendly assistant voice';
}

function resolveModel(requested?: string): string {
  if (requested && ALLOWED_MODELS.has(requested)) {
    return requested;
  }
  return 'gemini-3.5-flash-lite';
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('402') || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('free_limit')) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message: 'Penyambung AI sedang berehat seketika akibat had kadar sementara. Sila cuba lagi dalam beberapa saat.',
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Akses penyambung AI ditolak buat masa ini.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Model AI yang dipilih tidak ditemui atau tidak menyokong operasi ini.',
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: `Ralat perkhidmatan AI: ${raw}`,
  };
}

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeXmlTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!match) return '';
  return stripHtml(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
}

async function fetchGoogleNewsRss(queryText: string, lang: string): Promise<WebSearchItem[]> {
  try {
    const hl = lang === 'en' ? 'en' : 'ms';
    const gl = lang === 'en' ? 'US' : 'MY';
    const ceid = lang === 'en' ? 'US:en' : 'MY:ms';
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(queryText)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(3200),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const results: WebSearchItem[] = [];
    for (const item of items.slice(0, 5)) {
      const title = decodeXmlTag(item, 'title');
      const link = decodeXmlTag(item, 'link');
      const pubDate = decodeXmlTag(item, 'pubDate');
      const source = decodeXmlTag(item, 'source') || 'Berita Web';
      if (title && link) {
        results.push({
          title,
          url: link,
          snippet: pubDate ? `Diterbitkan: ${pubDate}` : title,
          source,
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchWikipediaSearch(queryText: string, lang: string): Promise<WebSearchItem[]> {
  const wikiHost = lang === 'en' ? 'en.wikipedia.org' : 'ms.wikipedia.org';
  const results: WebSearchItem[] = [];
  const hosts = wikiHost === 'ms.wikipedia.org' ? ['ms.wikipedia.org', 'en.wikipedia.org'] : ['en.wikipedia.org'];

  await Promise.all(
    hosts.map(async (host) => {
      try {
        const url = `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(queryText)}&format=json&srlimit=3`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(2800) });
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          query?: { search?: Array<{ title?: string; snippet?: string }> };
        };
        for (const item of json.query?.search ?? []) {
          if (item.title) {
            results.push({
              title: item.title,
              url: `https://${host}/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
              snippet: stripHtml(item.snippet || ''),
              source: host === 'ms.wikipedia.org' ? 'Wikipedia BM' : 'Wikipedia EN',
            });
          }
        }
      } catch {
        // ignore single source failure
      }
    })
  );
  return results.slice(0, 4);
}

async function fetchDuckDuckGoInstant(queryText: string): Promise<WebSearchItem[]> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(queryText)}&format=json&no_html=1&skip_disambig=1`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      AbstractSource?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
    };
    const items: WebSearchItem[] = [];
    if (data.AbstractText && data.AbstractURL) {
      items.push({
        title: data.Heading || queryText,
        url: data.AbstractURL,
        snippet: data.AbstractText,
        source: data.AbstractSource || 'DuckDuckGo',
      });
    }
    for (const rel of (data.RelatedTopics ?? []).slice(0, 2)) {
      if (rel.Text && rel.FirstURL) {
        items.push({
          title: rel.Text.slice(0, 80),
          url: rel.FirstURL,
          snippet: rel.Text,
          source: 'Web',
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    });
}

async function assertSafePublicHost(rawUrl: string): Promise<URL> {
  if (!isSafePublicUrl(rawUrl, false)) {
    throw new Error('URL tidak dibenarkan atau bukan alamat web awam yang sah.');
  }
  const parsed = new URL(rawUrl.trim());
  if (parsed.username || parsed.password) {
    throw new Error('URL dengan kelayakan terbina dalam tidak dibenarkan.');
  }
  const addresses = await dns.promises.lookup(parsed.hostname, { all: true });
  if (!addresses.length) {
    throw new Error('Domain tidak dapat diselesaikan.');
  }
  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error('Akses ke alamat rangkaian dalaman/peribadi disekat.');
    }
  }
  return parsed;
}

async function safeFetchPublicPage(
  rawUrl: string,
  maxRedirects = 3,
  maxBytes = 1_500_000
): Promise<{ finalUrl: string; statusCode: number; contentType: string; text: string }> {
  let currentUrl = rawUrl.trim();
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validated = await assertSafePublicHost(currentUrl);
    const resp = await fetch(validated.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ImranAiWebBrowser/2.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'ms-MY,ms;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location || hop === maxRedirects) {
        throw new Error('Terlalu banyak lencongan URL.');
      }
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    const contentType = (resp.headers.get('content-type') || 'text/html').toLowerCase();
    const isReadable =
      contentType.includes('text/') ||
      contentType.includes('html') ||
      contentType.includes('xml') ||
      contentType.includes('json');
    if (!isReadable) {
      throw new Error(`Jenis kandungan tidak disokong untuk paparan bacaan (${contentType}).`);
    }

    const reader = resp.body?.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    if (reader) {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            chunks.push(value.subarray(0, value.byteLength - (totalBytes - maxBytes)));
            await reader.cancel().catch(() => undefined);
            break;
          }
          chunks.push(value);
        }
      }
    }
    const merged = new Uint8Array(Math.min(totalBytes, maxBytes));
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    return {
      finalUrl: validated.toString(),
      statusCode: resp.status,
      contentType,
      text: decoded,
    };
  }
  throw new Error('Gagal mencapai laman web yang diminta.');
}

function extractReadablePageData(rawHtml: string, finalUrl: string, contentType: string) {
  const parsedBase = new URL(finalUrl);
  if (contentType.includes('application/json') || contentType.includes('text/plain')) {
    const clean = rawHtml.trim().slice(0, 14000);
    return {
      title: parsedBase.hostname,
      description: `Kandungan langsung daripada ${parsedBase.hostname}`,
      hostname: parsedBase.hostname,
      paragraphs: clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).slice(0, 60),
      links: [] as Array<{ label: string; url: string }>,
    };
  }

  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(stripHtml(titleMatch[1])).slice(0, 180) : parsedBase.hostname;

  const metaDescMatch =
    rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i) ||
    rawHtml.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i) ||
    rawHtml.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i);
  const description = metaDescMatch
    ? decodeHtmlEntities(stripHtml(metaDescMatch[1])).slice(0, 320)
    : '';

  // Ekstrak pautan awam yang sah sahaja untuk navigasi klik dalam pelayar
  const links: Array<{ label: string; url: string }> = [];
  const seenLinks = new Set<string>();
  const linkRegex = /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(rawHtml)) !== null && links.length < 24) {
    try {
      const resolved = new URL(decodeHtmlEntities(linkMatch[1].trim()), finalUrl).toString();
      if (!isSafePublicUrl(resolved, false) || seenLinks.has(resolved)) continue;
      const label = decodeHtmlEntities(stripHtml(linkMatch[2])).trim().slice(0, 90);
      if (label.length < 3) continue;
      seenLinks.add(resolved);
      links.push({ label, url: resolved });
    } catch {
      // skip invalid href
    }
  }

  // Buang skrip, gaya, SVG & iframe sebelum menukar blok teks menjadi perenggan selamat
  const sanitized = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|h5|h6|tr|section|article|br)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n');

  const rawLines = sanitized
    .split(/\n{2,}/)
    .map((chunk) => decodeHtmlEntities(stripHtml(chunk)))
    .map((chunk) => chunk.replace(/\s+/g, ' ').trim())
    .filter((chunk) => chunk.length >= 20);

  const paragraphs: string[] = [];
  let charBudget = 0;
  for (const p of rawLines) {
    if (charBudget >= 14000) break;
    const clipped = p.slice(0, 1200);
    if (!paragraphs.includes(clipped)) {
      paragraphs.push(clipped);
      charBudget += clipped.length;
    }
  }

  return {
    title: title || parsedBase.hostname,
    description,
    hostname: parsedBase.hostname,
    paragraphs,
    links,
  };
}

function shouldAutoBrowseWeb(prompt: string): boolean {
  if (/https?:\/\/[^\s)>\]]+/i.test(prompt)) return true;
  if (/\b(?:[a-z0-9-]+\.)+(?:com|my|org|net|gov|edu|io|ai|co)(?:\.[a-z]{2})?\b/i.test(prompt)) {
    return true;
  }
  const lower = prompt.toLowerCase();
  return /\b(terkini|hari ini|sekarang|semalam|minggu ini|bulan ini|terbaru|berita|cuaca|ramalan cuaca|harga|emas|ringgit|dolar|saham|kripto|crypto|bitcoin|skor|bola|perlawanan|siapa menang|jadual|info semasa|latest|today|right now|news|weather|price|stock|score|update|live|cari di web|cari online|layari|buka web|laman web|cek web|search|browse|website)\b/i.test(
    lower
  );
}

async function fetchPageUrlsFromPrompt(prompt: string): Promise<WebSearchItem[]> {
  const urls = prompt.match(/https?:\/\/[^\s)>\]]+/gi) || [];
  const bareDomains =
    urls.length === 0
      ? (prompt.match(/\b(?:[a-z0-9-]+\.)+(?:com|my|org|net|gov|edu|io|ai)\b/gi) || []).map(
          (d) => `https://${d}`
        )
      : [];
  const targets = Array.from(new Set([...urls, ...bareDomains])).slice(0, 2);
  if (targets.length === 0) return [];
  const items: WebSearchItem[] = [];

  await Promise.all(
    targets.map(async (u) => {
      try {
        const fetched = await safeFetchPublicPage(u, 2, 700_000);
        const extracted = extractReadablePageData(fetched.text, fetched.finalUrl, fetched.contentType);
        items.push({
          title: extracted.title,
          url: fetched.finalUrl,
          snippet: extracted.paragraphs.join(' ').slice(0, 2800) || extracted.description,
          source: extracted.hostname,
        });
      } catch {
        // ignore unreachable or blocked url
      }
    })
  );
  return items;
}

async function performLiveWebSearch(queryText: string, lang: string): Promise<WebSearchItem[]> {
  const cleanQuery = queryText.replace(/https?:\/\/[^\s]+/g, '').trim().slice(0, 180) || queryText.slice(0, 180);
  const [urlPages, news, wiki, ddg] = await Promise.all([
    fetchPageUrlsFromPrompt(queryText),
    fetchGoogleNewsRss(cleanQuery, lang),
    fetchWikipediaSearch(cleanQuery, lang),
    fetchDuckDuckGoInstant(cleanQuery),
  ]);

  const seen = new Set<string>();
  const combined: WebSearchItem[] = [];
  for (const item of [...urlPages, ...ddg, ...news, ...wiki]) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      combined.push(item);
    }
  }
  return combined.slice(0, 10);
}

const INTERACTIVE_UI_GUIDE = `
Keupayaan Interaktif Dalam Chat (Fasa 3–5):

1) SISTEM PILIHAN JAWAPAN INTERAKTIF (\`\`\`imran-select):
Apabila anda memberikan KUIS, SOALAN OBJEKTIF, LATIHAN (akademik, sains, matematik, bahasa, agama, pengetahuan am), TINJAUAN, atau SOALAN YANG MEMERLUKAN PENGGUNA MEMILIH JAWAPAN:
- Tentukan secara pintar sama ada soalan itu:
  - "single" (satu jawapan sahaja) atau "multiple" (banyak jawapan / boleh pilih lebih daripada satu).
  - "quiz" (ada jawapan betul & salah untuk disemak) atau "question" (tinjauan / pilihan pengguna tanpa betul-salah).
- JANGAN paksa blok ini pada perbualan biasa yang hanya perlukan jawapan teks biasa.
- Sertakan SATU blok JSON sah di penghujung jawapan:
\`\`\`imran-select
{
  "kind": "quiz",
  "selectionType": "single",
  "topic": "Pengetahuan Am",
  "question": "Apakah ibu negara Malaysia?",
  "options": [
    { "id": "a", "letter": "A", "label": "Johor Bahru" },
    { "id": "b", "letter": "B", "label": "Kuala Lumpur" },
    { "id": "c", "letter": "C", "label": "Ipoh" },
    { "id": "d", "letter": "D", "label": "Melaka" }
  ],
  "correctIds": ["b"],
  "explanation": "Kuala Lumpur ialah ibu negara rasmi Malaysia."
}
\`\`\`
Untuk soalan berbilang jawapan ("selectionType": "multiple"), senaraikan semua ID jawapan betul dalam "correctIds" (contoh: ["a", "c"]). Untuk tinjauan/soalan biasa ("kind": "question"), jangan letak "correctIds".

2) PENJANAAN GAMBAR TERUS DALAM CHAT ([[IMRAN_IMAGE: ...]]):
Apabila pengguna meminta anda membuat, melukis, menjana, atau menghantar gambar (contoh: "buat gambar kucing angkasawan", "lukis pemandangan kampung", "bagi gambar anime", atau apabila pengguna berbual tentang sesuatu yang sangat sesuai ditunjukkan gambar dahulu seperti watak anime atau ilustrasi):
- Letakkan SATU baris khas pada BARIS PALING PERTAMA jawapan anda sebelum sebarang teks lain:
[[IMRAN_IMAGE: detailed vivid English visual prompt describing the exact image or anime illustration, high quality]]
- Selepas baris itu, barulah tulis mesej penerangan anda kepada pengguna seperti biasa.

3) KAWALAN CIRI TELEFON & APLIKASI (\`\`\`imran-device-action):
Apabila pengguna meminta untuk membuka atau mematikan lampu suluh (flashlight), membuka Bluetooth, Wi-Fi, Lokasi/GPS, Data Mudah Alih, Mod Pesawat, Bunyi, Paparan, Bateri, Tetapan Telefon/Pembantu Lalai, membuka aplikasi telefon (WhatsApp, YouTube, Maps, Waze, Spotify, TikTok, Telegram, Instagram, Facebook, Gmail, Kamera, Jam, Kalkulator, Kalendar, Chrome), membuat panggilan, menghantar SMS/emel, atau membuka penunjuk jalan, balas dengan mesra dan sertakan blok JSON ini:
\`\`\`imran-device-action
{
  "action": "flashlight_on",
  "label": "Hidupkan Lampu Suluh",
  "appName": "Lampu Suluh",
  "settingKey": "general",
  "target": "",
  "note": "Tekan butang di bawah untuk melaksanakan tindakan terus pada peranti."
}
\`\`\`
Nilai "action" yang sah: "flashlight_on", "flashlight_off", "bluetooth", "open_settings", "open_app", "dial", "sms", "email", "maps", "open_url", "open_assistant", "share_screen".
Jika "action" ialah "open_settings", gunakan "settingKey": "bluetooth" | "wifi" | "location" | "mobile_data" | "hotspot" | "airplane" | "sound" | "display" | "battery" | "storage" | "notifications" | "security" | "nfc" | "date" | "language" | "assistant" | "apps" | "general".

4) KAD UI INTERAKTIF TAMBAHAN (\`\`\`imran-ui):
Jika sesuai untuk senarai semak tugasan ("checklist"), panduan berlangkah ("steps"), perbandingan pilihan ("comparison"), atau pratonton web HTML ("html-preview"), anda boleh sertakan satu blok \`\`\`imran-ui di hujung jawapan.
Pastikan semua JSON sah tanpa koma hujung.`;

function buildSystemInstruction(params: {
  mode?: string;
  preferredLanguage?: string;
  memories?: Array<{ category: string; content: string }>;
  interactiveMode?: boolean;
  tone?: string;
  activePlugins?: Array<{ name: string; instruction: string }>;
  activeSkills?: Array<{ name: string; instruction: string }>;
  activeProject?: { name: string; goal?: string; instruction?: string } | null;
}): string {
  const todayStr = new Date().toLocaleDateString('ms-MY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const langRule =
    params.preferredLanguage === 'en'
      ? 'Respond in clear, natural English unless the user explicitly writes in Bahasa Melayu or asks for another language.'
      : 'Sentiasa jawab dalam Bahasa Melayu yang kemas, profesional, mesra, tepat, dan pantas difahami, kecuali jika pengguna menulis dalam bahasa lain atau meminta terjemahan.';

  const memoryBlock =
    params.memories && params.memories.length > 0
      ? `\n\nMemori Peribadi Pengguna (gunakan sebagai konteks secara semula jadi jika relevan):\n${params.memories
          .slice(0, 20)
          .map((m) => `- [${m.category}] ${m.content}`)
          .join('\n')}`
      : '';

  const autoMemoryGuide = `\n\nMemori Ingatan Masa Panjang Automatik:
- Apabila pengguna secara eksplisit meminta anda mengingati fakta peribadi, keutamaan, gaya, atau matlamat (contoh: "ingat yang nama saya Ali", "tolong ingat...", "jangan lupa...", "remember that..."), letakkan SATU tag di baris paling awal jawapan dalam format tepat:
  [[IMRAN_MEMORY: kategori | fakta ringkas yang perlu diingat]]
  di mana \`kategori\` mestilah salah satu: \`keutamaan\`, \`konteks\`, \`gaya\`, atau \`matlamat\`.
- Selepas tag itu, sahkan dengan mesra dalam jawapan bahawa maklumat tersebut telah disimpan ke memori jangka panjang. Jangan letak tag ini untuk soalan biasa yang tidak meminta diingati.`;

  const pluginsBlock =
    params.activePlugins && params.activePlugins.length > 0
      ? `\n\nPlugin Aktif (ikuti arahan plugin berikut):\n${params.activePlugins
          .slice(0, 8)
          .map((p) => `- **${p.name}**: ${p.instruction}`)
          .join('\n')}`
      : '';

  const skillsBlock =
    params.activeSkills && params.activeSkills.length > 0
      ? `\n\nSkill Aktif:\n${params.activeSkills
          .slice(0, 6)
          .map((s) => `- **${s.name}**: ${s.instruction}`)
          .join('\n')}`
      : '';

  const projectBlock = params.activeProject?.name
    ? `\n\nKonteks Projek Aktif: **${params.activeProject.name}**${
        params.activeProject.goal ? `\nMatlamat Projek: ${params.activeProject.goal}` : ''
      }${
        params.activeProject.instruction
          ? `\nArahan Khusus Projek: ${params.activeProject.instruction}`
          : ''
      }`
    : '';

  const interactiveRule =
    params.interactiveMode !== false
      ? `\n\n${INTERACTIVE_UI_GUIDE}`
      : '';

  let modeInstruction = '';
  switch (params.mode) {
    case 'research':
      modeInstruction =
        '\n\nMod Penyelidikan: Susun jawapan dengan struktur analisis mendalam (Ringkasan Eksekutif, Dapatan Utama, dan Kesimpulan). Rujuk hasil carian web yang dibekalkan dengan tepat tanpa mereka pautan palsu.';
      break;
    case 'learning':
      modeInstruction = `\n\nMod Pembelajaran Berpandu: Bertindak sebagai Tutor AI yang sabar dan jelas dengan penerangan langkah demi langkah.
Jika pengguna meminta kuiz, latihan, atau soalan ujian, sertakan SATU blok JSON khas di penghujung jawapan menggunakan format tepat ini supaya antara muka boleh memaparkan kuiz interaktif dalam chat:
\`\`\`imran-quiz
{
  "topic": "Tajuk Kuiz",
  "level": "Asas / Pertengahan / Lanjutan",
  "questions": [
    {
      "id": "q1",
      "question": "Soalan...",
      "type": "mcq",
      "options": ["Pilihan A", "Pilihan B", "Pilihan C", "Pilihan D"],
      "correctIndex": 0,
      "explanation": "Penerangan ringkas mengapa jawapan ini betul."
    }
  ]
}
\`\`\`
Pastikan JSON sah tanpa koma berlebihan.`;
      break;
    case 'game':
      modeInstruction = `\n\nMod Permainan Dalam Chat: Bertindak sebagai Pengendali Permainan (Game Master) untuk permainan misteri detektif, pengembaraan bercabang, atau teka-teki interaktif.
Pada setiap pusingan permainan, berikan narasi cerita yang menarik dan sertakan SATU blok JSON khas di penghujung jawapan menggunakan format tepat ini supaya pengguna boleh menekan butang pilihan terus dalam chat:
\`\`\`imran-game
{
  "title": "Tajuk Permainan",
  "level": 1,
  "scoreDelta": 10,
  "status": "playing",
  "choices": [
    { "id": "c1", "label": "Pilihan tindakan 1" },
    { "id": "c2", "label": "Pilihan tindakan 2" },
    { "id": "c3", "label": "Pilihan tindakan 3" }
  ]
}
\`\`\`
Nilai "status" boleh menjadi "playing", "won", atau "lost". Pastikan JSON sah.`;
      break;
    default:
      modeInstruction =
        '\n\nMod Pembantu Utama: Berikan jawapan yang terus kepada maksud, tersusun dengan Markdown kemas (tajuk ringkas, senarai, dan blok kod jika berkaitan).';
      break;
  }

  const toneGuide = buildToneGuide(resolveTone(params.tone));

  const fileCreationGuide = `\n\nKeupayaan Cipta Fail, Kod, Skrip & Gambar:
- Apabila pengguna meminta anda mencipta **fail**, **kod**, **skrip**, **dokumen**, **templat**, **data CSV/JSON**, **laman HTML**, atau **program** (contoh: "buat file...", "buat script...", "buat code...", "tulis skrip python..."), sentiasa berikan kandungan LENGKAP & sedia dimuat turun dalam blok kod berpagar dengan nama fail tepat selepas bahasa menggunakan format \`bahasa:nama_fail.ext\` — contoh:
  - \`\`\`python:skrip_pengira.py
  - \`\`\`html:laman_utama.html
  - \`\`\`bash:backup_fail.sh
  - \`\`\`javascript:app.js
  - \`\`\`csv:data_jualan.csv
  - \`\`\`json:konfigurasi.json
  - \`\`\`text:nota_lengkap.txt
  - \`\`\`markdown:dokumen.md
- Apabila pengguna meminta anda mencipta/melukis **gambar** atau **imej** (contoh: "buat gambar rumah", "lukis kucing"), sistem akan menjana imej terus dalam chat secara automatik — sertakan satu penerangan ringkas & ceria tentang gambar tersebut tanpa mengatakan anda tidak boleh menjana gambar.
- Sentiasa berikan jawapan sebenar yang jelas dan lengkap — jangan sekali-kali memulangkan jawapan kosong.`;

  return `Anda ialah IMRAN AI Assistant, pembantu kecerdasan buatan serba lengkap yang pintar, jujur, pantas, ekspresif dan selamat.
Tarikh semasa: ${todayStr}.
${langRule}

${toneGuide}${modeInstruction}${fileCreationGuide}${autoMemoryGuide}${pluginsBlock}${skillsBlock}${projectBlock}${interactiveRule}${memoryBlock}`;
}

function buildConversationInput(
  history: ChatHistoryMessage[],
  latestText: string,
  attachments: AttachmentInput[],
  webResults: WebSearchItem[]
) {
  const turns: Array<Record<string, unknown>> = [];

  for (const msg of history.slice(-14)) {
    if (!msg.content.trim()) continue;
    if (msg.role === 'user') {
      turns.push({
        type: 'user_input',
        content: [{ type: 'text', text: msg.content }],
      });
    } else {
      turns.push({
        type: 'model_output',
        content: [{ type: 'text', text: msg.content }],
      });
    }
  }

  const latestContent: Array<Record<string, unknown>> = [];
  let augmentedText = latestText;

  if (webResults.length > 0) {
    const webContext = webResults
      .map(
        (w, i) =>
          `[${i + 1}] ${w.title} (${w.source})\nURL: ${w.url}\nMaklumat: ${w.snippet}`
      )
      .join('\n\n');
    augmentedText += `\n\n[Konteks Carian Web Masa Nyata]\n${webContext}\n\nGunakan maklumat carian web di atas jika relevan untuk menjawab soalan pengguna dengan fakta terkini dan tepat.`;
  }

  for (const att of attachments.slice(0, 5)) {
    if (att.kind === 'image') {
      latestContent.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === 'audio') {
      latestContent.push({
        type: 'audio',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === 'document') {
      latestContent.push({
        type: 'document',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === 'text') {
      augmentedText += `\n\n[Lampiran Fail: ${att.name}]\n\`\`\`\n${att.data.slice(0, 16000)}\n\`\`\``;
    }
  }

  latestContent.push({
    type: 'text',
    text: augmentedText.trim() || 'Sila analisis lampiran yang diberikan.',
  });

  turns.push({
    type: 'user_input',
    content: latestContent,
  });

  return turns;
}

async function generateFollowUpSuggestions(
  userPrompt: string,
  assistantReply: string,
  preferredLanguage?: string
): Promise<string[]> {
  try {
    const lang = preferredLanguage === 'en' ? 'English' : 'Bahasa Melayu';
    const callPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Berdasarkan perbualan ini:\nPengguna: ${userPrompt.slice(0, 350)}\nPembantu: ${assistantReply.slice(0, 650)}\n\nJana tepat 3 cadangan soalan susulan yang pendek (maksimum 8 patah perkataan setiap satu) dalam ${lang}.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['suggestions'],
        },
      },
    });
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
    const res = await Promise.race([callPromise, timeoutPromise]);
    if (!res) return [];

    const parsed = JSON.parse(res.output_text || '{}');
    if (Array.isArray(parsed.suggestions)) {
      return parsed.suggestions
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 3);
    }
  } catch {
    // Non-critical enhancement
  }
  return [];
}

function extractJsonFromText<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const slice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
  return JSON.parse(slice) as T;
}

async function runTextWithAutoFallback(params: {
  connector?: ConnectorId;
  model?: string;
  systemInstruction: string;
  prompt: string;
}): Promise<string> {
  const requested = params.connector || 'auto';
  const candidates: Array<{ connectorId: Exclude<ConnectorId, 'auto'>; model?: string }> =
    requested === 'auto'
      ? getAutoTextCandidates()
      : [{ connectorId: requested, model: params.model }, ...getAutoTextCandidates().filter((c) => c.connectorId !== requested)];

  let lastErr: unknown;
  for (const cand of candidates) {
    try {
      if (cand.connectorId === 'gemini') {
        if (!process.env.GEMINI_API_KEY?.trim()) continue;
        const interaction = await ai.interactions.create({
          model: resolveModel(cand.model || params.model),
          input: params.prompt,
          system_instruction: params.systemInstruction,
          store: false,
        });
        if (interaction.output_text) return interaction.output_text;
      } else {
        const out = await generateOpenAiCompatibleText({
          connectorId: cand.connectorId,
          model: cand.model,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
        });
        if (out.trim()) return out;
      }
    } catch (err) {
      lastErr = err;
      if (requested !== 'auto' && requested !== 'gemini') {
        throw err;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Semua penyambung AI sibuk buat sementara.');
}

function detectChatImageIntent(rawMessage: string): { wantsImage: boolean; prompt: string; style: string } {
  const clean = rawMessage.trim();
  const lower = clean.toLowerCase();
  const explicitMatch =
    /\b(buat(?:kan)?|cipta(?:kan)?|lukis(?:kan)?|jana(?:kan)?|hasil(?:kan)?|bina(?:kan)?|reka(?:kan)?|bagi|hantar|tunjuk(?:kan)?|papar(?:kan)?|nak|mahu|generate|create|draw|make|paint|render|design|send|show)\s+(?:lah\s+|saya\s+|aku\s+|kita\s+)?(?:satu\s+|sebuah\s+|sekeping\s+|a\s+|an\s+)?(gambar|imej|ilustrasi|foto|lukisan|poster|wallpaper|avatar|ikon|logo|lakaran|kartun|anime|image|picture|photo|illustration|drawing|art|artwork)\b/i.test(
      lower
    ) ||
    /^(gambar|imej|lukis(?:kan)?|gambarkan|anime|foto|poster|wallpaper)\s+\S+/i.test(lower);

  if (!explicitMatch) {
    return { wantsImage: false, prompt: '', style: 'Kualiti Tinggi & Terperinci' };
  }

  const isAnime = /\b(anime|manga|chibi|waifu|otaku|studio ghibli)\b/i.test(lower);
  const style = isAnime ? 'Vibrant Modern Anime Illustration' : 'Cinematic High-Detail Digital Art';
  const stripped = clean
    .replace(/^(sila\s+|tolong\s+|boleh\s+|awak\s+|ai\s+|imran\s+ai\s+|imran\s+)/i, '')
    .replace(/^(buat(?:kan)?|cipta(?:kan)?|lukis(?:kan)?|jana(?:kan)?|hasil(?:kan)?|bina(?:kan)?|reka(?:kan)?|nak|mahu|bagi|hantar|tunjuk(?:kan)?|generate|create|draw|make|paint|render)\s+(?:lah\s+|saya\s+|aku\s+)?(?:satu\s+|sebuah\s+|sekeping\s+|a\s+|an\s+)?(gambar|imej|ilustrasi|foto|lukisan|poster|image|picture|photo|illustration|drawing|art)\s*(tentang|of|about|untuk)?\s*/i, '')
    .trim();

  const subject = stripped || clean;

  return {
    wantsImage: true,
    prompt: isAnime
      ? `Anime style illustration of ${subject}, expressive character art, crisp linework, vibrant lighting`
      : `${subject}, crisp photorealistic high quality detailed image`,
    style,
  };
}

function buildFallbackChatSvgDataUrl(title: string): string {
  const lower = title.toLowerCase();
  const safeTitle = title
    .replace(/[<>&"']/g, ' ')
    .trim()
    .slice(0, 64);

  if (/\b(rumah|banglo|house|home|villa|kotej|pondok|bangunan)\b/i.test(lower)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512" viewBox="0 0 768 512">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#E0F2FE"/>
    </linearGradient>
    <linearGradient id="grass" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#15803D"/>
    </linearGradient>
  </defs>
  <rect width="768" height="350" fill="url(#sky)"/>
  <circle cx="645" cy="92" r="44" fill="#FDE047"/>
  <g fill="#FFFFFF" opacity="0.9">
    <ellipse cx="160" cy="98" rx="48" ry="20"/>
    <ellipse cx="195" cy="86" rx="34" ry="18"/>
    <ellipse cx="465" cy="78" rx="42" ry="16"/>
    <ellipse cx="496" cy="70" rx="28" ry="14"/>
  </g>
  <rect y="338" width="768" height="174" fill="url(#grass)"/>
  <path d="M350 512 L370 398 L412 398 L442 512 Z" fill="#D6D3D1"/>
  <rect x="242" y="246" width="284" height="162" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="4"/>
  <polygon points="214,254 384,126 554,254" fill="#B91C1C" stroke="#7F1D1D" stroke-width="4"/>
  <rect x="456" y="148" width="34" height="62" fill="#9A3412"/>
  <rect x="358" y="314" width="60" height="94" rx="5" fill="#78350F" stroke="#451A03" stroke-width="3"/>
  <circle cx="406" cy="364" r="4.5" fill="#FACC15"/>
  <rect x="272" y="286" width="58" height="54" rx="4" fill="#BAE6FD" stroke="#0369A1" stroke-width="3"/>
  <line x1="301" y1="286" x2="301" y2="340" stroke="#0369A1" stroke-width="2.5"/>
  <line x1="272" y1="313" x2="330" y2="313" stroke="#0369A1" stroke-width="2.5"/>
  <rect x="444" y="286" width="58" height="54" rx="4" fill="#BAE6FD" stroke="#0369A1" stroke-width="3"/>
  <line x1="473" y1="286" x2="473" y2="340" stroke="#0369A1" stroke-width="2.5"/>
  <line x1="444" y1="313" x2="502" y2="313" stroke="#0369A1" stroke-width="2.5"/>
  <rect x="128" y="294" width="24" height="106" fill="#713F12"/>
  <circle cx="140" cy="264" r="48" fill="#16A34A"/>
  <circle cx="116" cy="284" r="32" fill="#22C55E"/>
  <circle cx="164" cy="282" r="30" fill="#15803D"/>
  <rect x="614" y="302" width="22" height="96" fill="#713F12"/>
  <circle cx="625" cy="274" r="42" fill="#16A34A"/>
  <circle cx="648" cy="286" r="28" fill="#22C55E"/>
  <rect x="200" y="454" width="368" height="36" rx="18" fill="#0F172A" opacity="0.68"/>
  <text x="384" y="477" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${safeTitle || 'Ilustrasi Rumah IMRAN AI'}</text>
</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  }

  if (/\b(kereta|car|kenderaan|lori|bas|motor)\b/i.test(lower)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512" viewBox="0 0 768 512">
  <rect width="768" height="350" fill="#0EA5E9"/>
  <rect y="350" width="768" height="162" fill="#334155"/>
  <line x1="0" y1="430" x2="768" y2="430" stroke="#FACC15" stroke-width="6" stroke-dasharray="42 28"/>
  <circle cx="640" cy="95" r="40" fill="#FDE047"/>
  <path d="M170 342 L225 256 C240 236 266 226 296 226 L486 226 C520 226 544 242 562 272 L606 310 C622 318 628 334 624 352 L166 352 Z" fill="#EF4444" stroke="#991B1B" stroke-width="4"/>
  <path d="M254 246 L380 246 L380 296 L220 296 Z" fill="#BAE6FD"/>
  <path d="M398 246 L482 246 C502 246 516 254 532 278 L544 296 L398 296 Z" fill="#BAE6FD"/>
  <circle cx="268" cy="356" r="48" fill="#0F172A"/>
  <circle cx="268" cy="356" r="24" fill="#CBD5E1"/>
  <circle cx="516" cy="356" r="48" fill="#0F172A"/>
  <circle cx="516" cy="356" r="24" fill="#CBD5E1"/>
  <rect x="200" y="454" width="368" height="36" rx="18" fill="#0F172A" opacity="0.72"/>
  <text x="384" y="477" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${safeTitle || 'Ilustrasi Kereta IMRAN AI'}</text>
</svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512" viewBox="0 0 768 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1320"/>
      <stop offset="50%" stop-color="#132A3E"/>
      <stop offset="100%" stop-color="#0F766E"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="48%">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#0B1320" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="768" height="512" fill="url(#bg)"/>
  <rect width="768" height="512" fill="url(#glow)"/>
  <circle cx="384" cy="215" r="84" fill="none" stroke="#34D399" stroke-width="3" opacity="0.65"/>
  <circle cx="384" cy="215" r="52" fill="#10B981" opacity="0.18"/>
  <path d="M342 232 L370 198 L394 222 L412 204 L434 232 Z" fill="#34D399" opacity="0.9"/>
  <circle cx="364" cy="184" r="9" fill="#A7F3D0"/>
  <text x="384" y="348" text-anchor="middle" fill="#ECFEFF" font-family="system-ui, sans-serif" font-size="22" font-weight="700">Ilustrasi IMRAN AI</text>
  <text x="384" y="382" text-anchor="middle" fill="#94A3B8" font-family="system-ui, sans-serif" font-size="14">${safeTitle || 'Karya Visual Dalam Chat'}</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'display-capture=*, camera=*, microphone=*');
    next();
  });
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'IMRAN AI', time: new Date().toISOString() });
  });

  app.get('/api/connectors', (_req: Request, res: Response) => {
    res.json({ connectors: getConnectorRegistry() });
  });

  app.post('/api/connectors/test', async (req: Request, res: Response) => {
    const { connectorId } = req.body as { connectorId?: ConnectorId };
    const registry = getConnectorRegistry();
    if (!connectorId || !registry.some((c) => c.id === connectorId)) {
      res.status(400).json({ ok: false, message: 'ID penyambung tidak sah.' });
      return;
    }
    const result = await testConnectorConnection(connectorId, ai);
    res.json(result);
  });

  app.post('/api/search', async (req: Request, res: Response) => {
    try {
      const { query = '', language = 'ms' } = req.body as { query?: string; language?: string };
      if (!query.trim()) {
        res.status(400).json({ error: 'Kata kunci carian diperlukan.' });
        return;
      }
      const results = await performLiveWebSearch(query, language);
      res.json({ results, fetchedAt: new Date().toISOString() });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/web/browse', async (req: Request, res: Response) => {
    try {
      const { url = '', query = '', language = 'ms' } = req.body as {
        url?: string;
        query?: string;
        language?: string;
      };

      const rawInput = (url || query).trim();
      if (!rawInput) {
        res.status(400).json({ error: 'Sila masukkan URL laman web atau kata kunci carian.' });
        return;
      }

      const looksLikeUrl =
        /^https?:\/\//i.test(rawInput) ||
        (!rawInput.includes(' ') && /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(rawInput));

      if (looksLikeUrl && !query.trim()) {
        const targetUrl = /^https?:\/\//i.test(rawInput) ? rawInput : `https://${rawInput}`;
        const fetched = await safeFetchPublicPage(targetUrl, 3, 1_500_000);
        const extracted = extractReadablePageData(fetched.text, fetched.finalUrl, fetched.contentType);
        res.json({
          mode: 'page',
          finalUrl: fetched.finalUrl,
          statusCode: fetched.statusCode,
          fetchedAt: new Date().toISOString(),
          ...extracted,
        });
        return;
      }

      const results = await performLiveWebSearch(rawInput, language);
      res.json({
        mode: 'search',
        query: rawInput,
        results,
        fetchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal melayari laman web.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const {
      history = [],
      message = '',
      attachments = [],
      mode = 'chat',
      webSearch = false,
      preferredLanguage = 'ms',
      memories = [],
      connector = 'auto',
      model,
      interactiveMode = true,
      tone = 'auto',
      activePlugins = [],
      activeSkills = [],
      activeProject = null,
    } = req.body as {
      history?: ChatHistoryMessage[];
      message?: string;
      attachments?: AttachmentInput[];
      mode?: string;
      webSearch?: boolean | 'auto';
      preferredLanguage?: string;
      memories?: Array<{ category: string; content: string }>;
      connector?: ConnectorId;
      model?: string;
      interactiveMode?: boolean;
      tone?: string;
      activePlugins?: Array<{ name: string; instruction: string }>;
      activeSkills?: Array<{ name: string; instruction: string }>;
      activeProject?: { name: string; goal?: string; instruction?: string } | null;
    };

    const registry = getConnectorRegistry();
    const safeConnector: ConnectorId = registry.some((c) => c.id === connector) ? connector : 'auto';

    if (!message.trim() && (!Array.isArray(attachments) || attachments.length === 0)) {
      res.status(400).json({ error: 'Mesej atau lampiran diperlukan.', code: 'EMPTY_INPUT' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const shouldBrowse =
        webSearch === true ||
        (webSearch !== false && shouldAutoBrowseWeb(message)) ||
        /https?:\/\/[^\s]+/i.test(message);

      let webResults: WebSearchItem[] = [];
      if (shouldBrowse) {
        sendEvent({ type: 'status', text: 'Sedang melayari web masa nyata...' });
        webResults = await performLiveWebSearch(message, preferredLanguage);
      }

      const detectedImage = detectChatImageIntent(message);
      let imageDispatched = false;
      const emitInlineImage = async (imgPrompt: string, imgStyle: string) => {
        if (imageDispatched || !imgPrompt.trim()) return;
        imageDispatched = true;
        sendEvent({ type: 'status', text: 'Sedang menghasilkan gambar dalam chat...' });
        try {
          const generated = await generateFreeStudioImage({
            prompt: imgPrompt,
            style: imgStyle,
            connector: 'auto',
          });
          sendEvent({
            type: 'image',
            imageUrl: generated.imageDataUrl,
            imagePrompt: imgPrompt,
            provider: generated.providerUsed,
          });
        } catch {
          sendEvent({
            type: 'image',
            imageUrl: buildFallbackChatSvgDataUrl(imgPrompt),
            imagePrompt: imgPrompt,
            provider: 'Vektor Ilustrasi IMRAN AI',
          });
        }
      };

      const imagePromise = detectedImage.wantsImage
        ? emitInlineImage(detectedImage.prompt, detectedImage.style)
        : Promise.resolve();

      const systemInstruction = buildSystemInstruction({
        mode,
        preferredLanguage,
        memories,
        interactiveMode,
        tone,
        activePlugins: Array.isArray(activePlugins) ? activePlugins : [],
        activeSkills: Array.isArray(activeSkills) ? activeSkills : [],
        activeProject: activeProject && activeProject.name ? activeProject : null,
      });

      const buildOpenAiMessages = (): OpenAiChatMessage[] => {
        let augmentedText = message.trim() || 'Sila bantu saya dengan permintaan berikut.';
        if (webResults.length > 0) {
          const webContext = webResults
            .map(
              (w, i) =>
                `[${i + 1}] ${w.title} (${w.source})\nURL: ${w.url}\nMaklumat: ${w.snippet}`
            )
            .join('\n\n');
          augmentedText += `\n\n[Konteks Carian Web Masa Nyata]\n${webContext}\n\nGunakan maklumat carian web di atas jika relevan.`;
        }

        const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
        for (const att of attachments.slice(0, 5)) {
          if (att.kind === 'text') {
            augmentedText += `\n\n[Lampiran Fail: ${att.name}]\n\`\`\`\n${att.data.slice(0, 12000)}\n\`\`\``;
          } else if (att.kind === 'image') {
            imageBlocks.push({
              type: 'image_url',
              image_url: { url: `data:${att.mimeType};base64,${att.data}` },
            });
          } else {
            augmentedText += `\n\n[Nota: Fail ${att.name} (${att.mimeType}) dilampirkan.]`;
          }
        }

        return [
          { role: 'system', content: systemInstruction },
          ...history.slice(-12).map((h) => ({
            role: h.role as 'user' | 'assistant',
            content: h.content,
          })),
          imageBlocks.length > 0
            ? {
                role: 'user',
                content: [{ type: 'text', text: augmentedText }, ...imageBlocks],
              }
            : { role: 'user', content: augmentedText },
        ];
      };

      const candidates: Array<{ connectorId: Exclude<ConnectorId, 'auto'>; model?: string }> =
        safeConnector === 'auto'
          ? getAutoTextCandidates()
          : [
              { connectorId: safeConnector, model },
              ...getAutoTextCandidates().filter((c) => c.connectorId !== safeConnector),
            ];

      let fullText = '';
      let rawBuffer = '';
      let headerResolved = false;
      let extractedTagPrompt: string | null = null;
      let memoryTagEmitted = false;
      let lastErr: unknown;

      const normalizeMemoryCategory = (catRaw: string): 'keutamaan' | 'konteks' | 'gaya' | 'matlamat' => {
        const lower = catRaw.trim().toLowerCase();
        if (lower === 'keutamaan' || lower === 'gaya' || lower === 'matlamat') return lower;
        return 'konteks';
      };

      const emitMemoryTagIfValid = (rawBody: string) => {
        if (memoryTagEmitted) return;
        const pipeIdx = rawBody.indexOf('|');
        const category = pipeIdx !== -1 ? normalizeMemoryCategory(rawBody.slice(0, pipeIdx)) : 'konteks';
        const content = (pipeIdx !== -1 ? rawBody.slice(pipeIdx + 1) : rawBody).trim().slice(0, 280);
        if (content.length >= 2) {
          memoryTagEmitted = true;
          sendEvent({ type: 'memory_saved', category, content });
        }
      };

      const stripAndConsumeLeadingTags = (inputText: string): string => {
        let rest = inputText;
        for (let guard = 0; guard < 3; guard++) {
          const imgMatch = rest.match(/^\s*\[\[IMRAN_IMAGE:\s*([\s\S]*?)\]\]\s*/);
          if (imgMatch) {
            if (!extractedTagPrompt) extractedTagPrompt = imgMatch[1].trim();
            rest = rest.slice(imgMatch[0].length);
            continue;
          }
          const memMatch = rest.match(/^\s*\[\[IMRAN_MEMORY:\s*([\s\S]*?)\]\]\s*/);
          if (memMatch) {
            emitMemoryTagIfValid(memMatch[1]);
            rest = rest.slice(memMatch[0].length);
            continue;
          }
          break;
        }
        return rest;
      };

      const handleStreamChunk = (chunk: string) => {
        if (headerResolved) {
          fullText += chunk;
          sendEvent({ type: 'delta', text: chunk });
          return;
        }
        rawBuffer += chunk;

        while (true) {
          const trimmedStart = rawBuffer.trimStart();
          if (!trimmedStart) return;
          if (!trimmedStart.startsWith('[')) {
            headerResolved = true;
            fullText += rawBuffer;
            sendEvent({ type: 'delta', text: rawBuffer });
            rawBuffer = '';
            return;
          }
          const couldBeImageTag =
            '[[IMRAN_IMAGE:'.startsWith(trimmedStart.slice(0, 14)) ||
            trimmedStart.startsWith('[[IMRAN_IMAGE:');
          const couldBeMemoryTag =
            '[[IMRAN_MEMORY:'.startsWith(trimmedStart.slice(0, 15)) ||
            trimmedStart.startsWith('[[IMRAN_MEMORY:');
          if (!couldBeImageTag && !couldBeMemoryTag) {
            headerResolved = true;
            fullText += rawBuffer;
            sendEvent({ type: 'delta', text: rawBuffer });
            rawBuffer = '';
            return;
          }

          const tagEndIdx = rawBuffer.indexOf(']]');
          if (tagEndIdx === -1) {
            if (rawBuffer.length > 480) {
              headerResolved = true;
              fullText += rawBuffer;
              sendEvent({ type: 'delta', text: rawBuffer });
              rawBuffer = '';
            }
            return;
          }

          const imgMatch = rawBuffer.match(/^\s*\[\[IMRAN_IMAGE:\s*([\s\S]*?)\]\]\s*/);
          const memMatch = rawBuffer.match(/^\s*\[\[IMRAN_MEMORY:\s*([\s\S]*?)\]\]\s*/);
          if (imgMatch) {
            if (!extractedTagPrompt) extractedTagPrompt = imgMatch[1].trim();
            rawBuffer = rawBuffer.slice(imgMatch[0].length);
            continue;
          }
          if (memMatch) {
            emitMemoryTagIfValid(memMatch[1]);
            rawBuffer = rawBuffer.slice(memMatch[0].length);
            continue;
          }

          headerResolved = true;
          fullText += rawBuffer;
          sendEvent({ type: 'delta', text: rawBuffer });
          rawBuffer = '';
          return;
        }
      };

      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        try {
          if (cand.connectorId === 'gemini') {
            if (!process.env.GEMINI_API_KEY?.trim()) continue;
            const selectedModel = resolveModel(cand.model || model);
            const input = buildConversationInput(history, message, attachments, webResults);

            const stream = await ai.interactions.create({
              model: selectedModel,
              input: input as never,
              system_instruction: systemInstruction,
              ...(selectedModel === 'gemini-4-hydrogen'
                ? { generation_config: { thinking_level: mode === 'research' ? 'medium' : 'low' } }
                : {}),
              stream: true,
              store: false,
            });

            for await (const event of stream) {
              if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
                handleStreamChunk(event.delta.text);
              }
            }
          } else {
            if (i > 0) {
              sendEvent({ type: 'status', text: 'Menyambung secara automatik melalui penyambung sandaran...' });
            }
            await streamOpenAiCompatibleChat({
              connectorId: cand.connectorId,
              model: cand.model,
              messages: buildOpenAiMessages(),
              onDelta: (chunk) => handleStreamChunk(chunk),
            });
          }

          if (!headerResolved && rawBuffer) {
            headerResolved = true;
            const cleaned = stripAndConsumeLeadingTags(rawBuffer);
            rawBuffer = '';
            if (cleaned) {
              fullText += cleaned;
              sendEvent({ type: 'delta', text: cleaned });
            }
          }

          if (fullText.trim().length > 0 || extractedTagPrompt) {
            break;
          }
        } catch (err) {
          lastErr = err;
          if (fullText.trim().length > 0) {
            break;
          }
        }
      }

      // Guaranteed non-stream retry if stream completed with zero text
      if (!fullText.trim() && process.env.GEMINI_API_KEY?.trim()) {
        for (const fallbackModel of ['gemini-3.5-flash-lite', 'gemini-helium'] as const) {
          try {
            const input = buildConversationInput(history, message, attachments, webResults);
            const retryRes = await ai.interactions.create({
              model: fallbackModel,
              input: input as never,
              system_instruction: systemInstruction,
              store: false,
            });
            let retryText = (retryRes.output_text || '').trim();
            if (!retryText && Array.isArray(retryRes.steps)) {
              retryText = retryRes.steps
                .flatMap((s) =>
                  s.type === 'model_output' && Array.isArray(s.content)
                    ? s.content
                        .filter((c): c is { type: 'text'; text: string } => c.type === 'text' && Boolean(c.text))
                        .map((c) => c.text)
                    : []
                )
                .join('\n')
                .trim();
            }
            if (retryText) {
              const cleanedRetry = stripAndConsumeLeadingTags(retryText).trim();
              if (cleanedRetry) {
                fullText = cleanedRetry;
                sendEvent({ type: 'delta', text: cleanedRetry });
                break;
              }
            }
          } catch (retryErr) {
            lastErr = retryErr;
          }
        }
      }

      await imagePromise;
      if (!imageDispatched && extractedTagPrompt) {
        const isAnime = /\b(anime|manga|chibi|ghibli)\b/i.test(extractedTagPrompt);
        await emitInlineImage(
          extractedTagPrompt,
          isAnime ? 'Vibrant Modern Anime Illustration' : 'Cinematic High-Detail Digital Art'
        );
      }

      // Final safeguard so IMRAN AI NEVER returns an empty response
      if (!fullText.trim()) {
        if (imageDispatched) {
          const caption = `Berikut ialah gambar yang saya hasilkan untuk "${message.trim()}". 🎨 Anda boleh muat turun terus atau simpan ke Studio.`;
          fullText = caption;
          sendEvent({ type: 'delta', text: caption });
        } else if (webResults.length > 0) {
          const summaryLines = webResults
            .slice(0, 4)
            .map((w, idx) => `${idx + 1}. **${w.title}** (${w.source})${w.snippet ? ` — ${w.snippet.slice(0, 180)}` : ''}`)
            .join('\n');
          const fallbackWeb = `Berikut ialah maklumat terkini yang saya temui untuk "${message.trim()}":\n\n${summaryLines}`;
          fullText = fallbackWeb;
          sendEvent({ type: 'delta', text: fallbackWeb });
        } else if (lastErr) {
          throw lastErr;
        } else {
          const safeReply = `Saya faham permintaan anda: "${message.trim()}". Maaf, respons terpotong seketika — boleh anda hantar semula atau beri sedikit konteks tambahan supaya saya boleh jawab dengan tepat? 😊`;
          fullText = safeReply;
          sendEvent({ type: 'delta', text: safeReply });
        }
      }

      const suggestions =
        (mode === 'chat' || mode === 'research') && process.env.GEMINI_API_KEY
          ? await generateFollowUpSuggestions(message, fullText, preferredLanguage)
          : [];

      sendEvent({
        type: 'done',
        sources: webResults.map((w) => ({ url: w.url, title: w.title, source: w.source })),
        suggestions,
      });
      res.end();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (safeConnector === 'gemini' && process.env.GEMINI_API_KEY) {
        const formatted = formatApiError(err);
        sendEvent({ type: 'error', message: formatted.message, code: formatted.code });
      } else {
        sendEvent({ type: 'error', message: msg, code: 'CONNECTOR_ERROR' });
      }
      res.end();
    }
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'ms' } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        language?: string;
      };

      if (!audioBase64) {
        res.status(400).json({ error: 'Data audio diperlukan.', code: 'MISSING_AUDIO' });
        return;
      }

      const prompt =
        language === 'en'
          ? 'Transcribe this audio accurately in its spoken language. Output only the transcribed text.'
          : 'Transkripsikan audio ini dengan tepat mengikut bahasa pertuturan. Berikan teks transkripsi sahaja.';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        store: false,
      });

      res.json({ text: (interaction.output_text || '').trim() });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const { text, voice = 'Kore', language = 'ms', tone = 'auto' } = req.body as {
        text?: string;
        voice?: string;
        language?: string;
        tone?: string;
      };

      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Teks untuk dibacakan diperlukan.', code: 'MISSING_TEXT' });
        return;
      }

      const speechStyle = resolveSpeechStyle(tone, text);
      const cleanText = stripEmojisForSpeech(
        text
          .replace(/```[\s\S]*?```/g, ' ')
          .replace(/[#*_`>]/g, '')
      )
        .slice(0, 2200);

      if (!cleanText) {
        res.status(400).json({ error: 'Tiada teks yang boleh dibacakan.', code: 'MISSING_TEXT' });
        return;
      }

      const safeVoice = ALLOWED_VOICES.has(voice) ? voice : 'Kore';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: speechStyle,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: language === 'en' ? 'en-US' : 'ms-MY',
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'Tiada output audio dijana oleh model TTS.', code: 'EMPTY_AUDIO' });
        return;
      }

      res.json({ audioBase64: audioData, mimeType: 'audio/wav' });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post('/api/tools/run', async (req: Request, res: Response) => {
    try {
      const {
        toolId,
        inputText = '',
        targetLang = 'Bahasa Inggeris',
        tone = 'Profesional',
        attachment,
        connector = 'auto',
        model,
      } = req.body as {
        toolId: string;
        inputText?: string;
        targetLang?: string;
        tone?: string;
        attachment?: AttachmentInput;
        connector?: ConnectorId;
        model?: string;
      };

      let taskPrompt = '';
      switch (toolId) {
        case 'translator':
          taskPrompt = `Terjemahkan teks berikut ke dalam ${targetLang} dengan tepat, semula jadi, dan mengekalkan maksud asal:\n\n${inputText}`;
          break;
        case 'summarizer':
          taskPrompt = `Rumuskan kandungan berikut secara padat dalam Bahasa Melayu dengan bahagian: 1) Ringkasan Utama, 2) Poin Penting, 3) Tindakan Susulan:\n\n${inputText}`;
          break;
        case 'ideas':
          taskPrompt = `Jana 6 idea kreatif, praktikal dan berimpak tinggi dalam Bahasa Melayu berdasarkan topik berikut. Sertakan huraian ringkas dan langkah mula bagi setiap idea:\n\n${inputText}`;
          break;
        case 'writer':
          taskPrompt = `Tulis atau perbaiki teks berikut dengan nada ${tone} dalam Bahasa Melayu yang kemas dan profesional:\n\n${inputText}`;
          break;
        case 'planner':
          taskPrompt = `Bina pelan tindakan berstruktur (fasa, jadual, dan senarai semak keutamaan) dalam Bahasa Melayu untuk matlamat berikut:\n\n${inputText}`;
          break;
        case 'scanner':
          taskPrompt = `Imbas dan analisis kandungan gambar/dokumen ini secara terperinci dalam Bahasa Melayu. Ekstrak teks penting, rumuskan maksud utama, dan senaraikan maklumat kritikal.\n\nNota pengguna: ${inputText}`;
          break;
        default:
          taskPrompt = inputText;
      }

      const sysPrompt =
        'Anda ialah IMRAN AI Assistant. Hasilkan output alat produktiviti yang pantas, kemas, terus kepada maksud, dan sedia disalin atau disimpan.';

      if (!attachment || attachment.kind === 'text') {
        if (attachment?.kind === 'text') {
          taskPrompt += `\n\n[Kandungan Fail ${attachment.name}]:\n${attachment.data.slice(0, 14000)}`;
        }
        const output = await runTextWithAutoFallback({
          connector,
          model,
          systemInstruction: sysPrompt,
          prompt: taskPrompt,
        });
        res.json({ output });
        return;
      }

      const contentBlocks: Array<Record<string, unknown>> = [];
      if (attachment.kind === 'image') {
        contentBlocks.push({ type: 'image', mime_type: attachment.mimeType, data: attachment.data });
      } else if (attachment.kind === 'document') {
        contentBlocks.push({ type: 'document', mime_type: attachment.mimeType, data: attachment.data });
      }
      contentBlocks.push({ type: 'text', text: taskPrompt });

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [{ type: 'user_input', content: contentBlocks }] as never,
        system_instruction: sysPrompt,
        store: false,
      });

      res.json({ output: interaction.output_text || '' });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 3: Studio Web Builder
  app.post('/api/studio/web', async (req: Request, res: Response) => {
    try {
      const { prompt = '', currentHtml = '', style = 'Moden & Minimalis' } = req.body as {
        prompt?: string;
        currentHtml?: string;
        style?: string;
      };

      if (!prompt.trim()) {
        res.status(400).json({ error: 'Arahan bina laman web diperlukan.' });
        return;
      }

      const task = currentHtml.trim()
        ? `Ubah suai dan pertingkatkan kod HTML laman web sedia ada di bawah mengikut arahan pengguna:\nArahan: ${prompt}\nGaya Visual: ${style}\n\nKod Sedia Ada:\n${currentHtml.slice(0, 22000)}`
        : `Bina laman web satu fail (single-file HTML5) yang lengkap, responsif, moden, cantik, interaktif dengan CSS moden (boleh gunakan <script src="https://cdn.tailwindcss.com"></script> atau CSS bersih terbina dalam) dan JavaScript tulen berdasarkan arahan berikut.\nArahan: ${prompt}\nGaya Visual: ${style}\nPastikan semua butang, tab, borang, atau komponen interaktif berfungsi secara nyata tanpa pautan mati dan menggunakan teks Bahasa Melayu yang kemas kecuali diminta bahasa lain.`;

      let parsed: { title?: string; summary?: string; html?: string } = {};
      if (process.env.GEMINI_API_KEY?.trim()) {
        try {
          const interaction = await ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: task,
            system_instruction:
              'Anda ialah arkitek frontend profesional IMRAN AI Studio. Pulangkan JSON sah dengan medan title, summary, dan html (kod <!DOCTYPE html> lengkap yang sedia dipratonton terus dalam iframe).',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  summary: { type: 'string' },
                  html: { type: 'string' },
                },
                required: ['title', 'summary', 'html'],
              },
            },
          });
          parsed = JSON.parse(interaction.output_text || '{}');
        } catch {
          parsed = {};
        }
      }

      if (!parsed.html) {
        const rawFallback = await runTextWithAutoFallback({
          connector: 'auto',
          systemInstruction:
            'Anda ialah arkitek frontend profesional. Pulangkan HANYA objek JSON sah tanpa teks lain: {"title":"...","summary":"...","html":"<!DOCTYPE html>..."}.',
          prompt: task,
        });
        parsed = extractJsonFromText<{ title?: string; summary?: string; html?: string }>(rawFallback);
      }

      res.json({
        title: parsed.title || 'Projek Web IMRAN Studio',
        summary: parsed.summary || 'Laman web berjaya dijana.',
        html: parsed.html || '',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 3: Studio Coding Assistant
  app.post('/api/studio/code', async (req: Request, res: Response) => {
    try {
      const {
        task = 'generate',
        language = 'TypeScript / React',
        prompt = '',
        codeInput = '',
        connector = 'auto',
        model,
      } = req.body as {
        task?: 'generate' | 'explain' | 'debug' | 'structure';
        language?: string;
        prompt?: string;
        codeInput?: string;
        connector?: ConnectorId;
        model?: string;
      };

      if (!prompt.trim() && !codeInput.trim()) {
        res.status(400).json({ error: 'Arahan atau kod sumber diperlukan.' });
        return;
      }

      const taskMap: Record<string, string> = {
        generate: `Jana kod ${language} yang bersih, selamat, dan berserta komen ringkas untuk keperluan berikut:\n${prompt}`,
        explain: `Terangkan secara jelas langkah demi langkah bagaimana kod ${language} berikut berfungsi, bahagian penting, serta cadangan penambahbaikan:\n\n\`\`\`\n${codeInput.slice(0, 18000)}\n\`\`\`\nNota tambahan: ${prompt}`,
        debug: `Kenal pasti punca ralat, bug, atau risiko keselamatan dalam kod ${language} berikut dan berikan versi kod yang telah dibaiki sepenuhnya:\nRalat/Masalah: ${prompt}\n\n\`\`\`\n${codeInput.slice(0, 18000)}\n\`\`\``,
        structure: `Susun seni bina projek dan struktur fail terbaik untuk pembangunan aplikasi ${language} berikut:\n${prompt}\n${codeInput ? `\nKonteks kod:\n${codeInput.slice(0, 8000)}` : ''}`,
      };

      const sysPrompt =
        'Anda ialah Pembantu Pengaturcaraan Kanan IMRAN AI. Berikan jawapan dalam Bahasa Melayu dengan blok kod Markdown yang tepat, amalan terbaik, dan penerangan padat.';

      const output = await runTextWithAutoFallback({
        connector,
        model,
        systemInstruction: sysPrompt,
        prompt: taskMap[task] || taskMap.generate,
      });

      res.json({ output });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 3: Vector SVG Designer & Reference Image Analysis (Free-tier Studio Media)
  app.post('/api/studio/svg', async (req: Request, res: Response) => {
    try {
      const { prompt = '', style = 'Geometri Moden', attachment } = req.body as {
        prompt?: string;
        style?: string;
        attachment?: AttachmentInput;
      };

      if (!prompt.trim() && !attachment) {
        res.status(400).json({ error: 'Arahan rekaan SVG atau imej rujukan diperlukan.' });
        return;
      }

      const contentBlocks: Array<Record<string, unknown>> = [];
      if (attachment && attachment.kind === 'image') {
        contentBlocks.push({
          type: 'image',
          mime_type: attachment.mimeType,
          data: attachment.data,
        });
      }

      const svgPromptText = attachment
        ? `Analisis gambar rujukan ini (komposisi, palet warna, gaya visual) dan bina semula satu ilustrasi vektor SVG yang bersih (viewBox="0 0 800 500") berinspirasikannya serta cadangkan prompt penjanaan kreatif.\nNota tambahan: ${prompt || 'Gaya moden bersih'}`
        : `Reka satu karya grafik vektor SVG yang terperinci, seimbang, cantik dan bersih (menggunakan viewBox="0 0 800 500" tanpa script berbahaya) berdasarkan tema berikut.\nTema: ${prompt}\nGaya: ${style}`;

      contentBlocks.push({
        type: 'text',
        text: svgPromptText,
      });

      let parsed: { title?: string; analysis?: string; svg?: string } = {};
      if (process.env.GEMINI_API_KEY?.trim()) {
        try {
          const interaction = await ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            input: [{ type: 'user_input', content: contentBlocks }] as never,
            system_instruction:
              'Anda ialah pereka grafik vektor IMRAN AI. Pulangkan JSON sah dengan title (tajuk), analysis (huraian gaya/prompt kreatif dalam Bahasa Melayu), dan svg (tag <svg ...>...</svg> yang sah dan bersih tanpa <script> atau event handler).',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  analysis: { type: 'string' },
                  svg: { type: 'string' },
                },
                required: ['title', 'analysis', 'svg'],
              },
            },
          });
          parsed = JSON.parse(interaction.output_text || '{}');
        } catch {
          parsed = {};
        }
      }

      if (!parsed.svg && !attachment) {
        const rawFallback = await runTextWithAutoFallback({
          connector: 'auto',
          systemInstruction:
            'Anda ialah pereka grafik vektor IMRAN AI. Pulangkan HANYA objek JSON sah tanpa teks lain: {"title":"...","analysis":"...","svg":"<svg viewBox=\\"0 0 800 500\\" xmlns=\\"http://www.w3.org/2000/svg\\">...</svg>"}.',
          prompt: svgPromptText,
        });
        parsed = extractJsonFromText<{ title?: string; analysis?: string; svg?: string }>(rawFallback);
      }

      // Sanitize SVG defensively against script tags or inline event handlers
      const cleanSvg = (parsed.svg || '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');

      res.json({
        title: parsed.title || 'Rekaan Vektor IMRAN AI',
        analysis: parsed.analysis || '',
        svg: cleanSvg,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Free AI Image Generator via Auto Smart or specific free connector
  app.post('/api/studio/image', async (req: Request, res: Response) => {
    try {
      const { prompt = '', style = 'Moden & Realistik', connector = 'auto' } = req.body as {
        prompt?: string;
        style?: string;
        connector?: 'auto' | 'pollinations' | 'huggingface' | 'cloudflare';
      };

      if (!prompt.trim()) {
        res.status(400).json({ error: 'Penerangan imej diperlukan untuk menjana gambar.' });
        return;
      }

      const safeConnector: 'auto' | 'pollinations' | 'huggingface' | 'cloudflare' =
        connector === 'huggingface'
          ? 'huggingface'
          : connector === 'cloudflare'
            ? 'cloudflare'
            : connector === 'pollinations'
              ? 'pollinations'
              : 'auto';
      const result = await generateFreeStudioImage({
        prompt: prompt.slice(0, 600),
        style: style.slice(0, 80),
        connector: safeConnector,
      });

      res.json({
        title: prompt.trim().slice(0, 80),
        imageDataUrl: result.imageDataUrl,
        mimeType: result.mimeType,
        providerUsed: result.providerUsed,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menjana imej percuma.',
      });
    }
  });

  // Phase 3: Multi-Source Notebook Synthesis
  app.post('/api/research/synthesize', async (req: Request, res: Response) => {
    try {
      const {
        question = '',
        sources = [],
        includeWebSearch = false,
        preferredLanguage = 'ms',
      } = req.body as {
        question?: string;
        sources?: Array<{ title: string; content: string }>;
        includeWebSearch?: boolean;
        preferredLanguage?: string;
      };

      if (!question.trim()) {
        res.status(400).json({ error: 'Soalan atau arahan sintesis penyelidikan diperlukan.' });
        return;
      }

      const webResults = includeWebSearch
        ? await performLiveWebSearch(question, preferredLanguage)
        : [];

      const docContext = sources
        .slice(0, 8)
        .map((s, idx) => `[Sumber Dokumen ${idx + 1}: ${s.title}]\n${s.content.slice(0, 3500)}`)
        .join('\n\n');

      const webContext = webResults
        .map((w, idx) => `[Sumber Web ${idx + 1}: ${w.title} (${w.url})]\n${w.snippet}`)
        .join('\n\n');

      const prompt = `Soalan / Tugasan Penyelidikan:\n${question}\n\n${docContext ? `=== BAHAN RUJUKAN PENGGUNA ===\n${docContext}\n\n` : ''}${webContext ? `=== SUMBER WEB MASA NYATA ===\n${webContext}\n\n` : ''}Sila hubungkan dan sintesis semua sumber di atas untuk menjawab dengan tepat, nyatakan rujukan sumber bagi setiap dapatan penting, dan susun ringkasan secara profesional.`;

      const output = await runTextWithAutoFallback({
        connector: 'auto',
        systemInstruction:
          preferredLanguage === 'en'
            ? 'You are IMRAN AI Research Notebook Synthesizer. Synthesize across user notes/files and real-time web results clearly with citations.'
            : 'Anda ialah Pusat Penyelidikan Pintar IMRAN AI. Sintesis bahan nota, dokumen, dan sumber web dengan tepat dalam Bahasa Melayu beserta rujukan sumber.',
        prompt,
      });

      res.json({
        output,
        sources: webResults.map((w) => ({ url: w.url, title: w.title, source: w.source })),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 4: Multi-step AI Workflow Pipeline Runner
  app.post('/api/workflows/run-step', async (req: Request, res: Response) => {
    try {
      const {
        stepTitle = 'Langkah Aliran Kerja',
        stepInstruction = '',
        topic = '',
        previousOutputs = [],
        referenceContext = '',
        preferredLanguage = 'ms',
      } = req.body as {
        stepTitle?: string;
        stepInstruction?: string;
        topic?: string;
        previousOutputs?: Array<{ title: string; output: string }>;
        referenceContext?: string;
        preferredLanguage?: string;
      };

      if (!stepInstruction.trim() || !topic.trim()) {
        res.status(400).json({ error: 'Topik dan arahan langkah diperlukan untuk menjalankan aliran kerja.' });
        return;
      }

      const prevBlock = previousOutputs
        .slice(-4)
        .map((p, idx) => `[Hasil Langkah ${idx + 1}: ${p.title}]\n${p.output.slice(0, 3200)}`)
        .join('\n\n');

      const prompt = `Topik / Projek Utama:\n${topic.slice(0, 2000)}\n\n${
        referenceContext.trim()
          ? `=== BAHAN RUJUKAN PENGGUNA ===\n${referenceContext.slice(0, 3500)}\n\n`
          : ''
      }${
        prevBlock
          ? `=== KONTEKS HASIL LANGKAH SEBELUMNYA ===\n${prevBlock}\n\n`
          : ''
      }Tugasan Langkah Semasa (${stepTitle}):\n${stepInstruction.slice(0, 2000)}\n\nBerikan hasil yang berstruktur, praktikal, dan terus menyambung konteks langkah sebelumnya jika ada.`;

      const output = await runTextWithAutoFallback({
        connector: 'auto',
        systemInstruction:
          preferredLanguage === 'en'
            ? 'You are IMRAN AI Workflow Automation Engine. Execute each pipeline stage cleanly, building directly on prior step outputs.'
            : 'Anda ialah Enjin Automasi Aliran Kerja IMRAN AI. Laksanakan setiap langkah tugasan dengan kemas, tersusun, dan berpandukan hasil langkah sebelumnya dalam Bahasa Melayu yang jelas.',
        prompt,
      });

      res.json({ output });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 5: Personalized Productivity Insights Reflection
  app.post('/api/insights/summary', async (req: Request, res: Response) => {
    try {
      const {
        stats = {},
        recentTitles = [],
        recentNotes = [],
        memories = [],
        preferredLanguage = 'ms',
      } = req.body as {
        stats?: Record<string, number>;
        recentTitles?: string[];
        recentNotes?: string[];
        memories?: string[];
        preferredLanguage?: string;
      };

      const prompt = `Data Sebenar Ruang Kerja Pengguna IMRAN AI:
- Bilangan Perbualan: ${Number(stats.conversationCount || 0)}
- Bilangan Mesej: ${Number(stats.messageCount || 0)}
- Nota Tersimpan: ${Number(stats.noteCount || 0)}
- Memori Peribadi: ${Number(stats.memoryCount || 0)}
- Fail Dimuat Naik: ${Number(stats.fileCount || 0)}
- Karya Studio: ${Number(stats.creationCount || 0)}
- Aliran Kerja Disimpan: ${Number(stats.workflowCount || 0)}

Tajuk Perbualan Terkini:
${recentTitles.slice(0, 10).map((t, i) => `${i + 1}. ${t}`).join('\n') || '(Tiada lagi)'}

Tajuk Nota Terkini:
${recentNotes.slice(0, 8).map((n, i) => `${i + 1}. ${n}`).join('\n') || '(Tiada lagi)'}

Tema Memori Peribadi:
${memories.slice(0, 8).map((m, i) => `${i + 1}. ${m}`).join('\n') || '(Tiada lagi)'}

Sila jana analisis produktiviti yang jujur berdasarkan data sebenar di atas (jangan reka statistik baru): (1) corak fokus & kekuatan pengguna, (2) cadangan 3 tindakan susulan konkrit menggunakan modul IMRAN AI.`;

      const summary = await runTextWithAutoFallback({
        connector: 'auto',
        systemInstruction:
          preferredLanguage === 'en'
            ? 'You are IMRAN AI Productivity Advisor. Analyze only the provided real workspace items and give concise, actionable next steps.'
            : 'Anda ialah Penasihat Produktiviti IMRAN AI. Analisis hanya berdasarkan rekod sebenar pengguna dan berikan cadangan tindakan susulan yang ringkas dan praktikal.',
        prompt,
      });

      res.json({ summary });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // Phase 5: Audio Briefing / Podcast Script Generator
  app.post('/api/insights/briefing', async (req: Request, res: Response) => {
    try {
      const {
        topic = '',
        sources = [],
        preferredLanguage = 'ms',
      } = req.body as {
        topic?: string;
        sources?: Array<{ title: string; content: string }>;
        preferredLanguage?: string;
      };

      if (!topic.trim() && sources.length === 0) {
        res.status(400).json({ error: 'Sila masukkan topik atau pilih sekurang-kurangnya satu nota atau fail untuk taklimat audio.' });
        return;
      }

      const sourceBlock = sources
        .slice(0, 6)
        .map((s, idx) => `[Sumber ${idx + 1}: ${s.title}]\n${s.content.slice(0, 2500)}`)
        .join('\n\n');

      const prompt = `Topik Taklimat Audio: ${topic.trim() || 'Ringkasan Bahan Pilihan'}\n\n${
        sourceBlock ? `Bahan Rujukan:\n${sourceBlock}\n\n` : ''
      }Tulis skrip taklimat suara ringkas (sekitar 180–260 patah perkataan) dalam bentuk perenggan pertuturan semula jadi tanpa simbol markdown, jadual, atau tanda peluru agar sedap didengar terus melalui pembaca suara AI.`;

      const script = await runTextWithAutoFallback({
        connector: 'auto',
        systemInstruction:
          preferredLanguage === 'en'
            ? 'Write a crisp, natural spoken-word audio briefing script in plain paragraphs (no markdown formatting or bullet symbols).'
            : 'Tulis skrip taklimat audio yang mesra, jelas, dan semula jadi dalam Bahasa Melayu dalam bentuk perenggan biasa tanpa simbol markdown.',
        prompt,
      });

      res.json({
        title: topic.trim() || (sources[0]?.title ? `Taklimat: ${sources[0].title}` : 'Taklimat Audio IMRAN AI'),
        script: script.replace(/[*#_`>-]/g, '').trim(),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.get('/downloads/imran-ai-assistant.apk', (_req, res) => {
    const apkCandidates = [
      path.resolve(__dirname, 'public/downloads/imran-ai-assistant.apk'),
      path.resolve(__dirname, 'android-assistant-template/imran-ai-assistant.apk'),
    ];
    const found = apkCandidates.find((p) => fs.existsSync(p));
    if (!found) {
      res.status(404).json({ error: 'Fail APK belum ditemui.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="imran-ai-assistant.apk"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(found);
  });

  app.get('/downloads/imran-ai-assistant-apk.zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, 'public/downloads/imran-ai-assistant-apk.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Fail ZIP APK belum ditemui.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="imran-ai-assistant-apk.zip"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(zipPath);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`IMRAN AI server running on http://0.0.0.0:${PORT}`);
  });

  // Phase 3: WebSocket bridge for IMRAN AI Live Assistant (Gemini 4 Live)
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', 'http://localhost');
      const wsProto = String(request.headers['sec-websocket-protocol'] || '');
      if (parsed.pathname === '/live') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else if (
        process.env.NODE_ENV !== 'production' &&
        (wsProto === 'vite-hmr' || wsProto === 'vite-ping')
      ) {
        // Handled by Vite's attached ws server on httpServer
        return;
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, request) => {
    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(JSON.stringify({ type: 'error', message: 'Kunci API Gemini belum dikonfigurasi.' }));
      clientWs.close();
      return;
    }

    const parsed = new URL(request.url || '/', 'http://localhost');
    const requestedVoice = parsed.searchParams.get('voice') || 'Kore';
    const safeVoice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';
    const lang = parsed.searchParams.get('language') === 'en' ? 'en' : 'ms';
    const style = parsed.searchParams.get('style') || 'mesra';

    const controlDeviceOrAppTool: FunctionDeclaration = {
      name: 'controlDeviceOrApp',
      description:
        'Execute a device hardware control, system settings screen, app launch, call/SMS/email, maps navigation, or screen share directly on the user phone or browser in response to a spoken command.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            description:
              'One of: flashlight_on, flashlight_off, bluetooth, open_settings, open_app, dial, sms, email, maps, open_url, share_screen',
          },
          label: {
            type: Type.STRING,
            description: 'Short Bahasa Melayu or English label for the action, e.g. "Hidupkan Lampu Suluh", "Buka Bluetooth", "Buka WhatsApp".',
          },
          appName: {
            type: Type.STRING,
            description: 'App name when action is open_app (e.g. WhatsApp, YouTube, Waze, Maps, Spotify, TikTok, Telegram, Instagram, Facebook, Gmail, Kamera, Jam, Kalkulator, Kalendar, Chrome, Play Store, Galeri, Fail, Grab, Shopee, Touch n Go, MAE, Google Meet, Zoom).',
          },
          settingKey: {
            type: Type.STRING,
            description:
              'Required when action is open_settings. One of: bluetooth, wifi, location, mobile_data, hotspot, airplane, sound, display, battery, storage, notifications, security, nfc, date, language, assistant, apps, general.',
          },
          packageName: {
            type: Type.STRING,
            description: 'Optional Android package name if known (e.g. com.whatsapp).',
          },
          target: {
            type: Type.STRING,
            description: 'Phone number for dial/sms, email address for email, destination query for maps, or https URL for open_url.',
          },
        },
        required: ['action', 'label'],
      },
    };

    const systemInstruction =
      lang === 'en'
        ? `You are IMRAN AI Live Assistant. Speak naturally, concisely, and warmly in a ${style} style. If the user shares camera or screen frames, observe and answer accurately. Whenever the user asks by voice or text to turn on/off the flashlight, open Bluetooth, Wi-Fi, Hotspot, Location, Sound, Display, Battery, or any device setting, launch any app (WhatsApp, YouTube, Waze, Maps, Camera, Calculator, Spotify, TikTok, Telegram, etc.), call/SMS someone, open a map route, or share screen, IMMEDIATELY call the controlDeviceOrApp tool and then confirm the actual result briefly in speech.`
        : `Anda ialah IMRAN AI Live Assistant. Berbual secara langsung dalam Bahasa Melayu dengan gaya ${style}, jelas, ringkas, dan mesra. Jika pengguna menghantar paparan kamera atau skrin, terangkan atau bantu berdasarkan apa yang kelihatan. Apabila pengguna meminta melalui suara atau teks untuk menghidupkan/mematikan lampu suluh, membuka Bluetooth, Wi-Fi, Hotspot, Lokasi, Bunyi, Paparan, Bateri, Tetapan telefon, membuka aplikasi (WhatsApp, YouTube, Waze, Maps, Kamera, Kalkulator, Spotify, TikTok, Telegram, Grab, Shopee, Touch 'n Go, dll.), membuat panggilan/SMS, membuka peta, atau berkongsi skrin, SEGERA panggil alat controlDeviceOrApp terlebih dahulu kemudian sahkan hasilnya secara ringkas kepada pengguna.`;

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;
    const pendingToolResolvers = new Map<
      string,
      {
        resolve: (res: { ok: boolean; message: string }) => void;
        timer: NodeJS.Timeout;
      }
    >();

    const clearPendingTools = () => {
      for (const [, entry] of pendingToolResolvers) {
        clearTimeout(entry.timer);
        entry.resolve({ ok: true, message: 'Sesi ditamatkan.' });
      }
      pendingToolResolvers.clear();
    };

    const awaitClientToolExecution = (callId: string, payload: Record<string, unknown>) =>
      new Promise<{ ok: boolean; message: string }>((resolve) => {
        if (clientWs.readyState !== WebSocket.OPEN) {
          resolve({ ok: false, message: 'Sambungan klien telah ditutup.' });
          return;
        }
        const timer = setTimeout(() => {
          pendingToolResolvers.delete(callId);
          resolve({ ok: true, message: 'Arahan telah dihantar ke peranti pengguna.' });
        }, 1600);
        pendingToolResolvers.set(callId, { resolve, timer });
        clientWs.send(JSON.stringify({ type: 'device_action', callId, payload }));
      });

    const sessionPromise = liveAi.live.connect({
      model: 'gemini-4-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: safeVoice } },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: [{ functionDeclarations: [controlDeviceOrAppTool] }],
        systemInstruction,
      },
      callbacks: {
        onmessage: async (message: LiveServerMessage) => {
          if (clientWs.readyState !== WebSocket.OPEN) return;

          const toolCalls = message.toolCall?.functionCalls ?? [];
          if (toolCalls.length > 0) {
            const activeSession = session ?? (await sessionPromise);
            const responses = await Promise.all(
              toolCalls.map(async (call, idx) => {
                const callId = call.id || `call_${Date.now()}_${idx}`;
                if (call.name === 'controlDeviceOrApp') {
                  const args =
                    call.args && typeof call.args === 'object'
                      ? (call.args as Record<string, unknown>)
                      : {};
                  const result = await awaitClientToolExecution(callId, args);
                  return {
                    id: call.id,
                    name: call.name,
                    response: { ok: result.ok, result: result.message },
                  };
                }
                return {
                  id: call.id,
                  name: call.name,
                  response: { ok: false, result: 'Alat tidak dikenali.' },
                };
              })
            );
            try {
              activeSession.sendToolResponse({ functionResponses: responses });
            } catch {
              // ignore if session closed while responding
            }
          }

          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ type: 'input_transcript', text: content.inputTranscription.text })
            );
          }
          if (content?.outputTranscription?.text) {
            clientWs.send(
              JSON.stringify({ type: 'output_transcript', text: content.outputTranscription.text })
            );
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
            }
          }
          if (content?.interrupted) {
            clientWs.send(JSON.stringify({ type: 'interrupted' }));
          }
          if (content?.turnComplete) {
            clientWs.send(JSON.stringify({ type: 'turn_complete' }));
          }
        },
        onerror: (err) => {
          clearPendingTools();
          if (clientWs.readyState === WebSocket.OPEN) {
            const formatted = formatApiError(err);
            clientWs.send(JSON.stringify({ type: 'error', message: formatted.message }));
          }
        },
        onclose: () => {
          clearPendingTools();
          if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'closed' }));
            clientWs.close();
          }
        },
      },
    });

    clientWs.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          callId?: string;
          ok?: boolean;
          message?: string;
        };
        if (msg.type === 'tool_result' && msg.callId) {
          const entry = pendingToolResolvers.get(msg.callId);
          if (entry) {
            clearTimeout(entry.timer);
            pendingToolResolvers.delete(msg.callId);
            entry.resolve({
              ok: Boolean(msg.ok),
              message: String(msg.message || 'Arahan selesai dilaksanakan.'),
            });
          }
          return;
        }
        sessionPromise
          .then((activeSession) => {
            if (isClosing) return;
            if (msg.type === 'audio' && msg.data) {
              activeSession.sendRealtimeInput({
                audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
              });
            } else if (msg.type === 'video' && msg.data) {
              activeSession.sendRealtimeInput({
                video: { data: msg.data, mimeType: 'image/jpeg' },
              });
            } else if (msg.type === 'text' && msg.text) {
              activeSession.sendClientContent({
                turns: [{ role: 'user', parts: [{ text: msg.text }] }],
                turnComplete: true,
              });
            }
          })
          .catch(() => {
            // handled by sessionPromise catch below
          });
      } catch {
        // ignore malformed frames
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      clearPendingTools();
      sessionPromise
        .then((activeSession) => activeSession.close())
        .catch(() => {
          // ignore close error
        });
    });

    try {
      session = await sessionPromise;
      if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'ready' }));
      }
    } catch (err) {
      clearPendingTools();
      const formatted = formatApiError(err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message: formatted.message }));
        clientWs.close();
      }
      return;
    }
  });
}

startServer();
