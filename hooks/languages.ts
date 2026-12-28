export type LanguageScript = 'cjk' | 'non-latin' | 'latin'

export type LanguageSpec = {
  code: string
  aliases: readonly string[]
  name: string
  nativeName: string
  shortTag: string
  script: LanguageScript
}

export const SUPPORTED_LANGUAGES: readonly LanguageSpec[] = [
  { code: 'zh-CN', aliases: ['zh', 'cn', 'zh-cn', 'chinese', 'simplified chinese', '简体中文', '中文'], name: 'Simplified Chinese', nativeName: '简体中文', shortTag: '中⇄EN', script: 'cjk' },
  { code: 'zh-TW', aliases: ['zh-tw', 'zh-hk', 'tw', 'traditional chinese', '繁體中文', '繁体中文'], name: 'Traditional Chinese', nativeName: '繁體中文', shortTag: '繁⇄EN', script: 'cjk' },
  { code: 'ja', aliases: ['ja', 'jp', 'japanese', '日本語', '日语'], name: 'Japanese', nativeName: '日本語', shortTag: '日⇄EN', script: 'cjk' },
  { code: 'ko', aliases: ['ko', 'kr', 'korean', '한국어', '韩语'], name: 'Korean', nativeName: '한국어', shortTag: '한⇄EN', script: 'cjk' },
  { code: 'es', aliases: ['es', 'spanish', 'español', '西班牙语'], name: 'Spanish', nativeName: 'Español', shortTag: 'ES⇄EN', script: 'latin' },
  { code: 'fr', aliases: ['fr', 'french', 'français', '法语'], name: 'French', nativeName: 'Français', shortTag: 'FR⇄EN', script: 'latin' },
  { code: 'de', aliases: ['de', 'german', 'deutsch', '德语'], name: 'German', nativeName: 'Deutsch', shortTag: 'DE⇄EN', script: 'latin' },
  { code: 'pt', aliases: ['pt', 'pt-br', 'portuguese', 'português', '葡萄牙语'], name: 'Portuguese', nativeName: 'Português', shortTag: 'PT⇄EN', script: 'latin' },
  { code: 'ru', aliases: ['ru', 'russian', 'русский', '俄语'], name: 'Russian', nativeName: 'Русский', shortTag: 'RU⇄EN', script: 'non-latin' },
  { code: 'ar', aliases: ['ar', 'arabic', 'العربية', '阿拉伯语'], name: 'Arabic', nativeName: 'العربية', shortTag: 'AR⇄EN', script: 'non-latin' },
  { code: 'it', aliases: ['it', 'italian', 'italiano', '意大利语'], name: 'Italian', nativeName: 'Italiano', shortTag: 'IT⇄EN', script: 'latin' },
  { code: 'vi', aliases: ['vi', 'vn', 'vietnamese', 'tiếng việt', '越南语'], name: 'Vietnamese', nativeName: 'Tiếng Việt', shortTag: 'VI⇄EN', script: 'latin' },
  { code: 'th', aliases: ['th', 'thai', 'ไทย', '泰语'], name: 'Thai', nativeName: 'ไทย', shortTag: 'TH⇄EN', script: 'non-latin' },
  { code: 'id', aliases: ['id', 'indonesian', 'bahasa indonesia', '印尼语'], name: 'Indonesian', nativeName: 'Bahasa Indonesia', shortTag: 'ID⇄EN', script: 'latin' },
  { code: 'hi', aliases: ['hi', 'hindi', 'हिन्दी', '印地语'], name: 'Hindi', nativeName: 'हिन्दी', shortTag: 'HI⇄EN', script: 'non-latin' },
  { code: 'tr', aliases: ['tr', 'turkish', 'türkçe', '土耳其语'], name: 'Turkish', nativeName: 'Türkçe', shortTag: 'TR⇄EN', script: 'latin' },
]

export const DEFAULT_LANGUAGE_SPEC = SUPPORTED_LANGUAGES[0]!

