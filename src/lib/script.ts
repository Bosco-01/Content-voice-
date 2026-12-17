/**
 * Script helpers shared by the studio (client) and the generator (server).
 * Pause markers: = 0.6 s, [long pause] = 1.2 s.
 */
export const PAUSE_RE = /\[(long\s+)?pause\]/gi;

export type Piece = { kind: "text"; text: string } | { kind: "pause"; seconds: number };

export function hasPauses(text: string) {
  PAUSE_RE.lastIndex = 0;
  return PAUSE_RE.test(text);
}

export function stripPauses(text: string) {
  return text.replace(PAUSE_RE, " ").replace(/[ \t]{2,}/g, " ").trim();
}

/** Splits a script into speakable chunks (≤ maxChunk chars, cut at sentence ends) and pauses. */
export function toPieces(text: string, maxChunk = 2400): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  PAUSE_RE.lastIndex = 0;
  for (const m of text.matchAll(PAUSE_RE)) {
    pushText(out, text.slice(last, m.index), maxChunk);
    out.push({ kind: "pause", seconds: m[1] ? 1.2 : 0.6 });
    last = (m.index ?? 0) + m[0].length;
  }
  pushText(out, text.slice(last), maxChunk);
  return out;
}

function pushText(out: Piece[], raw: string, maxChunk: number) {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return;
  if (text.length <= maxChunk) {
    out.push({ kind: "text", text });
    return;
  }
  const sentences = text.match(/[^.!?…]+[.!?…]+["'”’)]*\s*|[^.!?…]+$/g) ?? [text];
  let buf = "";
  for (const s of sentences) {
    if ((buf + s).length > maxChunk && buf) {
      out.push({ kind: "text", text: buf.trim() });
      buf = "";
    }
    if (s.length > maxChunk) {
      for (let i = 0; i < s.length; i += maxChunk) out.push({ kind: "text", text: s.slice(i, i + maxChunk).trim() });
    } else buf += s;
  }
  if (buf.trim()) out.push({ kind: "text", text: buf.trim() });
}

/**
 * Short sample lines keyed by the language codes the backend's gTTS options return.
 * gTTS speaks the supplied text; it does not translate it.
 */
export const SAMPLE_SCRIPTS: Record<string, string> = {
  en: "Welcome to ContentVoice. Type your script, pick a voice and listen to natural-sounding audio in seconds.",
  fr: "Bienvenue sur ContentVoice. Écrivez votre texte, choisissez une voix et écoutez un audio naturel en quelques secondes.",
  es: "Bienvenido a ContentVoice. Escribe tu texto, elige una voz y escucha un audio natural en segundos.",
  pt: "Bem-vindo ao ContentVoice. Escreva o seu texto, escolha uma voz e ouça um áudio natural em segundos.",
  de: "Willkommen bei ContentVoice. Schreiben Sie Ihren Text, wählen Sie eine Stimme und hören Sie sich natürliches Audio an.",
  it: "Benvenuto su ContentVoice. Scrivi il tuo testo, scegli una voce e ascolta un audio naturale in pochi secondi.",
  nl: "Welkom bij ContentVoice. Typ je tekst, kies een stem en beluister natuurlijke audio in enkele seconden.",
  ru: "Добро пожаловать в ContentVoice. Введите текст, выберите голос и прослушайте естественное аудио за несколько секунд.",
  ja: "ContentVoiceへようこそ。テキストを入力し、声を選んで、自然な音声を数秒で再生できます。",
  ko: "ContentVoice에 오신 것을 환영합니다. 텍스트를 입력하고 목소리를 선택하면 자연스러운 오디오를 몇 초 만에 들을 수 있습니다.",
  "zh-CN": "欢迎使用 ContentVoice。输入您的文本，选择声音，几秒钟内即可收听自然的音频。",
  "zh-TW": "歡迎使用 ContentVoice。輸入您的文字，選擇聲音，幾秒鐘內即可聆聽自然的音訊。",
  ar: "مرحبًا بك في ContentVoice. اكتب النص، واختر صوتًا، واستمع إلى صوت طبيعي خلال ثوانٍ.",
  hi: "ContentVoice में आपका स्वागत है। अपना टेक्स्ट लिखें, आवाज़ चुनें और कुछ ही सेकंड में प्राकृतिक ऑडियो सुनें।",
  id: "Selamat datang di ContentVoice. Tulis teks Anda, pilih suara, dan dengarkan audio alami dalam hitungan detik.",
  tr: "ContentVoice'a hoş geldiniz. Metninizi yazın, bir ses seçin ve doğal sesi saniyeler içinde dinleyin.",
  pl: "Witamy w ContentVoice. Wpisz swój tekst, wybierz głos i posłuchaj naturalnego dźwięku w kilka sekund.",
  sv: "Välkommen till ContentVoice. Skriv din text, välj en röst och lyssna på naturligt ljud inom några sekunder.",
  da: "Velkommen til ContentVoice. Skriv din tekst, vælg en stemme, og lyt til naturlig lyd på få sekunder.",
  no: "Velkommen til ContentVoice. Skriv teksten din, velg en stemme, og hør naturlig lyd i løpet av sekunder.",
  fi: "Tervetuloa ContentVoiceen. Kirjoita tekstisi, valitse ääni ja kuuntele luonnollista ääntä sekunneissa.",
};

/** Sample line for a language code from the API, falling back to English only if the code is unknown. */
export function sampleTextFor(code: string) {
  return SAMPLE_SCRIPTS[code] ?? SAMPLE_SCRIPTS.en;
}
