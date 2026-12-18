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

/**
 * Longer sample lines for audio previews: the backend preview endpoint requires
 * at least 30 whitespace-separated words. CJK lines are lightly spaced so the
 * backend's word counter accepts them; the displayed sample stays natural.
 */
export const SAMPLE_AUDIO_SCRIPTS: Record<string, string> = {
  en: "Welcome to ContentVoice. Type your script, pick a voice and listen to natural-sounding audio in seconds. Create voiceovers for videos, adverts, announcements, lessons and more in many languages and accents.",
  fr: "Bienvenue sur ContentVoice. Écrivez votre texte, choisissez une voix et écoutez un audio naturel en quelques secondes. Créez des voix off pour des vidéos, des publicités, des annonces et des cours dans de nombreuses langues et accents.",
  es: "Bienvenido a ContentVoice. Escribe tu texto, elige una voz y escucha un audio natural en segundos. Crea locuciones para vídeos, anuncios, avisos, lecciones y proyectos en muchos idiomas y acentos.",
  pt: "Bem-vindo ao ContentVoice. Escreva o seu texto, escolha uma voz e ouça um áudio natural em segundos. Crie locuções para vídeos, anúncios, avisos e aulas em muitos idiomas e sotaques.",
  de: "Willkommen bei ContentVoice. Schreiben Sie Ihren Text, wählen Sie eine Stimme und hören Sie sich natürliches Audio an. Erstellen Sie Voiceovers für Videos, Anzeigen, Ansagen und Unterricht in vielen Sprachen und Akzenten.",
  it: "Benvenuto su ContentVoice. Scrivi il tuo testo, scegli una voce e ascolta un audio naturale in pochi secondi. Crea voci fuori campo per video, annunci, avvisi e lezioni in molte lingue e accenti.",
  nl: "Welkom bij ContentVoice. Typ je tekst, kies een stem en beluister natuurlijke audio in enkele seconden. Maak voice-overs voor video's, advertenties, aankondigingen, lessen en projecten in vele talen en accenten.",
  ru: "Добро пожаловать в ContentVoice. Введите текст, выберите голос и прослушайте естественное аудио за несколько секунд. Создавайте озвучку для видео, рекламы, объявлений и уроков на разных языках и с разными акцентами.",
  ja: "ContentVoice へ ようこそ 。 テキスト を 入力 し 、 声 を 選ん で 、 自然 な 音声 を 数 秒 で 聞く こと が でき ます 。 動画 や 広告 の 声 も 簡単 です 。",
  ko: "ContentVoice에 오신 것을 환영합니다. 텍스트를 입력하고 목소리를 선택하면 자연스러운 오디오를 몇 초 만에 들을 수 있습니다. 동영상, 광고, 안내 및 수업을 위한 음성 해설을 다양한 언어와 억양으로 쉽게 만들어 보세요.",
  "zh-CN": "欢迎 使用 ContentVoice 。 输入 您 的 文本 ， 选择 声音 ， 几 秒钟 内 即可 收听 自然 的 音频 。 为 视频 、 广告 、 公告 和 课程 制作 配音 ， 简单 又 快速 。",
  "zh-TW": "歡迎 使用 ContentVoice 。 輸入 您 的 文字 ， 選擇 聲音 ， 幾 秒鐘 內 即可 聆聽 自然 的 音訊 。 為 影片 、 廣告 、 公告 和 課程 製作 配音 ， 簡單 又 快速 。",
  ar: "مرحبًا بك في ContentVoice. اكتب النص، واختر صوتًا، واستمع إلى صوت طبيعي خلال ثوانٍ. أنشئ تعليقات صوتية للفيديوهات والإعلانات والتنبيهات والدروس والمشاريع بعدة لغات ولهجات مختلفة وبكل سهولة تامة جدًا.",
  hi: "ContentVoice में आपका स्वागत है। अपना टेक्स्ट लिखें, आवाज़ चुनें और कुछ ही सेकंड में प्राकृतिक ऑडियो सुनें। वीडियो, विज्ञापन, घोषणाओं और पाठों के लिए कई भाषाओं और लहजों में वॉइसओवर बनाएं।",
  id: "Selamat datang di ContentVoice. Tulis teks Anda, pilih suara, dan dengarkan audio alami dalam hitungan detik. Buat sulih suara untuk video, iklan, pengumuman, dan pelajaran dalam banyak bahasa dan aksen.",
  tr: "ContentVoice'a hoş geldiniz. Metninizi yazın, bir ses seçin ve doğal sesi saniyeler içinde dinleyin. Videolar, reklamlar, duyurular, dersler ve projeler için birçok dilde ve aksanda kolayca ve hızlıca seslendirme oluşturun.",
  pl: "Witamy w ContentVoice. Wpisz swój tekst, wybierz głos i posłuchaj naturalnego dźwięku w kilka sekund. Twórz profesjonalnego lektora do filmów, reklam, ogłoszeń, lekcji i projektów w wielu językach i akcentach.",
  sv: "Välkommen till ContentVoice. Skriv din text, välj en röst och lyssna på naturligt ljud inom några sekunder. Skapa röstspår till videor, annonser, meddelanden och lektioner på många språk och dialekter.",
  da: "Velkommen til ContentVoice. Skriv din tekst, vælg en stemme, og lyt til naturlig lyd på få sekunder. Lav voiceover til videoer, annoncer, beskeder, lektioner og projekter på mange sprog og accenter. Det er både enkelt og hurtigt.",
  no: "Velkommen til ContentVoice. Skriv teksten din, velg en stemme, og hør naturlig lyd i løpet av sekunder. Lag stemmespor til videoer, annonser, meldinger og leksjoner på mange språk og aksenter.",
  fi: "Tervetuloa ContentVoiceen. Kirjoita tekstisi, valitse ääni ja kuuntele luonnollista ääntä sekunneissa. Luo ääniraitoja videoihin, mainoksiin, ilmoituksiin, oppitunteihin ja projekteihin monilla kielillä, eri korostuksilla ja helposti. Tämä on helppoa ja nopeaa.",
};

/** Longer sample line sent to the preview endpoint (needs at least 30 words). */
export function sampleAudioTextFor(code: string) {
  return SAMPLE_AUDIO_SCRIPTS[code] ?? SAMPLE_AUDIO_SCRIPTS.en;
}
