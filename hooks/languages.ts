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
  { code: 'zh-Hans', aliases: ['zh', 'zh-hans', 'hans', 'chinese', 'simplified chinese', '简体中文', '中文'], name: 'Simplified Chinese', nativeName: '简体中文', shortTag: '中⇄EN', script: 'cjk' },
  { code: 'zh-Hant', aliases: ['zh-hant', 'hant', 'traditional chinese', '繁體中文', '繁体中文'], name: 'Traditional Chinese', nativeName: '繁體中文', shortTag: '繁⇄EN', script: 'cjk' },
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

function resolveChineseScript(bcp47Tag: string): 'zh-Hant' | 'zh-Hans' | null {
  const cleaned = bcp47Tag.split('.')[0]!.replace(/_/g, '-').trim()
  if (!cleaned || !/^zh(?:$|-)/i.test(cleaned)) return null
  if (/hant/i.test(cleaned)) return 'zh-Hant'
  if (/hans/i.test(cleaned)) return 'zh-Hans'
  try {
    const script = new Intl.Locale(cleaned).maximize().script
    if (script === 'Hant') return 'zh-Hant'
    if (script === 'Hans') return 'zh-Hans'
  } catch {
    // ignore malformed locale tags
  }
  return 'zh-Hans'
}

export function detectSystemLanguage(envLocale?: string): LanguageSpec {
  const candidates: string[] = []
  if (envLocale && envLocale.trim()) candidates.push(envLocale.trim())
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale
    if (intlLocale) candidates.push(intlLocale)
  } catch {
    // ignore
  }

  for (const raw of candidates) {
    // Normalize e.g. "zh_Hant.UTF-8" -> "zh-hant", "ja_JP.UTF-8" -> "ja-jp"
    const cleaned = raw.split('.')[0]!.replace(/_/g, '-').toLowerCase()
    if (!cleaned || cleaned === 'c' || cleaned === 'posix') continue
    const zhCode = resolveChineseScript(cleaned)
    if (zhCode) return resolveLanguageSpec(zhCode)
    const base = cleaned.split('-')[0]!
    if (base === 'en') continue
    const match = SUPPORTED_LANGUAGES.find(l => l.code.toLowerCase() === cleaned || l.code.toLowerCase() === base)
    if (match) return match
  }
  return DEFAULT_LANGUAGE_SPEC
}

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
  const zhCode = resolveChineseScript(raw)
  if (zhCode) {
    const zhSpec = SUPPORTED_LANGUAGES.find(l => l.code === zhCode)
    if (zhSpec) return zhSpec
  }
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
  return spec.code === 'zh-Hans' || spec.code === 'zh-Hant'
}

export type UiLabels = {
  // Status bar & message toggles
  onlyMode: string
  bilingualMode: string
  onChip: string
  offChip: string
  settingsChip: string
  updatingChip: string
  noModel: string
  noKey: string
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
  // Settings modal menu (localized strictly to the active target language)
  settingsTitle: string
  navHint: string
  autoSystemLang: (detectedNative: string) => string
  orderTranslationFirst: string
  orderOriginalFirst: string
  fieldTranslate: string
  fieldMode: string
  fieldOrder: string
  fieldLanguage: string
  fieldThinking: string
  secEndpoint: string
  fieldProvider: string
  customProvider: string
  fieldBaseUrl: string
  fieldApiKey: string
  fieldModel: string
  manualModel: string
  fieldEffort: string
  moreBtn: string
  lessBtn: string
  fieldProtocol: string
  fieldVision: string
  fieldBar: string
  fieldFallback: string
  formatAuto: string
  formatOpenAI: string
  formatAnthropic: string
  effortLabels: Record<'disabled' | 'default' | 'low' | 'medium' | 'high' | 'max', string>
  keySetPlaceholder: string
  keyUnsetPlaceholder: string
  fallbackPlaceholder: string
  saveBtn: string
  fetchModelsBtn: string
  fetchingModelsBtn: string
  modelsFailed: string
  testBtn: string
  testingBtn: string
  updateBtn: string
  updatingBtn: string
  updateToBtn: (ver: string) => string
}

