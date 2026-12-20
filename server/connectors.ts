import net from 'net';
import { GoogleGenAI } from '@google/genai';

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

export interface ConnectorModelOption {
  id: string;
  label: string;
}

export interface ConnectorPublicInfo {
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

export interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean) return true;
  if (clean === '::1' || clean === '::' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return true;
  }
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(clean.slice(7));
  }
  const parts = clean.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export function isSafePublicUrl(rawUrl: string, requireHttps = false): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (requireHttps) {
      if (parsed.protocol !== 'https:') return false;
    } else if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }

    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }

    if (net.isIP(host)) {
      return !isPrivateOrReservedIp(host);
    }

    return true;
  } catch {
    return false;
  }
}

export function getConnectorRegistry(): ConnectorPublicInfo[] {
  const cfAccountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const cfToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const cfValid = Boolean(cfToken && /^[a-zA-Z0-9_-]{8,64}$/.test(cfAccountId));

  const customUrl = (process.env.CUSTOM_AI_BASE_URL || '').trim();
  const customKey = (process.env.CUSTOM_AI_API_KEY || '').trim();
  const customModel = (process.env.CUSTOM_AI_MODEL || '').trim() || 'gpt-4o-mini';
  const customValid = Boolean(customUrl && customKey && isSafePublicUrl(customUrl, true));

  return [
    {
      id: 'auto',
      name: 'Auto Pintar (Sambung Automatik)',
      tagline: 'Menyambung secara automatik ke penyedia AI terbaik yang aktif tanpa isi apa-apa kunci',
      freeTierNote: 'Mod lalai tanpa konfigurasi dengan pertukaran sandaran automatik',
      envVars: [],
      signupUrl: '',
      configured: true,
      requiresKey: false,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: true,
      models: [{ id: 'auto-smart', label: 'Mod Auto Pintar (Sambung Automatik)' }],
      defaultModel: 'auto-smart',
    },
    {
      id: 'gemini',
      name: 'Google Gemini',
      tagline: 'Laluan lalai AI Studio (pantas, carian web, multimodal, suara & live)',
      freeTierNote: 'Percuma terbina dalam AI Studio melalui GEMINI_API_KEY',
      envVars: ['GEMINI_API_KEY'],
      signupUrl: 'https://aistudio.google.com/apikey',
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [
        { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Pantas ~1s)' },
        { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Mendalam)' },
      ],
      defaultModel: 'gemini-3.5-flash-lite',
    },
    {
      id: 'cloudflare',
      name: 'Cloudflare Workers AI',
      tagline: '10,000 neuron percuma setiap hari untuk Chat LLM & Penjana Imej FLUX.1-schnell',
      freeTierNote: 'Isi CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN (Workers AI) di Settings > Secrets',
      envVars: ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'],
      signupUrl: 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai',
      configured: cfValid,
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: true,
      models: [
        { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Llama 3.3 70B FP8 Fast' },
        { id: '@cf/meta/llama-3.1-8b-instruct', label: 'Llama 3.1 8B Instruct' },
        { id: '@cf/qwen/qwen2.5-coder-32b-instruct', label: 'Qwen 2.5 Coder 32B' },
        { id: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b', label: 'DeepSeek R1 Distill 32B' },
      ],
      defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    },
    {
      id: 'groq',
      name: 'Groq Cloud',
      tagline: 'LPU Inference ultra-pantas untuk Llama 3.3 & Qwen percuma',
      freeTierNote: 'Peringkat percuma tanpa kad kredit (kunci di Groq Console)',
      envVars: ['GROQ_API_KEY'],
      signupUrl: 'https://console.groq.com/keys',
      configured: Boolean(process.env.GROQ_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [
        { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
        { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
        { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
      ],
      defaultModel: 'llama-3.3-70b-versatile',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter (:free)',
      tagline: 'Akses pelbagai model percuma (DeepSeek, Llama, Gemma, Mistral)',
      freeTierNote: 'Model berlabel :free percuma dengan kunci percuma OpenRouter',
      envVars: ['OPENROUTER_API_KEY'],
      signupUrl: 'https://openrouter.ai/keys',
      configured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [
        { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (:free)' },
        { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (:free)' },
        { id: 'google/gemma-3-27b-it:free', label: 'Gemma 3 27B (:free)' },
        { id: 'mistralai/mistral-small-3.1-24b-instruct:free', label: 'Mistral Small 3.1 (:free)' },
      ],
      defaultModel: 'deepseek/deepseek-chat-v3-0324:free',
    },
    {
      id: 'huggingface',
      name: 'Hugging Face Inference',
      tagline: 'Chat LLM terbuka & Penjana Imej FLUX.1-schnell percuma',
      freeTierNote: 'Token baca percuma dari Hugging Face Settings > Access Tokens',
      envVars: ['HUGGINGFACE_API_KEY'],
      signupUrl: 'https://huggingface.co/settings/tokens',
      configured: Boolean(process.env.HUGGINGFACE_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: true,
      models: [
        { id: 'meta-llama/Llama-3.3-70B-Instruct', label: 'Llama 3.3 70B Instruct' },
        { id: 'Qwen/Qwen2.5-72B-Instruct', label: 'Qwen 2.5 72B Instruct' },
      ],
      defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    },
    {
      id: 'cerebras',
      name: 'Cerebras Inference',
      tagline: 'Penjanaan token berkelajuan tinggi percuma untuk Llama 3.3',
      freeTierNote: 'Peringkat percuma pembangun tanpa kad kredit',
      envVars: ['CEREBRAS_API_KEY'],
      signupUrl: 'https://cloud.cerebras.ai/',
      configured: Boolean(process.env.CEREBRAS_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [
        { id: 'llama-3.3-70b', label: 'Llama 3.3 70B' },
        { id: 'llama3.1-8b', label: 'Llama 3.1 8B' },
      ],
      defaultModel: 'llama-3.3-70b',
    },
    {
      id: 'mistral',
      name: 'Mistral AI',
      tagline: 'Model Eropah pantas untuk sembang dan kod (Codestral / Mistral Small)',
      freeTierNote: 'Peringkat percuma La Plateforme (Experiment tier)',
      envVars: ['MISTRAL_API_KEY'],
      signupUrl: 'https://console.mistral.ai/api-keys/',
      configured: Boolean(process.env.MISTRAL_API_KEY?.trim()),
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [
        { id: 'mistral-small-latest', label: 'Mistral Small Latest' },
        { id: 'codestral-latest', label: 'Codestral Latest' },
      ],
      defaultModel: 'mistral-small-latest',
    },
    {
      id: 'pollinations',
      name: 'Pollinations AI',
      tagline: 'Penyambung terbuka untuk chat & Penjana Imej AI percuma',
      freeTierNote: 'Berfungsi terus tanpa kunci (had kadar awam) atau tambah POLLINATIONS_API_KEY',
      envVars: ['POLLINATIONS_API_KEY'],
      signupUrl: 'https://enter.pollinations.ai/',
      configured: true,
      requiresKey: false,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: true,
      models: [{ id: 'openai-fast', label: 'OpenAI-Fast (Percuma Terbuka)' }],
      defaultModel: 'openai-fast',
    },
    {
      id: 'custom',
      name: 'Penyambung Tersuai (OpenAI API)',
      tagline: 'Sambung Together, SiliconFlow, GitHub Models, atau mana-mana pelayan HTTPS serasi OpenAI',
      freeTierNote: 'Isi CUSTOM_AI_BASE_URL, CUSTOM_AI_API_KEY & CUSTOM_AI_MODEL dalam Secrets',
      envVars: ['CUSTOM_AI_BASE_URL', 'CUSTOM_AI_API_KEY', 'CUSTOM_AI_MODEL'],
      signupUrl: 'https://github.com/marketplace/models',
      configured: customValid,
      requiresKey: true,
      supportsChat: true,
      supportsStreaming: true,
      supportsImage: false,
      models: [{ id: customModel, label: customModel }],
      defaultModel: customModel,
    },
  ];
}

function resolveEndpointConfig(
  connectorId: ConnectorId,
  requestedModel?: string
): { endpoint: string; apiKey: string; model: string; extraHeaders?: Record<string, string> } {
  const info = getConnectorRegistry().find((c) => c.id === connectorId);
  const allowedModels = new Set((info?.models || []).map((m) => m.id));
  const fallbackModel = info?.defaultModel || 'openai-fast';
  const safeModel =
    connectorId === 'custom'
      ? (process.env.CUSTOM_AI_MODEL || '').trim() || fallbackModel
      : requestedModel && allowedModels.has(requestedModel)
        ? requestedModel
        : fallbackModel;

  switch (connectorId) {
    case 'cloudflare': {
      const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
      const apiKey = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
      if (!accountId || !apiKey) {
        throw new Error(
          'CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN belum diisi dalam Settings > Secrets.'
        );
      }
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(accountId)) {
        throw new Error('Format CLOUDFLARE_ACCOUNT_ID tidak sah.');
      }
      return {
        endpoint: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`,
        apiKey,
        model: safeModel,
      };
    }
    case 'groq': {
      const apiKey = (process.env.GROQ_API_KEY || '').trim();
      if (!apiKey) throw new Error('GROQ_API_KEY belum diisi dalam Settings > Secrets.');
      return {
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey,
        model: safeModel,
      };
    }
    case 'openrouter': {
      const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
      if (!apiKey) throw new Error('OPENROUTER_API_KEY belum diisi dalam Settings > Secrets.');
      return {
        endpoint: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey,
        model: safeModel,
        extraHeaders: {
          'HTTP-Referer': process.env.APP_URL || 'https://imran.ai',
          'X-Title': 'IMRAN AI Assistant',
        },
      };
    }
    case 'huggingface': {
      const apiKey = (process.env.HUGGINGFACE_API_KEY || '').trim();
      if (!apiKey) throw new Error('HUGGINGFACE_API_KEY belum diisi dalam Settings > Secrets.');
      return {
        endpoint: 'https://router.huggingface.co/v1/chat/completions',
        apiKey,
        model: safeModel,
      };
    }
    case 'cerebras': {
      const apiKey = (process.env.CEREBRAS_API_KEY || '').trim();
      if (!apiKey) throw new Error('CEREBRAS_API_KEY belum diisi dalam Settings > Secrets.');
      return {
        endpoint: 'https://api.cerebras.ai/v1/chat/completions',
        apiKey,
        model: safeModel,
      };
    }
    case 'mistral': {
      const apiKey = (process.env.MISTRAL_API_KEY || '').trim();
      if (!apiKey) throw new Error('MISTRAL_API_KEY belum diisi dalam Settings > Secrets.');
      return {
        endpoint: 'https://api.mistral.ai/v1/chat/completions',
        apiKey,
        model: safeModel,
      };
    }
    case 'pollinations': {
      const apiKey = (process.env.POLLINATIONS_API_KEY || '').trim();
      return {
        endpoint: 'https://text.pollinations.ai/openai',
        apiKey,
        model: safeModel,
      };
    }
    case 'custom': {
      const baseUrl = (process.env.CUSTOM_AI_BASE_URL || '').trim().replace(/\/+$/, '');
      const apiKey = (process.env.CUSTOM_AI_API_KEY || '').trim();
      if (!baseUrl || !apiKey) {
        throw new Error('CUSTOM_AI_BASE_URL dan CUSTOM_AI_API_KEY perlu diisi dalam Settings > Secrets.');
      }
      if (!isSafePublicUrl(baseUrl, true)) {
        throw new Error('CUSTOM_AI_BASE_URL mesti URL HTTPS awam yang sah.');
      }
      const endpoint = baseUrl.endsWith('/chat/completions')
        ? baseUrl
        : `${baseUrl}/chat/completions`;
      return {
        endpoint,
        apiKey,
        model: safeModel,
      };
    }
    default:
      throw new Error('Penyambung AI tidak dikenali.');
  }
}

export async function streamOpenAiCompatibleChat(params: {
  connectorId: ConnectorId;
  model?: string;
  messages: OpenAiChatMessage[];
  onDelta: (text: string) => void;
}): Promise<string> {
  const { endpoint, apiKey, model, extraHeaders } = resolveEndpointConfig(
    params.connectorId,
    params.model
  );

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: params.messages,
      stream: true,
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(
      `Penyambung ${params.connectorId} memulangkan ralat (${resp.status}): ${errBody.slice(0, 240)}`
    );
  }

  const contentType = resp.headers.get('content-type') || '';
  if (!resp.body || contentType.includes('application/json')) {
    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content || '';
    if (text) params.onDelta(text);
    return text;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
        };
        const chunk =
          parsed.choices?.[0]?.delta?.content ??
          parsed.choices?.[0]?.message?.content ??
          '';
        if (chunk) {
          fullText += chunk;
          params.onDelta(chunk);
        }
      } catch {
        // ignore partial SSE chunks
      }
    }
  }

  return fullText;
}

export async function generateOpenAiCompatibleText(params: {
  connectorId: ConnectorId;
  model?: string;
  systemInstruction: string;
  prompt: string;
}): Promise<string> {
  const { endpoint, apiKey, model, extraHeaders } = resolveEndpointConfig(
    params.connectorId,
    params.model
  );

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.prompt },
      ],
      stream: false,
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(
      `Penyambung ${params.connectorId} memulangkan ralat (${resp.status}): ${errBody.slice(0, 240)}`
    );
  }

  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content || '';
}

export function getAutoTextCandidates(): Array<{
  connectorId: Exclude<ConnectorId, 'auto'>;
  model?: string;
}> {
  const registry = getConnectorRegistry();
  const byId = new Map(registry.map((c) => [c.id, c]));
  const priorityOrder: Array<Exclude<ConnectorId, 'auto'>> = [
    'gemini',
    'groq',
    'cloudflare',
    'cerebras',
    'mistral',
    'openrouter',
    'huggingface',
    'custom',
  ];

  const candidates: Array<{ connectorId: Exclude<ConnectorId, 'auto'>; model?: string }> = [];
  for (const id of priorityOrder) {
    const info = byId.get(id);
    if (info?.configured) {
      candidates.push({ connectorId: id, model: info.defaultModel });
    }
  }
  // Always ensure zero-key Pollinations AI is available as automatic fallback
  candidates.push({ connectorId: 'pollinations', model: 'openai-fast' });
  return candidates;
}

export async function testConnectorConnection(
  connectorId: ConnectorId,
  aiClient: GoogleGenAI
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const start = Date.now();
  try {
    if (connectorId === 'auto') {
      const candidates = getAutoTextCandidates();
      for (const candidate of candidates) {
        const probe = await testConnectorConnection(candidate.connectorId, aiClient);
        if (probe.ok) {
          const info = getConnectorRegistry().find((c) => c.id === candidate.connectorId);
          return {
            ok: true,
            latencyMs: Date.now() - start,
            message: `Sambungan automatik aktif melalui ${info?.name || candidate.connectorId}.`,
          };
        }
      }
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: 'Tiada penyambung bertindak balas buat masa ini. Sila cuba sebentar lagi.',
      };
    }

    if (connectorId === 'gemini') {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        return {
          ok: false,
          latencyMs: Date.now() - start,
          message: 'GEMINI_API_KEY tidak tersedia pada pelayan.',
        };
      }
      const res = await aiClient.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: 'Balas tepat dengan perkataan: OK',
        store: false,
      });
      return {
        ok: Boolean(res.output_text),
        latencyMs: Date.now() - start,
        message: 'Sambungan Google Gemini berfungsi dengan lancar.',
      };
    }

    const reply = await generateOpenAiCompatibleText({
      connectorId,
      systemInstruction: 'You are a terse connectivity probe.',
      prompt: 'Reply with OK only.',
    });
    return {
      ok: reply.trim().length > 0,
      latencyMs: Date.now() - start,
      message: `Sambungan ${connectorId} berjaya (${reply.trim().slice(0, 40)}).`,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : 'Ujian sambungan gagal.',
    };
  }
}

export async function generateFreeStudioImage(params: {
  prompt: string;
  style: string;
  connector: 'auto' | 'pollinations' | 'huggingface' | 'cloudflare';
}): Promise<{ imageDataUrl: string; mimeType: string; providerUsed: string }> {
  if (params.connector === 'auto') {
    const registry = getConnectorRegistry();
    const order: Array<'cloudflare' | 'huggingface' | 'pollinations'> = [];
    if (registry.find((c) => c.id === 'cloudflare')?.configured) order.push('cloudflare');
    if (registry.find((c) => c.id === 'huggingface')?.configured) order.push('huggingface');
    order.push('pollinations');

    let lastErr: unknown;
    for (const candidate of order) {
      try {
        return await generateFreeStudioImage({
          prompt: params.prompt,
          style: params.style,
          connector: candidate,
        });
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Gagal menjana imej automatik.');
  }

  const fullPrompt = `${params.prompt.trim()}, ${params.style} style, high detail, crisp composition`;

  if (params.connector === 'cloudflare') {
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const cfToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
    if (!accountId || !cfToken) {
      throw new Error(
        'CLOUDFLARE_ACCOUNT_ID dan CLOUDFLARE_API_TOKEN belum diisi dalam Settings > Secrets.'
      );
    }
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(accountId)) {
      throw new Error('Format CLOUDFLARE_ACCOUNT_ID tidak sah.');
    }

    const resp = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt: fullPrompt, num_steps: 4 }),
        signal: AbortSignal.timeout(45000),
      }
    );

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`Cloudflare Image API (${resp.status}): ${txt.slice(0, 200)}`);
    }

    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = (await resp.json()) as {
        result?: { image?: string };
        errors?: Array<{ message?: string }>;
      };
      const base64Img = json.result?.image;
      if (!base64Img || typeof base64Img !== 'string') {
        const msg = json.errors?.[0]?.message || 'Tiada data imej daripada Cloudflare Workers AI.';
        throw new Error(msg);
      }
      return {
        imageDataUrl: `data:image/jpeg;base64,${base64Img}`,
        mimeType: 'image/jpeg',
        providerUsed: 'Cloudflare Workers AI (FLUX.1-schnell)',
      };
    }

    const mimeType = contentType || 'image/png';
    const buf = Buffer.from(await resp.arrayBuffer());
    return {
      imageDataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
      mimeType,
      providerUsed: 'Cloudflare Workers AI (FLUX.1-schnell)',
    };
  }

  if (params.connector === 'huggingface') {
    const hfKey = (process.env.HUGGINGFACE_API_KEY || '').trim();
    if (!hfKey) {
      throw new Error(
        'HUGGINGFACE_API_KEY belum diisi dalam Settings > Secrets. Anda boleh pilih Pollinations AI atau tambah token percuma Hugging Face.'
      );
    }

    const resp = await fetch(
      'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: fullPrompt }),
        signal: AbortSignal.timeout(45000),
      }
    );

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`Hugging Face Image API (${resp.status}): ${txt.slice(0, 200)}`);
    }

    const mimeType = resp.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await resp.arrayBuffer());
    return {
      imageDataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
      mimeType,
      providerUsed: 'Hugging Face (FLUX.1-schnell)',
    };
  }

  const pollKey = (process.env.POLLINATIONS_API_KEY || '').trim();
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    fullPrompt
  )}?width=768&height=512&nologo=true&model=flux`;
  const resp = await fetch(url, {
    headers: pollKey ? { Authorization: `Bearer ${pollKey}` } : undefined,
    signal: AbortSignal.timeout(35000),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    if (resp.status === 402 || resp.status === 429) {
      throw new Error('Had kadar pelayan imej terbuka dicapai sementara (1 imej setiap 45 saat). Sila tunggu sebentar dan cuba lagi.');
    }
    throw new Error(`Pollinations Image API (${resp.status}): ${txt.slice(0, 200)}`);
  }

  const mimeType = (resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!mimeType.startsWith('image/')) {
    throw new Error('Pelayan imej tidak memulangkan fail gambar yang sah.');
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length < 256) {
    throw new Error('Fail gambar yang diterima terlalu kecil.');
  }
  return {
    imageDataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
    mimeType,
    providerUsed: 'Pollinations AI (Flux Percuma)',
  };
}