export function resolveLanguageSpec(input?: string): LanguageSpec {
  const raw = (input ?? '').trim()
  if (!raw) return DEFAULT_LANGUAGE_SPEC
  const lower = raw.toLowerCase()
  const found = SUPPORTED_LANGUAGES.find(
    lang =>
      lang.code.toLowerCase() === lower ||
      lang.name.toLowerCase() === lower ||
      lang.nativeName.toLowerCase() === lower ||
      lang.aliases.includes(lower),
  )
  if (found) return found
  // Support any custom language name entered by the user
  return {
    code: raw,
    aliases: [],
    name: raw,
    nativeName: raw,
    shortTag: `${raw.slice(0, 2).toUpperCase()}⇄EN`,
    script: 'latin',
  }
}

export function isChineseLanguage(langName: string): boolean {
  const spec = resolveLanguageSpec(langName)
  return spec.code === 'zh-CN' || spec.code === 'zh-TW'
}

export type UiLabels = {
  onlyMode: string
  bilingualMode: string
  onChip: string
  offChip: string
  settingsChip: string
  translatingPrompt: string
  translatingVisionPrompt: string
  viewSentEnglish: string
  showMyOriginal: string
  viewOriginalEnglish: string
  showTranslated: string
  thinkingHeader: string
  thinkingPending: string
  hideThinking: string
  showThinking: string
  progressLong: (done: number, total: number) => string
  progressLive: (done: number, total: number) => string
}

const ZH_CN_LABELS: UiLabels = {
  onlyMode: '仅中文',
  bilingualMode: '双语对照',
  onChip: '● 开启',
  offChip: '○ 关闭',
  settingsChip: '设置',
  translatingPrompt: '正在将提示词翻译为英文发送给 Claude…',
  translatingVisionPrompt: '正在结合图片上下文将提示词翻译为英文…',
  viewSentEnglish: '查看发送的英文',
  showMyOriginal: '显示我的原文',
  viewOriginalEnglish: '查看英文原文',
  showTranslated: '显示译文',
  thinkingHeader: '∴ 思考过程译文',
  thinkingPending: '∴ 正在翻译思考过程…',
  hideThinking: '收起思考译文',
  showThinking: '展开思考译文',
  progressLong: (done, total) => `正在翻译长回复 (${done}/${total} 段)…`,
  progressLive: (done, total) => `正在实时翻译 (${done}/${total} 段)…`,
}

const ZH_TW_LABELS: UiLabels = {
  onlyMode: '僅中文',
  bilingualMode: '雙語對照',
  onChip: '● 開啟',
  offChip: '○ 關閉',
  settingsChip: '設定',
  translatingPrompt: '正在將提示詞翻譯為英文傳送給 Claude…',
  translatingVisionPrompt: '正在結合圖片上下文將提示詞翻譯為英文…',
  viewSentEnglish: '查看傳送的英文',
  showMyOriginal: '顯示我的原文',
  viewOriginalEnglish: '查看英文原文',
  showTranslated: '顯示譯文',
  thinkingHeader: '∴ 思考過程譯文',
  thinkingPending: '∴ 正在翻譯思考過程…',
  hideThinking: '收起思考譯文',
  showThinking: '展開思考譯文',
  progressLong: (done, total) => `正在翻譯長回覆 (${done}/${total} 段)…`,
  progressLive: (done, total) => `正在即時翻譯 (${done}/${total} 段)…`,
}

const JA_LABELS: UiLabels = {
  onlyMode: '日本語のみ',
  bilingualMode: '日英併記',
  onChip: '● ON',
  offChip: '○ OFF',
  settingsChip: '設定',
  translatingPrompt: 'プロンプトを英語に翻訳しています…',
  translatingVisionPrompt: '画像コンテキストを含めて英語に翻訳しています…',
  viewSentEnglish: '送信した英語を表示',
  showMyOriginal: '原文を表示',
  viewOriginalEnglish: '英語の原文を表示',
  showTranslated: '翻訳を表示',
  thinkingHeader: '∴ 思考プロセス（翻訳）',
  thinkingPending: '∴ 思考プロセスを翻訳中…',
  hideThinking: '思考翻訳を折りたたむ',
  showThinking: '思考翻訳を展開',
  progressLong: (done, total) => `長文を翻訳中 (${done}/${total})…`,
  progressLive: (done, total) => `リアルタイム翻訳中 (${done}/${total})…`,
}