const ZH_HANS_LABELS: UiLabels = {
  onlyMode: '仅中文',
  bilingualMode: '双语对照',
  onChip: '● 开启',
  offChip: '○ 关闭',
  settingsChip: '设置',
  updatingChip: '更新中…',
  noModel: '未设模型',
  noKey: '未配 Key',
  translatingPrompt: '正在将提示词翻译为英文发送给 Claude…',
  translatingVisionPrompt: '正在结合图片上下文将提示词翻译为英文…',
  viewSentEnglish: '查看发送的英文',
  showMyOriginal: '显示我的原文',
  viewOriginalEnglish: '查看英文原文',
  showTranslated: '显示中文译文',
  thinkingHeader: '∴ 思考过程译文',
  thinkingPending: '∴ 正在翻译思考过程…',
  hideThinking: '收起思考译文',
  showThinking: '展开思考译文',
  progressLong: (done, total) => `正在翻译长回复 (${done}/${total} 段)…`,
  progressLive: (done, total) => `正在实时翻译 (${done}/${total} 段)…`,
  settingsTitle: 'CC Translate — 翻译设置',
  navHint: 'Tab 切换 · Enter 确认 · Esc 关闭',
  autoSystemLang: n => `跟随系统（${n}）`,
  orderTranslationFirst: '中文译文在前',
  orderOriginalFirst: '英文原文在前',
  fieldTranslate: '翻译',
  fieldMode: '显示',
  fieldOrder: '双语顺序',
  fieldLanguage: '语言',
  fieldThinking: '思考译文',
  secEndpoint: '翻译接口',
  fieldProvider: '服务商',
  customProvider: '自定义',
  fieldBaseUrl: '地址',
  fieldApiKey: 'API Key',
  fieldModel: '模型',
  manualModel: '手动输入…',
  fieldEffort: '思考等级',
  moreBtn: '更多选项 ▸',
  lessBtn: '收起 ▾',
  fieldProtocol: '接口协议',
  fieldVision: '识图辅助',
  fieldBar: '状态栏',
  fieldFallback: '备用服务商',
  formatAuto: '自动识别 (auto)',
  formatOpenAI: 'OpenAI 格式',
  formatAnthropic: 'Anthropic 格式',
  effortLabels: {
    disabled: '关闭思考（最快）',
    default: '服务端默认',
    low: '低思考 (low)',
    medium: '中思考 (medium)',
    high: '高思考 (high)',
    max: '极限思考 (max)',
  },
  keySetPlaceholder: '已配置，粘贴新 Key 可替换',
  keyUnsetPlaceholder: '未配置，在此粘贴',
  fallbackPlaceholder: '可选，如 zhipu, ollama',
  saveBtn: '保存',
  fetchModelsBtn: '刷新模型',
  fetchingModelsBtn: '正在获取模型…',
  modelsFailed: '获取模型失败',
  testBtn: '测试连接',
  testingBtn: '正在测试…',
  updateBtn: '检查更新',
  updatingBtn: '正在更新…',
  updateToBtn: ver => `更新至 v${ver}`,
}

