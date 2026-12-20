import { ChatMessage, ChatTone, Conversation, SavedNote } from '../types';

export interface OfflineReplyResult {
  content: string;
  imageUrl?: string;
  imagePrompt?: string;
  suggestions: string[];
}

/**
 * Safe recursive-descent arithmetic parser (no eval / new Function).
 * Supports +, -, *, /, %, ^, and parentheses.
 */
function safeEvaluateMath(rawExpr: string): number | null {
  const cleaned = rawExpr
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '')
    .trim();

  if (!/^[0-9+\-*/().%\s^]+$/.test(cleaned)) return null;
  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()%^]/g);
  if (!tokens || tokens.length < 2) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') {
        if (rhs === 0) throw new Error('div0');
        val /= rhs;
      } else {
        val %= rhs;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parsePrimary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('eof');
    if (tok === '-') {
      consume();
      return -parsePrimary();
    }
    if (tok === '+') {
      consume();
      return parsePrimary();
    }
    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') throw new Error('paren');
      consume();
      return val;
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      consume();
      return Number(tok);
    }
    throw new Error('bad');
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 1_000_000) / 1_000_000;
  } catch {
    return null;
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function buildOfflineSvgImage(prompt: string): string {
  const lower = prompt.toLowerCase();
  const label = escapeXml(prompt.trim().slice(0, 62) || 'Ilustrasi IMRAN AI');

  if (/\b(rumah|banglo|house|home|villa|kotej|pondok)\b/i.test(lower)) {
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
  <rect x="180" y="454" width="408" height="36" rx="18" fill="#0F172A" opacity="0.68"/>
  <text x="384" y="477" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${label}</text>
</svg>`;
    return `data:image/svg+xml;base64,${utf8ToBase64(svg)}`;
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
  <rect x="180" y="454" width="408" height="36" rx="18" fill="#0F172A" opacity="0.72"/>
  <text x="384" y="477" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${label}</text>
</svg>`;
    return `data:image/svg+xml;base64,${utf8ToBase64(svg)}`;
  }

  if (/\b(gunung|mountain|pantai|sunset|matahari|laut|alam|pemandangan)\b/i.test(lower)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512" viewBox="0 0 768 512">
  <defs>
    <linearGradient id="sunset" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#312E81"/>
      <stop offset="55%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#FDE047"/>
    </linearGradient>
  </defs>
  <rect width="768" height="360" fill="url(#sunset)"/>
  <circle cx="384" cy="252" r="70" fill="#FEF08A"/>
  <polygon points="0,360 190,170 390,360" fill="#1E293B"/>
  <polygon points="270,360 490,145 710,360" fill="#0F172A"/>
  <polygon points="520,360 660,210 768,360" fill="#334155"/>
  <rect y="360" width="768" height="152" fill="#0284C7"/>
  <path d="M290 390 Q384 378 478 390 M318 422 Q384 412 450 422" stroke="#FEF08A" stroke-width="4" fill="none" stroke-linecap="round"/>
  <rect x="180" y="454" width="408" height="36" rx="18" fill="#0F172A" opacity="0.68"/>
  <text x="384" y="477" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${label}</text>
</svg>`;
    return `data:image/svg+xml;base64,${utf8ToBase64(svg)}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512" viewBox="0 0 768 512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1320"/>
      <stop offset="50%" stop-color="#132A3E"/>
      <stop offset="100%" stop-color="#0F766E"/>
    </linearGradient>
  </defs>
  <rect width="768" height="512" fill="url(#bg)"/>
  <circle cx="384" cy="210" r="88" fill="none" stroke="#34D399" stroke-width="3" opacity="0.7"/>
  <circle cx="384" cy="210" r="56" fill="#10B981" opacity="0.22"/>
  <path d="M338 232 L368 194 L394 220 L414 202 L438 232 Z" fill="#34D399"/>
  <circle cx="364" cy="182" r="9" fill="#A7F3D0"/>
  <text x="384" y="344" text-anchor="middle" fill="#ECFEFF" font-family="system-ui, sans-serif" font-size="22" font-weight="700">Ilustrasi Luar Talian IMRAN AI</text>
  <text x="384" y="380" text-anchor="middle" fill="#CBD5E1" font-family="system-ui, sans-serif" font-size="14">${label}</text>
</svg>`;
  return `data:image/svg+xml;base64,${utf8ToBase64(svg)}`;
}

function toneSuffix(tone: ChatTone): string {
  switch (tone) {
    case 'gembira':
      return ' 😄✨';
    case 'gelak':
      return ' 😂🤣';
    case 'serius':
      return ' 🎯';
    case 'sedih':
      return ' 😢💙';
    case 'santai':
      return ' 😊👍';
    default:
      return ' 😊';
  }
}

export function generateOfflineAssistantReply(params: {
  prompt: string;
  tone: ChatTone;
  notes: SavedNote[];
  conversations: Conversation[];
  messagesByConv: Record<string, ChatMessage[]>;
  reason?: 'offline' | 'unreachable';
}): OfflineReplyResult {
  const raw = params.prompt.trim();
  const lower = raw.toLowerCase();
  const emo = toneSuffix(params.tone);
  const badge =
    params.reason === 'unreachable'
      ? '> *Mod Luar Talian / Sandaran Tempatan — Pelayan tidak dapat dicapai buat sementara.*'
      : '> *Mod Luar Talian — Dijawab terus dari peranti anda tanpa internet.*';

  // 1. Image request offline -> real downloadable SVG artwork
  if (
    /\b(buat(?:kan)?|cipta(?:kan)?|lukis(?:kan)?|jana(?:kan)?|hasil(?:kan)?|nak|generate|create|draw|make)\s+(?:lah\s+|saya\s+|satu\s+|sebuah\s+)?(gambar|imej|ilustrasi|foto|lukisan|poster|image|picture|photo|drawing)\b/i.test(
      lower
    ) ||
    /^(gambar|imej|lukis)\s+\S+/i.test(lower)
  ) {
    const svgUrl = buildOfflineSvgImage(raw);
    return {
      content: `${badge}\n\nSiap! Ini ialah ilustrasi vektor SVG untuk **"${raw}"** yang dijana terus tanpa internet.${emo}\n\nAnda boleh tekan **Muat Turun** pada gambar di atas. Apabila internet kembali aktif, hantar semula prompt ini untuk menjana imej fotorealistik penuh!`,
      imageUrl: svgUrl,
      imagePrompt: raw,
      suggestions: ['Buat fail HTML laman utama', 'Buat skrip Python asas', 'Semak nota simpanan saya'],
    };
  }

  // 2. Date & time
  if (/\b(tarikh|hari ini|hari apa|jam berapa|pukul berapa|masa sekarang|waktu sekarang|date|time)\b/i.test(lower)) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('ms-MY', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const timeStr = now.toLocaleTimeString('ms-MY', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return {
      content: `${badge}\n\nSekarang ialah **${timeStr}** pada hari **${dateStr}**.${emo}`,
      suggestions: ['Kira 125 * 48', 'Buat fail nota harian', 'Buat gambar rumah'],
    };
  }

  // 3. Percent calculation: "25% daripada 400"
  const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*(?:daripada|dari|of)\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    const base = Number(pctMatch[2]);
    const ans = Math.round(((pct / 100) * base) * 1_000_000) / 1_000_000;
    return {
      content: `${badge}\n\n**${pct}%** daripada **${base}** ialah **${ans}**.${emo}`,
      suggestions: ['Kira (500 + 250) * 1.06', 'Buat fail CSV bajet', 'Tunjuk masa sekarang'],
    };
  }

  // 4. Math expression
  const mathCandidate = raw
    .replace(/^(kira(?:kan)?|berapa|calculate|solve|hasil)\s*/i, '')
    .replace(/[=?]+$/g, '')
    .trim();
  const mathVal = safeEvaluateMath(mathCandidate);
  if (mathVal !== null) {
    return {
      content: `${badge}\n\nKeputusan pengiraan:\n\n\`${mathCandidate} = ${mathVal}\`${emo}`,
      suggestions: ['25% daripada 400', 'Masa sekarang', 'Buat skrip Python kalkulator'],
    };
  }

  // 5. File / code / script creation templates offline
  if (/\b(buat(?:kan)?|tulis|cipta|jana|hasil|create|make|write)\b/i.test(lower) && /\b(fail|file|kod|code|skrip|script|html|python|javascript|bash|shell|csv|json|sql|nota|dokumen|markdown|txt)\b/i.test(lower)) {
    if (/\b(html|laman|web|website)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah templat fail HTML lengkap yang sedia dimuat turun dan dipratonton terus luar talian!${emo}\n\n\`\`\`html:laman_utama.html
<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Laman IMRAN AI</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 32px; background: #0f172a; color: #f8fafc; }
    .card { max-width: 640px; margin: 0 auto; background: #1e293b; border-radius: 16px; padding: 28px; box-shadow: 0 12px 32px rgba(0,0,0,0.35); }
    h1 { margin-top: 0; color: #34d399; }
    button { background: #10b981; color: #fff; border: 0; padding: 10px 18px; border-radius: 10px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Selamat Datang</h1>
    <p>Fail ini dijana terus oleh IMRAN AI untuk: ${raw.replace(/</g, '&lt;')}</p>
    <button onclick="document.getElementById('msg').textContent='Butang berjaya ditekan!'">Tekan Saya</button>
    <p id="msg"></p>
  </div>
</body>
</html>
\`\`\``,
        suggestions: ['Buat skrip Python', 'Buat fail CSV', 'Buat gambar rumah'],
      };
    }

    if (/\b(python|py)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah skrip Python sedia guna yang boleh anda muat turun sebagai fail \`.py\`!${emo}\n\n\`\`\`python:skrip_imran.py
"""Skrip Python yang dijana oleh IMRAN AI (${raw.replace(/"/g, "'")})"""

def main():
    print("Halo dari IMRAN AI!")
    nama = input("Masukkan nama anda: ").strip() or "Pengguna"
    print(f"Selamat datang, {nama}!")

if __name__ == "__main__":
    main()
\`\`\``,
        suggestions: ['Buat fail HTML laman utama', 'Buat skrip Bash backup', 'Buat fail JSON'],
      };
    }

    if (/\b(bash|shell|sh|backup)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah skrip Bash yang sedia dimuat turun dan dijalankan pada Linux/macOS.${emo}\n\n\`\`\`bash:skrip_backup.sh
#!/usr/bin/env bash
set -euo pipefail

SUMBER="\${1:-./dokumen}"
DEST="\${2:-./sandaran}"
TARIKH="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$DEST"
tar -czf "$DEST/backup_$TARIKH.tar.gz" "$SUMBER"
echo "Sandaran siap: $DEST/backup_$TARIKH.tar.gz"
\`\`\``,
        suggestions: ['Buat skrip Python', 'Buat fail CSV', 'Buat fail TXT nota'],
      };
    }

    if (/\b(csv|excel|jadual)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah fail CSV sedia dimuat turun dan dibuka dalam Excel atau Google Sheets.${emo}\n\n\`\`\`csv:data_imran.csv
Bil,Perkara,Kategori,Jumlah_RM,Status
1,Perbelanjaan Harian,Asas,50.00,Selesai
2,Bil Internet,Utiliti,99.00,Belum
3,Simpanan,Tabung,200.00,Selesai
\`\`\``,
        suggestions: ['Buat fail JSON', 'Buat fail HTML', 'Kira 50 + 99 + 200'],
      };
    }

    if (/\b(json|konfigurasi|config)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah fail JSON sedia dimuat turun.${emo}\n\n\`\`\`json:konfigurasi.json
{
  "app": "IMRAN AI",
  "mod": "luar_talian",
  "nota": "${raw.replace(/["\\]/g, '')}",
  "aktif": true
}
\`\`\``,
        suggestions: ['Buat fail JavaScript', 'Buat fail TXT', 'Semak masa sekarang'],
      };
    }

    if (/\b(js|javascript|node)\b/i.test(lower)) {
      return {
        content: `${badge}\n\nIni ialah skrip JavaScript sedia dimuat turun.${emo}\n\n\`\`\`javascript:skrip_imran.js
// Dijana oleh IMRAN AI untuk: ${raw}
function sapa(nama = 'Pengguna') {
  const masa = new Date().toLocaleString('ms-MY');
  console.log(\`Halo \${nama}! Masa sekarang: \${masa}\`);
}

sapa();
\`\`\``,
        suggestions: ['Buat fail HTML', 'Buat skrip Python', 'Buat fail CSV'],
      };
    }

    return {
      content: `${badge}\n\nIni ialah fail teks lengkap sedia dimuat turun.${emo}\n\n\`\`\`text:dokumen_imran.txt
TAJUK: ${raw}
TARIKH: ${new Date().toLocaleString('ms-MY')}

1. Ringkasan Permintaan
   ${raw}

2. Tindakan Seterusnya
   - Semak dan kemas kini isi kandungan mengikut keperluan.
   - Sambung ke internet untuk janaan AI penuh jika diperlukan.
\`\`\``,
      suggestions: ['Buat fail HTML laman utama', 'Buat skrip Python', 'Buat fail CSV'],
    };
  }

  // 6. Search local saved notes or past chat messages
  if (/\b(nota|cari nota|simpanan|sejarah|ingat|chat lepas)\b/i.test(lower)) {
    const queryWords = lower
      .replace(/\b(cari|nota|simpanan|saya|dalam|sejarah|chat|lepas|ingat|apa|ada)\b/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    const matchedNotes = params.notes.filter((n) => {
      if (queryWords.length === 0) return true;
      const hay = `${n.title} ${n.content}`.toLowerCase();
      return queryWords.some((w) => hay.includes(w));
    });

    if (matchedNotes.length > 0) {
      const list = matchedNotes
        .slice(0, 5)
        .map((n, i) => `${i + 1}. **${n.title}** — ${n.content.slice(0, 120)}`)
        .join('\n');
      return {
        content: `${badge}\n\nSaya jumpa **${matchedNotes.length}** nota tempatan pada peranti anda:${emo}\n\n${list}`,
        suggestions: ['Buat fail TXT nota', 'Tunjuk masa sekarang', 'Kira 100 * 1.08'],
      };
    }

    const totalConvs = params.conversations.length;
    const totalMsgs = Object.values(params.messagesByConv).reduce((sum, arr) => sum + arr.length, 0);
    return {
      content: `${badge}\n\nTiada nota yang sepadan ditemui. Buat masa ini terdapat **${totalConvs} perbualan** dan **${totalMsgs} mesej** tersimpan secara tempatan pada peranti anda.${emo}`,
      suggestions: ['Buat fail TXT', 'Tunjuk masa sekarang', 'Buat gambar rumah'],
    };
  }

  // 7. Greetings & casual chat
  if (/^(hai|hi|hello|halo|assalamualaikum|salam|selamat pagi|selamat petang|selamat malam|apa khabar|test|testing)\b/i.test(lower)) {
    const greet = /assalamualaikum|salam/i.test(lower)
      ? 'Waalaikumussalam!'
      : 'Hai!';
    const reply =
      params.tone === 'gelak'
        ? `${greet} Walaupun internet tengah berehat macam cuti panjang, saya tetap standby kat sini nak teman borak! 😂`
        : params.tone === 'gembira'
          ? `${greet} Seronok dapat borak dengan anda walaupun luar talian! Ada apa yang boleh saya bantu hari ini? 😄🎉`
          : params.tone === 'serius'
            ? `${greet} Sistem berada dalam mod luar talian. Fungsi asas, pengiraan, nota tempatan dan templat fail tersedia. 🎯`
            : params.tone === 'sedih'
              ? `${greet} Saya ada di sini menemani anda walaupun tiada sambungan internet sekarang. Luahkan saja apa yang terbuku ya. 😢💙`
              : `${greet} Saya sedia membantu walaupun tanpa internet — boleh kira matematik, buat gambar vektor SVG, bina fail/skrip/kod templat, semak tarikh/masa, dan cari nota simpanan anda.${emo}`;
    return {
      content: `${badge}\n\n${reply}`,
      suggestions: ['Buat gambar rumah', 'Buat fail HTML laman utama', 'Kira 25% daripada 400'],
    };
  }

  // 8. Guaranteed helpful fallback response (never empty!)
  return {
    content: `${badge}\n\nSaya menerima mesej anda: **"${raw}"**.${emo}\n\nBuat masa ini sambungan internet / pelayan tidak aktif, namun anda masih boleh gunakan fungsi luar talian ini terus sekarang:\n- **Cipta gambar SVG** (contoh: *buat gambar rumah*, *buat gambar kereta*, *buat gambar pantai*)\n- **Cipta fail, kod & skrip** (contoh: *buat file HTML*, *buat skrip Python*, *buat fail CSV*, *buat fail Bash*)\n- **Pengiraan tepat** (contoh: *125 * 48 + 200* atau *25% daripada 400*)\n- **Tarikh & masa semasa** atau **semak nota tempatan**\n\nUntuk jawapan AI penuh dan carian web masa nyata, pastikan internet bersambung dan tekan **Cuba semula** pada mesej ini.`,
    suggestions: ['Buat gambar rumah', 'Buat skrip Python', 'Tunjuk masa sekarang'],
  };
}