const KO_LABELS: UiLabels = {
  onlyMode: '한국어만',
  bilingualMode: '이중 언어',
  onChip: '● 켜짐',
  offChip: '○ 꺼짐',
  settingsChip: '설정',
  translatingPrompt: '프롬프트를 영어로 번역하는 중…',
  translatingVisionPrompt: '이미지 컨텍스트와 함께 영어로 번역하는 중…',
  viewSentEnglish: '전송된 영어 보기',
  showMyOriginal: '내 원문 보기',
  viewOriginalEnglish: '영어 원문 보기',
  showTranslated: '번역 보기',
  thinkingHeader: '∴ 사고 과정 번역',
  thinkingPending: '∴ 사고 과정 번역 중…',
  hideThinking: '사고 번역 접기',
  showThinking: '사고 번역 펼치기',
  progressLong: (done, total) => `긴 응답 번역 중 (${done}/${total})…`,
  progressLive: (done, total) => `실시간 번역 중 (${done}/${total})…`,
}

const EN_FALLBACK_LABELS: UiLabels = {
  onlyMode: 'Native only',
  bilingualMode: 'Bilingual',
  onChip: '● On',
  offChip: '○ Off',
  settingsChip: 'Settings',
  translatingPrompt: 'Translating prompt to English…',
  translatingVisionPrompt: 'Translating prompt to English with image context…',
  viewSentEnglish: 'View sent English',
  showMyOriginal: 'Show my prompt',
  viewOriginalEnglish: 'View original English',
  showTranslated: 'Show translation',
  thinkingHeader: '∴ Thinking (translated)',
  thinkingPending: '∴ Translating thinking…',
  hideThinking: 'Hide thinking translation',
  showThinking: 'Show thinking translation',
  progressLong: (done, total) => `Translating reply (${done}/${total})…`,
  progressLive: (done, total) => `Translating live (${done}/${total})…`,
}

export function uiLabelsFor(langName: string): UiLabels {
  const spec = resolveLanguageSpec(langName)
  switch (spec.code) {
    case 'zh-CN':
      return ZH_CN_LABELS
    case 'zh-TW':
      return ZH_TW_LABELS
    case 'ja':
      return JA_LABELS
    case 'ko':
      return KO_LABELS
    default:
      return EN_FALLBACK_LABELS
  }
}

// Common non-English Latin-script stopwords for accurate language detection even without diacritics
export const LATIN_LANG_STOPWORDS: Record<string, ReadonlySet<string>> = {
  es: new Set('el la los las un una unos unas de del que en por para con como este esta estos estas pero mas muy sin sobre entre donde cuando porque ayuda error archivo codigo cambia arregla revisa explica porfa favor'.split(' ')),
  fr: new Set('le la les un une des du de au aux que qui dans pour avec sur par pas ne est sont cette cet ces mais ou donc comme fichier erreur code explique corrige ajoute merci svp'.split(' ')),
  de: new Set('der die das den dem des ein eine einem einen und oder nicht mit für auf ist sind war wie was warum bitte fehler datei code ändere erkläre prüfe zeige'.split(' ')),
  pt: new Set('o os a as um uma uns umas do da dos das que em por para com como este esta isso mas muito sem sobre onde quando porque ajuda erro arquivo codigo altera explica corrige'.split(' ')),
  it: new Set('il lo la gli le un una uno del della dei delle che in per con su come questo questa questi ma non sono essere errore file codice spiega correggi aiuta'.split(' ')),
  vi: new Set('cua va la trong cho khong nay kia duoc mot nhung cac giup toi loi tep ma sua giai thich kiem tra'.split(' ')),
  id: new Set('yang dan di ke dari untuk dengan ini itu tidak saya kamu tolong bantu jelaskan perbaiki cek kesalahan berkas kode'.split(' ')),
  tr: new Set('ve bir bu su o icin ile ama degil nasil neden lutfen hata dosya kod duzelt acikla kontrol'.split(' ')),
}