const ZH_HANT_LABELS: UiLabels = {
  onlyMode: '僅中文',
  bilingualMode: '雙語對照',
  onChip: '● 開啟',
  offChip: '○ 關閉',
  settingsChip: '設定',
  updatingChip: '更新中…',
  noModel: '未設模型',
  noKey: '未設 Key',
  translatingPrompt: '正在將提示詞翻譯為英文傳送給 Claude…',
  translatingVisionPrompt: '正在結合圖片上下文將提示詞翻譯為英文…',
  viewSentEnglish: '查看傳送的英文',
  showMyOriginal: '顯示我的原文',
  viewOriginalEnglish: '查看英文原文',
  showTranslated: '顯示中文譯文',
  thinkingHeader: '∴ 思考過程譯文',
  thinkingPending: '∴ 正在翻譯思考過程…',
  hideThinking: '收起思考譯文',
  showThinking: '展開思考譯文',
  progressLong: (done, total) => `正在翻譯長回覆 (${done}/${total} 段)…`,
  progressLive: (done, total) => `正在即時翻譯 (${done}/${total} 段)…`,
  settingsTitle: 'CC Translate — 翻譯設定',
  navHint: 'Tab 切換 · Enter 確認 · Esc 關閉',
  autoSystemLang: n => `跟隨系統（${n}）`,
  orderTranslationFirst: '中文譯文在前',
  orderOriginalFirst: '英文原文在前',
  fieldTranslate: '翻譯',
  fieldMode: '顯示',
  fieldOrder: '雙語順序',
  fieldLanguage: '語言',
  fieldThinking: '思考譯文',
  secEndpoint: '翻譯介面',
  fieldProvider: '服務商',
  customProvider: '自訂',
  fieldBaseUrl: '位址',
  fieldApiKey: 'API Key',
  fieldModel: '模型',
  manualModel: '手動輸入…',
  fieldEffort: '思考等級',
  moreBtn: '更多選項 ▸',
  lessBtn: '收起 ▾',
  fieldProtocol: '介面協定',
  fieldVision: '識圖輔助',
  fieldBar: '狀態列',
  fieldFallback: '備用服務商',
  formatAuto: '自動偵測 (auto)',
  formatOpenAI: 'OpenAI 格式',
  formatAnthropic: 'Anthropic 格式',
  effortLabels: {
    disabled: '關閉思考（最快）',
    default: '伺服器預設',
    low: '低思考 (low)',
    medium: '中思考 (medium)',
    high: '高思考 (high)',
    max: '極限思考 (max)',
  },
  keySetPlaceholder: '已設定，貼上新 Key 可替換',
  keyUnsetPlaceholder: '未設定，在此貼上',
  fallbackPlaceholder: '選填，如 zhipu, ollama',
  saveBtn: '儲存',
  fetchModelsBtn: '重新整理模型',
  fetchingModelsBtn: '正在取得模型…',
  modelsFailed: '取得模型失敗',
  testBtn: '測試連線',
  testingBtn: '測試中…',
  updateBtn: '檢查更新',
  updatingBtn: '更新中…',
  updateToBtn: ver => `更新至 v${ver}`,
}

const JA_LABELS: UiLabels = {
  onlyMode: '日本語のみ',
  bilingualMode: '日英併記',
  onChip: '● ON',
  offChip: '○ OFF',
  settingsChip: '設定',
  updatingChip: '更新中…',
  noModel: 'モデル未設定',
  noKey: 'キー未設定',
  translatingPrompt: 'プロンプトを英語に翻訳しています…',
  translatingVisionPrompt: '画像コンテキストを含めて英語に翻訳しています…',
  viewSentEnglish: '送信した英語を表示',
  showMyOriginal: '原文を表示',
  viewOriginalEnglish: '英語の原文を表示',
  showTranslated: '日本語訳を表示',
  thinkingHeader: '∴ 思考プロセス（翻訳）',
  thinkingPending: '∴ 思考プロセスを翻訳中…',
  hideThinking: '思考翻訳を折りたたむ',
  showThinking: '思考翻訳を展開',
  progressLong: (done, total) => `長文を翻訳中 (${done}/${total})…`,
  progressLive: (done, total) => `リアルタイム翻訳中 (${done}/${total})…`,
  settingsTitle: 'CC Translate — 翻訳設定',
  navHint: 'Tab 移動 · Enter 決定 · Esc 閉じる',
  autoSystemLang: n => `システムに従う（${n}）`,
  orderTranslationFirst: '日本語訳を先に表示',
  orderOriginalFirst: '英語原文を先に表示',
  fieldTranslate: '翻訳',
  fieldMode: '表示',
  fieldOrder: '併記の順序',
  fieldLanguage: '言語',
  fieldThinking: '思考の翻訳',
  secEndpoint: '翻訳 API',
  fieldProvider: 'プロバイダー',
  customProvider: 'カスタム',
  fieldBaseUrl: 'Base URL',
  fieldApiKey: 'API キー',
  fieldModel: 'モデル',
  manualModel: '手動で入力…',
  fieldEffort: '思考レベル',
  moreBtn: '詳細設定 ▸',
  lessBtn: '閉じる ▾',
  fieldProtocol: 'プロトコル',
  fieldVision: '画像の補助',
  fieldBar: 'ステータスバー',
  fieldFallback: '予備',
  formatAuto: '自動判定 (auto)',
  formatOpenAI: 'OpenAI 形式',
  formatAnthropic: 'Anthropic 形式',
  effortLabels: {
    disabled: '思考オフ（最速）',
    default: 'サーバー既定',
    low: '低 (low)',
    medium: '中 (medium)',
    high: '高 (high)',
    max: '最大 (max)',
  },
  keySetPlaceholder: '設定済み（貼り付けで置換）',
  keyUnsetPlaceholder: '未設定（ここに貼り付け）',
  fallbackPlaceholder: '任意：zhipu, ollama',
  saveBtn: '保存',
  fetchModelsBtn: 'モデルを更新',
  fetchingModelsBtn: 'モデルを取得中…',
  modelsFailed: 'モデル一覧の取得に失敗',
  testBtn: '接続テスト',
  testingBtn: 'テスト中…',
  updateBtn: 'GitHub から更新',
  updatingBtn: '更新中…',
  updateToBtn: ver => `v${ver} へ更新`,
}

