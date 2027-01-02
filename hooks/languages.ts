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
  fieldOrder: string
  orderTranslationFirst: string
  orderOriginalFirst: string
  toggleOn: string
  toggleOff: string
  modeLabel: (mode: 'only' | 'bilingual') => string
  thinkingToggle: (on: boolean) => string
  visionToggle: (on: boolean) => string
  barToggle: (show: boolean) => string
  secLanguage: string
  fieldLanguage: string
  secPresets: string
  secEndpoint: string
  fieldProtocol: string
  formatAuto: string
  formatOpenAI: string
  formatAnthropic: string
  fieldEffort: string
  effortLabels: Record<'disabled' | 'default' | 'low' | 'medium' | 'high' | 'max', string>
  fieldBaseUrl: string
  fieldModel: string
  fieldApiKey: string
  keySetPlaceholder: string
  keyUnsetPlaceholder: string
  fieldFallback: string
  fallbackPlaceholder: string
  saveBtn: string
  fetchModelsBtn: string
  fetchingModelsBtn: string
  pickModel: string
  modelsFound: (count: number) => string
  modelsFailed: string
  testBtn: string
  testingBtn: string
  updateBtn: string
  updatingBtn: string
  updateToBtn: (ver: string) => string
  closeBtn: string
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
  navHint: 'Tab / Shift+Tab 切换选项 · Enter 确认或保存 · Esc 关闭面板',
  autoSystemLang: n => `跟随系统（当前检测：${n}）`,
  fieldOrder: '双语排列顺序',
  orderTranslationFirst: '中文译文在前',
  orderOriginalFirst: '英文原文在前',
  toggleOn: '翻译总开关：已开启',
  toggleOff: '翻译总开关：已关闭',
  modeLabel: m => (m === 'only' ? '显示模式：仅中文（无感）' : '显示模式：中英双语对照'),
  thinkingToggle: on => `思考过程翻译：${on ? '开启' : '关闭'}`,
  visionToggle: on => `识图上下文辅助：${on ? '开启' : '关闭'}`,
  barToggle: show => `底部快捷栏：${show ? '显示' : '隐藏'}`,
  secLanguage: '1 · 目标语言（支持 16+ 主流语言 ⇄ 英文）',
  fieldLanguage: '语言',
  secPresets: '3 · 一键切换主流预设',
  secEndpoint: '2 · 翻译接口：地址、Key、模型（兼容 OpenAI 与 Anthropic）',
  fieldProtocol: '接口协议',
  formatAuto: '自动识别 (auto)',
  formatOpenAI: 'OpenAI 格式',
  formatAnthropic: 'Anthropic 格式',
  fieldEffort: '思考等级',
  effortLabels: {
    disabled: '关闭思考（最快）',
    default: '服务端默认',
    low: '低思考 (low)',
    medium: '中思考 (medium)',
    high: '高思考 (high)',
    max: '极限思考 (max)',
  },
  fieldBaseUrl: '接口地址 (Base URL)',
  fieldModel: '模型 ID',
  fieldApiKey: 'API Key',
  keySetPlaceholder: '已配置（输入新 Key 可覆盖）',
  keyUnsetPlaceholder: '未配置（可直接粘贴，或设环境变量 DEEPSEEK_API_KEY）',
  fieldFallback: '备用容灾通道',
  fallbackPlaceholder: '可选，逗号分隔，如：anthropic, zhipu, ollama',
  saveBtn: '保存',
  fetchModelsBtn: '获取模型列表',
  fetchingModelsBtn: '正在获取模型…',
  pickModel: '选择模型',
  modelsFound: n => `已获取 ${n} 个模型，请在“选择模型”中挑选`,
  modelsFailed: '获取模型失败',
  testBtn: '测试连接',
  testingBtn: '正在测试…',
  updateBtn: '从 GitHub 检查并更新',
  updatingBtn: '正在更新…',
  updateToBtn: ver => `更新至 v${ver}`,
  closeBtn: '关闭',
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
  navHint: 'Tab / Shift+Tab 切換選項 · Enter 確認或儲存 · Esc 關閉面板',
  autoSystemLang: n => `跟隨系統（目前偵測：${n}）`,
  fieldOrder: '雙語排列順序',
  orderTranslationFirst: '中文譯文在前',
  orderOriginalFirst: '英文原文在前',
  toggleOn: '翻譯總開關：已開啟',
  toggleOff: '翻譯總開關：已關閉',
  modeLabel: m => (m === 'only' ? '顯示模式：僅中文（無感）' : '顯示模式：中英雙語對照'),
  thinkingToggle: on => `思考過程翻譯：${on ? '開啟' : '關閉'}`,
  visionToggle: on => `識圖上下文輔助：${on ? '開啟' : '關閉'}`,
  barToggle: show => `底部快捷列：${show ? '顯示' : '隱藏'}`,
  secLanguage: '1 · 目標語言（支援 16+ 主流語言 ⇄ 英文）',
  fieldLanguage: '語言',
  secPresets: '3 · 一鍵切換主流預設',
  secEndpoint: '2 · 翻譯介面：位址、Key、模型（相容 OpenAI 與 Anthropic）',
  fieldProtocol: '介面協定',
  formatAuto: '自動偵測 (auto)',
  formatOpenAI: 'OpenAI 格式',
  formatAnthropic: 'Anthropic 格式',
  fieldEffort: '思考等級',
  effortLabels: {
    disabled: '關閉思考（最快）',
    default: '伺服器預設',
    low: '低思考 (low)',
    medium: '中思考 (medium)',
    high: '高思考 (high)',
    max: '極限思考 (max)',
  },
  fieldBaseUrl: '介面位址 (Base URL)',
  fieldModel: '模型 ID',
  fieldApiKey: 'API Key',
  keySetPlaceholder: '已設定（輸入新 Key 可覆蓋）',
  keyUnsetPlaceholder: '未設定（可直接貼上或設定環境變數）',
  fieldFallback: '備用通道',
  fallbackPlaceholder: '選填，逗號分隔，如：anthropic, zhipu, ollama',
  saveBtn: '儲存',
  fetchModelsBtn: '取得模型清單',
  fetchingModelsBtn: '正在取得模型…',
  pickModel: '選擇模型',
  modelsFound: n => `已取得 ${n} 個模型，請在「選擇模型」中挑選`,
  modelsFailed: '取得模型失敗',
  testBtn: '測試連線',
  testingBtn: '測試中…',
  updateBtn: '從 GitHub 檢查並更新',
  updatingBtn: '更新中…',
  updateToBtn: ver => `更新至 v${ver}`,
  closeBtn: '關閉',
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
  navHint: 'Tab / Shift+Tab で移動 · Enter で保存/切替 · Esc で閉じる',
  autoSystemLang: n => `システム言語に従う（検出：${n}）`,
  fieldOrder: '併記の並び順',
  orderTranslationFirst: '日本語訳を先に表示',
  orderOriginalFirst: '英語原文を先に表示',
  toggleOn: '翻訳機能：ON',
  toggleOff: '翻訳機能：OFF',
  modeLabel: m => (m === 'only' ? '表示モード：日本語のみ' : '表示モード：日英併記'),
  thinkingToggle: on => `思考プロセス翻訳：${on ? 'ON' : 'OFF'}`,
  visionToggle: on => `画像コンテキスト補助：${on ? 'ON' : 'OFF'}`,
  barToggle: show => `ステータスバー：${show ? '表示' : '非表示'}`,
  secLanguage: '1 · 対象言語（16+ 言語 ⇄ 英語）',
  fieldLanguage: '言語',
  secPresets: '3 · プロバイダープリセット',
  secEndpoint: '2 · プロトコル・思考レベル・接続先（OpenAI / Anthropic 対応）',
  fieldProtocol: 'API プロトコル',
  formatAuto: '自動判定 (auto)',
  formatOpenAI: 'OpenAI 形式',
  formatAnthropic: 'Anthropic 形式',
  fieldEffort: '思考レベル',
  effortLabels: {
    disabled: '思考オフ（最速）',
    default: 'サーバー既定',
    low: '低 (low)',
    medium: '中 (medium)',
    high: '高 (high)',
    max: '最大 (max)',
  },
  fieldBaseUrl: 'Base URL',
  fieldModel: 'モデル ID',
  fieldApiKey: 'API キー',
  keySetPlaceholder: '設定済み（新しいキーを入力して上書き）',
  keyUnsetPlaceholder: '未設定（入力または環境変数 DEEPSEEK_API_KEY）',
  fieldFallback: 'フォールバック',
  fallbackPlaceholder: '任意（カンマ区切り：anthropic, zhipu, ollama）',
  saveBtn: '保存',
  fetchModelsBtn: 'モデル一覧を取得',
  fetchingModelsBtn: 'モデルを取得中…',
  pickModel: 'モデルを選択',
  modelsFound: n => `${n} 件のモデルを取得しました`,
  modelsFailed: 'モデル一覧の取得に失敗',
  testBtn: '接続テスト',
  testingBtn: 'テスト中…',
  updateBtn: 'GitHub から更新',
  updatingBtn: '更新中…',
  updateToBtn: ver => `v${ver} へ更新`,
  closeBtn: '閉じる',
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
  navHint: 'Tab / Shift+Tab 이동 · Enter 저장/전환 · Esc 닫기',
  autoSystemLang: n => `시스템 언어 따름 (감지됨: ${n})`,
  fieldOrder: '이중 언어 순서',
  orderTranslationFirst: '번역문 먼저 표시',
  orderOriginalFirst: '영어 원문 먼저 표시',
  toggleOn: '번역 사용: 켜짐',
  toggleOff: '번역 사용: 꺼짐',
  modeLabel: m => (m === 'only' ? '표시 모드: 한국어만' : '표시 모드: 이중 언어'),
  thinkingToggle: on => `사고 과정 번역: ${on ? '켜짐' : '꺼짐'}`,
  visionToggle: on => `이미지 컨텍스트 보조: ${on ? '켜짐' : '꺼짐'}`,
  barToggle: show => `상태 표시줄: ${show ? '표시' : '숨김'}`,
  secLanguage: '1 · 대상 언어 (16+ 언어 ⇄ 영어)',
  fieldLanguage: '언어',
  secPresets: '3 · 빠른 프리셋 전환',
  secEndpoint: '2 · 프로토콜, 추론 강도 및 엔드포인트 (OpenAI & Anthropic)',
  fieldProtocol: 'API 프로토콜',
  formatAuto: '자동 감지 (auto)',
  formatOpenAI: 'OpenAI 형식',
  formatAnthropic: 'Anthropic 형식',
  fieldEffort: '추론 강도',
  effortLabels: {
    disabled: '추론 끔 (가장 빠름)',
    default: '서버 기본값',
    low: '낮음 (low)',
    medium: '보통 (medium)',
    high: '높음 (high)',
    max: '최대 (max)',
  },
  fieldBaseUrl: 'Base URL',
  fieldModel: '모델 ID',
  fieldApiKey: 'API 키',
  keySetPlaceholder: '설정됨 (새 키 입력 시 덮어쓰기)',
  keyUnsetPlaceholder: '미설정 (직접 입력 또는 환경 변수 설정)',
  fieldFallback: '예비 프로바이더',
  fallbackPlaceholder: '선택 사항 (쉼표 구분: anthropic, zhipu, ollama)',
  saveBtn: '저장',
  fetchModelsBtn: '모델 목록 가져오기',
  fetchingModelsBtn: '모델 가져오는 중…',
  pickModel: '모델 선택',
  modelsFound: n => `모델 ${n}개를 가져왔습니다`,
  modelsFailed: '모델 목록 가져오기 실패',
  testBtn: '연결 테스트',
  testingBtn: '테스트 중…',
  updateBtn: 'GitHub에서 업데이트',
  updatingBtn: '업데이트 중…',
  updateToBtn: ver => `v${ver}(으)로 업데이트`,
  closeBtn: '닫기',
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
  navHint: 'Tab / Shift+Tab navegar · Enter guardar · Esc cerrar',
  autoSystemLang: n => `Seguir al sistema (detectado: ${n})`,
  fieldOrder: 'Orden bilingüe',
  orderTranslationFirst: 'Traducción primero',
  orderOriginalFirst: 'Original primero',
  toggleOn: 'Traducción: Activada',
  toggleOff: 'Traducción: Desactivada',
  modeLabel: m => (m === 'only' ? 'Modo: Solo español' : 'Modo: Bilingüe'),
  thinkingToggle: on => `Traducir razonamiento: ${on ? 'Sí' : 'No'}`,
  visionToggle: on => `Contexto visual: ${on ? 'Sí' : 'No'}`,
  barToggle: show => `Barra de estado: ${show ? 'Visible' : 'Oculta'}`,
  secLanguage: '1 · Idioma de destino (16+ idiomas ⇄ Inglés)',
  fieldLanguage: 'Idioma',
  secPresets: '3 · Proveedores predefinidos',
  secEndpoint: '2 · Protocolo, nivel de razonamiento y URL (OpenAI y Anthropic)',
  fieldProtocol: 'Protocolo API',
  formatAuto: 'Automático (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  fieldEffort: 'Nivel de razonamiento',
  effortLabels: {
    disabled: 'Desactivado (más rápido)',
    default: 'Predeterminado',
    low: 'Bajo (low)',
    medium: 'Medio (medium)',
    high: 'Alto (high)',
    max: 'Máximo (max)',
  },
  fieldBaseUrl: 'URL base',
  fieldModel: 'ID del modelo',
  fieldApiKey: 'Clave API',
  keySetPlaceholder: 'Configurada (escribe una nueva para reemplazar)',
  keyUnsetPlaceholder: 'No configurada (pega la clave o usa variable de entorno)',
  fieldFallback: 'Proveedores de respaldo',
  fallbackPlaceholder: 'Opcional, separados por comas: anthropic, zhipu, ollama',
  saveBtn: 'Guardar',
  fetchModelsBtn: 'Obtener modelos',
  fetchingModelsBtn: 'Obteniendo modelos…',
  pickModel: 'Elegir modelo',
  modelsFound: n => `${n} modelos encontrados`,
  modelsFailed: 'No se pudieron obtener los modelos',
  testBtn: 'Probar conexión',
  testingBtn: 'Probando…',
  updateBtn: 'Actualizar desde GitHub',
  updatingBtn: 'Actualizando…',
  updateToBtn: ver => `Actualizar a v${ver}`,
  closeBtn: 'Cerrar',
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
  navHint: 'Tab / Shift+Tab naviguer · Entrée enregistrer · Échap fermer',
  autoSystemLang: n => `Langue du système (détectée : ${n})`,
  fieldOrder: 'Ordre bilingue',
  orderTranslationFirst: 'Traduction en premier',
  orderOriginalFirst: 'Original en premier',
  toggleOn: 'Traduction : Activée',
  toggleOff: 'Traduction : Désactivée',
  modeLabel: m => (m === 'only' ? 'Mode : Français seul' : 'Mode : Bilingue'),
  thinkingToggle: on => `Traduire la réflexion : ${on ? 'Oui' : 'Non'}`,
  visionToggle: on => `Contexte visuel : ${on ? 'Oui' : 'Non'}`,
  barToggle: show => `Barre d’état : ${show ? 'Affichée' : 'Masquée'}`,
  secLanguage: '1 · Langue cible (16+ langues ⇄ Anglais)',
  fieldLanguage: 'Langue',
  secPresets: '3 · Préréglages fournisseurs',
  secEndpoint: '2 · Protocole, effort et URL (OpenAI & Anthropic)',
  fieldProtocol: 'Protocole API',
  formatAuto: 'Automatique (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  fieldEffort: 'Niveau de réflexion',
  effortLabels: {
    disabled: 'Désactivé (plus rapide)',
    default: 'Par défaut',
    low: 'Faible (low)',
    medium: 'Moyen (medium)',
    high: 'Élevé (high)',
    max: 'Maximum (max)',
  },
  fieldBaseUrl: 'URL de base',
  fieldModel: 'ID du modèle',
  fieldApiKey: 'Clé API',
  keySetPlaceholder: 'Configurée (entrez une nouvelle clé pour remplacer)',
  keyUnsetPlaceholder: 'Non définie (collez la clé ou utilisez une variable env)',
  fieldFallback: 'Fournisseurs de secours',
  fallbackPlaceholder: 'Optionnel, séparés par virgule : anthropic, zhipu, ollama',
  saveBtn: 'Enregistrer',
  fetchModelsBtn: 'Récupérer les modèles',
  fetchingModelsBtn: 'Récupération…',
  pickModel: 'Choisir un modèle',
  modelsFound: n => `${n} modèles trouvés`,
  modelsFailed: 'Échec de la récupération des modèles',
  testBtn: 'Tester la connexion',
  testingBtn: 'Test en cours…',
  updateBtn: 'Mettre à jour depuis GitHub',
  updatingBtn: 'Mise à jour…',
  updateToBtn: ver => `Mettre à jour vers v${ver}`,
  closeBtn: 'Fermer',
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
  navHint: 'Tab / Shift+Tab wechseln · Enter speichern · Esc schließen',
  autoSystemLang: n => `Systemsprache (erkannt: ${n})`,
  fieldOrder: 'Reihenfolge (Zweisprachig)',
  orderTranslationFirst: 'Übersetzung zuerst',
  orderOriginalFirst: 'Original zuerst',
  toggleOn: 'Übersetzung: Aktiv',
  toggleOff: 'Übersetzung: Inaktiv',
  modeLabel: m => (m === 'only' ? 'Modus: Nur Deutsch' : 'Modus: Zweisprachig'),
  thinkingToggle: on => `Gedankengang übersetzen: ${on ? 'Ein' : 'Aus'}`,
  visionToggle: on => `Bildkontext: ${on ? 'Ein' : 'Aus'}`,
  barToggle: show => `Statusleiste: ${show ? 'Sichtbar' : 'Ausgeblendet'}`,
  secLanguage: '1 · Zielsprache (16+ Sprachen ⇄ Englisch)',
  fieldLanguage: 'Sprache',
  secPresets: '3 · Anbieter-Voreinstellungen',
  secEndpoint: '2 · Protokoll, Denkstufe & Endpunkt (OpenAI & Anthropic)',
  fieldProtocol: 'API-Protokoll',
  formatAuto: 'Automatisch (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  fieldEffort: 'Denkstufe',
  effortLabels: {
    disabled: 'Aus (am schnellsten)',
    default: 'Standard',
    low: 'Niedrig (low)',
    medium: 'Mittel (medium)',
    high: 'Hoch (high)',
    max: 'Maximal (max)',
  },
  fieldBaseUrl: 'Basis-URL',
  fieldModel: 'Modell-ID',
  fieldApiKey: 'API-Schlüssel',
  keySetPlaceholder: 'Gesetzt (neuen Schlüssel zum Überschreiben eingeben)',
  keyUnsetPlaceholder: 'Nicht gesetzt (einfügen oder Umgebungsvariable setzen)',
  fieldFallback: 'Fallback-Anbieter',
  fallbackPlaceholder: 'Optional, kommagetrennt: anthropic, zhipu, ollama',
  saveBtn: 'Speichern',
  fetchModelsBtn: 'Modelle abrufen',
  fetchingModelsBtn: 'Modelle werden abgerufen…',
  pickModel: 'Modell wählen',
  modelsFound: n => `${n} Modelle gefunden`,
  modelsFailed: 'Modelle konnten nicht abgerufen werden',
  testBtn: 'Verbindung testen',
  testingBtn: 'Teste…',
  updateBtn: 'Von GitHub aktualisieren',
  updatingBtn: 'Aktualisiere…',
  updateToBtn: ver => `Auf v${ver} aktualisieren`,
  closeBtn: 'Schließen',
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
  navHint: 'Tab / Shift+Tab to navigate · Enter to save/toggle · Esc to close',
  autoSystemLang: n => `Auto (System: ${n})`,
  fieldOrder: 'Bilingual Order',
  orderTranslationFirst: 'Translation first',
  orderOriginalFirst: 'Original first',
  toggleOn: 'Translation: ON',
  toggleOff: 'Translation: OFF',
  modeLabel: m => (m === 'only' ? 'Mode: Native only' : 'Mode: Bilingual'),
  thinkingToggle: on => `Translate Thinking: ${on ? 'ON' : 'OFF'}`,
  visionToggle: on => `Vision Context: ${on ? 'ON' : 'OFF'}`,
  barToggle: show => `Status Bar: ${show ? 'Show' : 'Hide'}`,
  secLanguage: '1 · Target Language (16+ Languages ⇄ English)',
  fieldLanguage: 'Language',
  secPresets: '3 · Quick Presets',
  secEndpoint: '2 · Protocol, Thinking Effort & Endpoint (OpenAI & Anthropic)',
  fieldProtocol: 'API Protocol',
  formatAuto: 'Auto (auto)',
  formatOpenAI: 'OpenAI Chat Completions',
  formatAnthropic: 'Anthropic Messages',
  fieldEffort: 'Thinking Effort',
  effortLabels: {
    disabled: 'disabled (fastest)',
    default: 'default (provider default)',
    low: 'low',
    medium: 'medium',
    high: 'high',
    max: 'max',
  },
  fieldBaseUrl: 'Base URL',
  fieldModel: 'Model ID',
  fieldApiKey: 'API Key',
  keySetPlaceholder: 'Configured (enter a new key to replace)',
  keyUnsetPlaceholder: 'Not set (paste key or set DEEPSEEK_API_KEY)',
  fieldFallback: 'Fallback Providers',
  fallbackPlaceholder: 'Optional comma-separated presets: anthropic, zhipu, ollama',
  saveBtn: 'Save',
  fetchModelsBtn: 'Fetch Models',
  fetchingModelsBtn: 'Fetching models…',
  pickModel: 'Pick model',
  modelsFound: n => `${n} models found`,
  modelsFailed: 'Could not fetch models',
  testBtn: 'Test Connection',
  testingBtn: 'Testing…',
  updateBtn: 'Update from GitHub',
  updatingBtn: 'Updating…',
  updateToBtn: ver => `Update to v${ver}`,
  closeBtn: 'Close',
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