const KO_LABELS: UiLabels = {
  onlyMode: '한국어만',
  bilingualMode: '이중 언어',
  onChip: '● 켜짐',
  offChip: '○ 꺼짐',
  settingsChip: '설정',
  updatingChip: '업데이트 중…',
  noModel: '모델 미설정',
  noKey: '키 미설정',
  translatingPrompt: '프롬프트를 영어로 번역하는 중…',
  translatingVisionPrompt: '이미지 컨텍스트와 함께 영어로 번역하는 중…',
  viewSentEnglish: '전송된 영어 보기',
  showMyOriginal: '내 원문 보기',
  viewOriginalEnglish: '영어 원문 보기',
  showTranslated: '한국어 번역 보기',
  thinkingHeader: '∴ 사고 과정 번역',
  thinkingPending: '∴ 사고 과정 번역 중…',
  hideThinking: '사고 번역 접기',
  showThinking: '사고 번역 펼치기',
  progressLong: (done, total) => `긴 응답 번역 중 (${done}/${total})…`,
  progressLive: (done, total) => `실시간 번역 중 (${done}/${total})…`,
  settingsTitle: 'CC Translate — 번역 설정',
  navHint: 'Tab 이동 · Enter 확인 · Esc 닫기',
  autoSystemLang: n => `시스템 설정 (${n})`,
  orderTranslationFirst: '번역문 먼저 표시',
  orderOriginalFirst: '영어 원문 먼저 표시',
  fieldTranslate: '번역',
  fieldMode: '표시',
  fieldOrder: '병기 순서',
  fieldLanguage: '언어',
  fieldThinking: '사고 번역',
  secEndpoint: '번역 API',
  fieldProvider: '제공자',
  customProvider: '사용자 지정',
  fieldBaseUrl: 'Base URL',
  fieldApiKey: 'API 키',
  fieldModel: '모델',
  manualModel: '직접 입력…',
  fieldEffort: '추론 강도',
  moreBtn: '추가 옵션 ▸',
  lessBtn: '접기 ▾',
  fieldProtocol: '프로토콜',
  fieldVision: '이미지 보조',
  fieldBar: '상태 표시줄',
  fieldFallback: '예비 제공자',
  formatAuto: '자동 감지 (auto)',
  formatOpenAI: 'OpenAI 형식',
  formatAnthropic: 'Anthropic 형식',
  effortLabels: {
    disabled: '추론 끔 (가장 빠름)',
    default: '서버 기본값',
    low: '낮음 (low)',
    medium: '보통 (medium)',
    high: '높음 (high)',
    max: '최대 (max)',
  },
  keySetPlaceholder: '설정됨 (붙여넣어 교체)',
  keyUnsetPlaceholder: '미설정 (여기에 붙여넣기)',
  fallbackPlaceholder: '선택: zhipu, ollama',
  saveBtn: '저장',
  fetchModelsBtn: '모델 새로고침',
  fetchingModelsBtn: '모델 가져오는 중…',
  modelsFailed: '모델 목록 가져오기 실패',
  testBtn: '연결 테스트',
  testingBtn: '테스트 중…',
  updateBtn: 'GitHub에서 업데이트',
  updatingBtn: '업데이트 중…',
  updateToBtn: ver => `v${ver}(으)로 업데이트`,
}

const ES_LABELS: UiLabels = {
  onlyMode: 'Solo español',
  bilingualMode: 'Bilingüe',
  onChip: '● Activado',
  offChip: '○ Desactivado',
  settingsChip: 'Ajustes',
  updatingChip: 'Actualizando…',
  noModel: 'Sin modelo',
  noKey: 'Sin clave',
  translatingPrompt: 'Traduciendo el mensaje al inglés…',
  translatingVisionPrompt: 'Traduciendo al inglés con contexto visual…',
  viewSentEnglish: 'Ver inglés enviado',
  showMyOriginal: 'Ver mi texto',
  viewOriginalEnglish: 'Ver inglés original',
  showTranslated: 'Ver traducción',
  thinkingHeader: '∴ Razonamiento (traducido)',
  thinkingPending: '∴ Traduciendo razonamiento…',
  hideThinking: 'Ocultar razonamiento',
  showThinking: 'Mostrar razonamiento',
  progressLong: (done, total) => `Traduciendo respuesta (${done}/${total})…`,
  progressLive: (done, total) => `Traduciendo en vivo (${done}/${total})…`,
  settingsTitle: 'CC Translate — Ajustes de traducción',
  navHint: 'Tab navegar · Enter confirmar · Esc cerrar',
  autoSystemLang: n => `Sistema (${n})`,
  orderTranslationFirst: 'Traducción primero',
  orderOriginalFirst: 'Original primero',
  fieldTranslate: 'Traducción',
  fieldMode: 'Vista',
  fieldOrder: 'Orden',
  fieldLanguage: 'Idioma',
  fieldThinking: 'Razonamiento',
  secEndpoint: 'API de traducción',
  fieldProvider: 'Proveedor',
  customProvider: 'Personalizado',
  fieldBaseUrl: 'URL base',
  fieldApiKey: 'Clave API',
  fieldModel: 'Modelo',
  manualModel: 'Escribir ID…',
  fieldEffort: 'Esfuerzo',
  moreBtn: 'Más opciones ▸',
  lessBtn: 'Menos ▾',
  fieldProtocol: 'Protocolo',
  fieldVision: 'Imágenes',
  fieldBar: 'Barra',
  fieldFallback: 'Respaldo',
  formatAuto: 'Automático (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  effortLabels: {
    disabled: 'Desactivado (más rápido)',
    default: 'Predeterminado',
    low: 'Bajo (low)',
    medium: 'Medio (medium)',
    high: 'Alto (high)',
    max: 'Máximo (max)',
  },
  keySetPlaceholder: 'Configurada, pega para cambiar',
  keyUnsetPlaceholder: 'Sin configurar, pégala aquí',
  fallbackPlaceholder: 'Opcional: zhipu, ollama',
  saveBtn: 'Guardar',
  fetchModelsBtn: 'Actualizar modelos',
  fetchingModelsBtn: 'Obteniendo modelos…',
  modelsFailed: 'No se pudieron obtener los modelos',
  testBtn: 'Probar conexión',
  testingBtn: 'Probando…',
  updateBtn: 'Actualizar desde GitHub',
  updatingBtn: 'Actualizando…',
  updateToBtn: ver => `Actualizar a v${ver}`,
}

const FR_LABELS: UiLabels = {
  onlyMode: 'Français seul',
  bilingualMode: 'Bilingue',
  onChip: '● Activé',
  offChip: '○ Désactivé',
  settingsChip: 'Paramètres',
  updatingChip: 'Mise à jour…',
  noModel: 'Aucun modèle',
  noKey: 'Clé manquante',
  translatingPrompt: 'Traduction du prompt en anglais…',
  translatingVisionPrompt: 'Traduction en anglais avec contexte visuel…',
  viewSentEnglish: 'Voir l’anglais envoyé',
  showMyOriginal: 'Voir mon texte',
  viewOriginalEnglish: 'Voir l’anglais original',
  showTranslated: 'Voir la traduction',
  thinkingHeader: '∴ Réflexion (traduite)',
  thinkingPending: '∴ Traduction de la réflexion…',
  hideThinking: 'Masquer la réflexion',
  showThinking: 'Afficher la réflexion',
  progressLong: (done, total) => `Traduction en cours (${done}/${total})…`,
  progressLive: (done, total) => `Traduction en direct (${done}/${total})…`,
  settingsTitle: 'CC Translate — Paramètres de traduction',
  navHint: 'Tab naviguer · Entrée valider · Échap fermer',
  autoSystemLang: n => `Système (${n})`,
  orderTranslationFirst: 'Traduction en premier',
  orderOriginalFirst: 'Original en premier',
  fieldTranslate: 'Traduction',
  fieldMode: 'Affichage',
  fieldOrder: 'Ordre',
  fieldLanguage: 'Langue',
  fieldThinking: 'Réflexion',
  secEndpoint: 'API de traduction',
  fieldProvider: 'Fournisseur',
  customProvider: 'Personnalisé',
  fieldBaseUrl: 'URL de base',
  fieldApiKey: 'Clé API',
  fieldModel: 'Modèle',
  manualModel: 'Saisir l’ID…',
  fieldEffort: 'Effort',
  moreBtn: 'Plus d’options ▸',
  lessBtn: 'Moins ▾',
  fieldProtocol: 'Protocole',
  fieldVision: 'Images',
  fieldBar: 'Barre d’état',
  fieldFallback: 'Secours',
  formatAuto: 'Automatique (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  effortLabels: {
    disabled: 'Désactivé (plus rapide)',
    default: 'Par défaut',
    low: 'Faible (low)',
    medium: 'Moyen (medium)',
    high: 'Élevé (high)',
    max: 'Maximum (max)',
  },
  keySetPlaceholder: 'Configurée, collez pour changer',
  keyUnsetPlaceholder: 'Non définie, collez-la ici',
  fallbackPlaceholder: 'Optionnel : zhipu, ollama',
  saveBtn: 'Enregistrer',
  fetchModelsBtn: 'Actualiser les modèles',
  fetchingModelsBtn: 'Récupération…',
  modelsFailed: 'Échec de la récupération des modèles',
  testBtn: 'Tester la connexion',
  testingBtn: 'Test en cours…',
  updateBtn: 'Mettre à jour depuis GitHub',
  updatingBtn: 'Mise à jour…',
  updateToBtn: ver => `Mettre à jour vers v${ver}`,
}

const DE_LABELS: UiLabels = {
  onlyMode: 'Nur Deutsch',
  bilingualMode: 'Zweisprachig',
  onChip: '● Ein',
  offChip: '○ Aus',
  settingsChip: 'Einstellungen',
  updatingChip: 'Aktualisiere…',
  noModel: 'Kein Modell',
  noKey: 'Kein Schlüssel',
  translatingPrompt: 'Übersetze Prompt ins Englische…',
  translatingVisionPrompt: 'Übersetze mit Bildkontext ins Englische…',
  viewSentEnglish: 'Gesendetes Englisch zeigen',
  showMyOriginal: 'Mein Original zeigen',
  viewOriginalEnglish: 'Englisches Original zeigen',
  showTranslated: 'Übersetzung zeigen',
  thinkingHeader: '∴ Gedankengang (übersetzt)',
  thinkingPending: '∴ Übersetze Gedankengang…',
  hideThinking: 'Gedankengang ausblenden',
  showThinking: 'Gedankengang einblenden',
  progressLong: (done, total) => `Übersetze Antwort (${done}/${total})…`,
  progressLive: (done, total) => `Live-Übersetzung (${done}/${total})…`,
  settingsTitle: 'CC Translate — Übersetzungseinstellungen',
  navHint: 'Tab wechseln · Enter bestätigen · Esc schließen',
  autoSystemLang: n => `System (${n})`,
  orderTranslationFirst: 'Übersetzung zuerst',
  orderOriginalFirst: 'Original zuerst',
  fieldTranslate: 'Übersetzung',
  fieldMode: 'Anzeige',
  fieldOrder: 'Reihenfolge',
  fieldLanguage: 'Sprache',
  fieldThinking: 'Gedankengang',
  secEndpoint: 'Übersetzungs-API',
  fieldProvider: 'Anbieter',
  customProvider: 'Eigener',
  fieldBaseUrl: 'Basis-URL',
  fieldApiKey: 'API-Schlüssel',
  fieldModel: 'Modell',
  manualModel: 'ID eingeben…',
  fieldEffort: 'Denkstufe',
  moreBtn: 'Mehr Optionen ▸',
  lessBtn: 'Weniger ▾',
  fieldProtocol: 'Protokoll',
  fieldVision: 'Bildkontext',
  fieldBar: 'Statusleiste',
  fieldFallback: 'Fallback',
  formatAuto: 'Automatisch (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  effortLabels: {
    disabled: 'Aus (am schnellsten)',
    default: 'Standard',
    low: 'Niedrig (low)',
    medium: 'Mittel (medium)',
    high: 'Hoch (high)',
    max: 'Maximal (max)',
  },
  keySetPlaceholder: 'Gesetzt, zum Ersetzen einfügen',
  keyUnsetPlaceholder: 'Nicht gesetzt, hier einfügen',
  fallbackPlaceholder: 'Optional: zhipu, ollama',
  saveBtn: 'Speichern',
  fetchModelsBtn: 'Modelle neu laden',
  fetchingModelsBtn: 'Modelle werden abgerufen…',
  modelsFailed: 'Modelle konnten nicht abgerufen werden',
  testBtn: 'Verbindung testen',
  testingBtn: 'Teste…',
  updateBtn: 'Von GitHub aktualisieren',
  updatingBtn: 'Aktualisiere…',
  updateToBtn: ver => `Auf v${ver} aktualisieren`,
}

const EN_FALLBACK_LABELS: UiLabels = {
  onlyMode: 'Native only',
  bilingualMode: 'Bilingual',
  onChip: '● On',
  offChip: '○ Off',
  settingsChip: 'Settings',
  updatingChip: 'Updating…',
  noModel: 'no model',
  noKey: 'no key',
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
  settingsTitle: 'CC Translate — Settings',
  navHint: 'Tab move · Enter confirm · Esc close',
  autoSystemLang: n => `System (${n})`,
  orderTranslationFirst: 'Translation first',
  orderOriginalFirst: 'Original first',
  fieldTranslate: 'Translation',
  fieldMode: 'Display',
  fieldOrder: 'Order',
  fieldLanguage: 'Language',
  fieldThinking: 'Thinking',
  secEndpoint: 'Translation API',
  fieldProvider: 'Provider',
  customProvider: 'Custom',
  fieldBaseUrl: 'Base URL',
  fieldApiKey: 'API Key',
  fieldModel: 'Model',
  manualModel: 'Type an ID…',
  fieldEffort: 'Effort',
  moreBtn: 'More options ▸',
  lessBtn: 'Less ▾',
  fieldProtocol: 'Protocol',
  fieldVision: 'Vision',
  fieldBar: 'Status bar',
  fieldFallback: 'Fallback',
  formatAuto: 'Auto (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  effortLabels: {
    disabled: 'disabled (fastest)',
    default: 'default (provider default)',
    low: 'low',
    medium: 'medium',
    high: 'high',
    max: 'max',
  },
  keySetPlaceholder: 'Set, paste to replace',
  keyUnsetPlaceholder: 'Not set, paste it here',
  fallbackPlaceholder: 'Optional: zhipu, ollama',
  saveBtn: 'Save',
  fetchModelsBtn: 'Refresh Models',
  fetchingModelsBtn: 'Fetching models…',
  modelsFailed: 'Could not fetch models',
  testBtn: 'Test Connection',
  testingBtn: 'Testing…',
  updateBtn: 'Update from GitHub',
  updatingBtn: 'Updating…',
  updateToBtn: ver => `Update to v${ver}`,
}

export function uiLabelsFor(langName: string): UiLabels {
  const spec = resolveLanguageSpec(langName)
  switch (spec.code) {
    case 'zh-Hans':
      return ZH_HANS_LABELS
    case 'zh-Hant':
      return ZH_HANT_LABELS
    case 'ja':
      return JA_LABELS
    case 'ko':
      return KO_LABELS
    case 'es':
      return ES_LABELS
    case 'fr':
      return FR_LABELS
    case 'de':
      return DE_LABELS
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
