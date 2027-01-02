import { atom, read, update } from 'claude-code'
import type { EngineInterface, PluginOptions, Register, RenderElement, RenderInput } from 'claude-code'

import type { ApiFormat, BilingualOrder, DisplayMode, ThinkingEffort, ToggleOverride, TranslationRecord } from '../types'
import { detectSystemLanguage, resolveLanguageSpec, SUPPORTED_LANGUAGES, uiLabelsFor } from './languages'
import { blocksPrompt, labelPrompt, thinkingPrompt, toEnglishPrompt, wholePrompt } from './prompts'
import {
  buildMainProvider,
  buildProviderChain,
  cleanText,
  completeWithFallback,
  DEFAULT_LANGUAGE,
  fetchModelIds,
  PRESET_NAMES,
  PRESETS,
  resolveApiKey,
  type ImageAttachment,
  type ResolvedProvider,
} from './providers'
import {
  chunkProseBlocks,
  combinePair,
  compactContextSnippet,
  formatBlocksInput,
  hash,
  isMostlyEnglish,
  isUntranslatedEcho,
  layoutReply,
  needsTranslation,
  parseBlocksOutput,
  protectFencedCode,
  restoreFencedCode,
  splitBlocks,
} from './text'
import {
  checkGitHubUpdate,
  createUpdateState,
  CURRENT_VERSION,
  findClaudeCli,
  performGitHubUpdate,
  type UpdateState,
} from './updater'

const SETTINGS_PANE_ID = 'cc-translate-settings'
// The model picker's last option, which swaps the picker for a text field
const MANUAL_MODEL = '__manual__'
const PROVIDER_TITLES: Record<string, string> = {
  deepseek: 'DeepSeek',
  'deepseek-anthropic': 'DeepSeek (Anthropic)',
  anthropic: 'Anthropic',
  zhipu: 'Zhipu GLM',
  qwen: 'Qwen',
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
}

const enabledAtom = atom({ plugin: 'cc-translate', key: 'enabled' } as const, '' as ToggleOverride)
const modeAtom = atom({ plugin: 'cc-translate', key: 'mode' } as const, '' as '' | DisplayMode)
const orderAtom = atom({ plugin: 'cc-translate', key: 'order' } as const, '' as '' | BilingualOrder)
const languageAtom = atom({ plugin: 'cc-translate', key: 'language' } as const, '')
const formatAtom = atom({ plugin: 'cc-translate', key: 'apiFormat' } as const, '' as '' | ApiFormat)
const effortAtom = atom({ plugin: 'cc-translate', key: 'thinkingEffort' } as const, '' as '' | ThinkingEffort)
const thinkingAtom = atom({ plugin: 'cc-translate', key: 'translateThinking' } as const, '' as ToggleOverride)
const visionAtom = atom({ plugin: 'cc-translate', key: 'visionContext' } as const, '' as ToggleOverride)
const providerAtom = atom({ plugin: 'cc-translate', key: 'provider' } as const, '')
const showBarAtom = atom({ plugin: 'cc-translate', key: 'showBar' } as const, '' as ToggleOverride)

const translatedRef = { plugin: 'cc-translate', key: 'translated' } as const
const originalRef = { plugin: 'cc-translate', key: 'original' } as const
const englishRef = { plugin: 'cc-translate', key: 'english' } as const
const showOriginalRef = { plugin: 'cc-translate', key: 'showOriginal' } as const
const hideThinkingRef = { plugin: 'cc-translate', key: 'hideThinking' } as const

const MODES: readonly DisplayMode[] = ['only', 'bilingual']
const ORDERS: readonly BilingualOrder[] = ['translation-first', 'original-first']
const FORMATS: readonly ApiFormat[] = ['auto', 'openai', 'anthropic']
const EFFORTS: readonly ThinkingEffort[] = ['disabled', 'default', 'low', 'medium', 'high', 'max']

const MODE_LABEL: Record<DisplayMode, string> = {
  only: 'Native Only / 纯母语无感',
  bilingual: 'Bilingual / 双语对照',
}

const FORMAT_LABEL: Record<ApiFormat, string> = {
  auto: 'Auto (auto)',
  openai: 'OpenAI Chat Completions',
  anthropic: 'Anthropic Messages',
}

const EFFORT_LABEL: Record<ThinkingEffort, string> = {
  disabled: 'disabled (fastest / 关闭思考)',
  default: 'default (provider default / 默认)',
  low: 'low (低思考)',
  medium: 'medium (中思考)',
  high: 'high (高思考)',
  max: 'max (极限思考)',
}

const SETTLE_MS = 1200
const MAX_REQUESTS = 4
const MAX_ATTEMPTS = 3
const RETRY_MS = 4000
const MAX_VISION_IMAGES = 4
const MAX_IMAGE_BASE64_CHARS = 8_000_000
const MAX_CONTEXT_TURNS = 4
const SAVED_LIMIT = 2_400_000
const SAVED_INDEX_KEY = 'cc_saved_index'

const USAGE = [
  'Usage / 用法: /translate <subcommand>',
  '  on | off                       Enable / disable translation (开启 / 关闭翻译)',
  '  only | bilingual               Native-only seamless mode / bilingual mode (纯母语 / 双语对照)',
  '  translation-first | original-first  Bilingual order (双语显示顺序)',
  '  lang <code|name>               Switch language (e.g. zh-Hans, zh-Hant, ja, ko, es, fr, de, pt, ru, ar, it, vi, th, id, hi, tr)',
  '  thinking on|off                Toggle translating Claude thinking blocks (开启 / 关闭思考过程翻译)',
  '  format auto|openai|anthropic   Switch API protocol format (切换 OpenAI / Anthropic 协议)',
  '  effort disabled|default|low|medium|high|max   Set translator thinking effort (切换翻译模型思考等级)',
  '  vision on|off                  Toggle vision-aware prompt translation (开启 / 关闭识图辅助翻译)',
  '  provider <preset|default>      Switch active provider preset (切换主翻译通道)',
  '  bar on|off                     Show / hide compact status bar (显示 / 隐藏状态栏)',
  '  settings                       Open interactive settings pane (打开交互设置面板)',
  '  test                           Test translation API connectivity & latency (测试接口连接)',
  '  update                         Update cc-translate directly from GitHub & reload (从 GitHub 一键更新)',
  '  status                         Show status, language, protocol & cache stats (查看当前状态)',
].join('\n')

type AskQuestionOption = { label: string; description?: string; [k: string]: unknown }
type AskQuestionItem = {
  question: string
  header?: string
  options?: AskQuestionOption[]
  [k: string]: unknown
}
type AskQuestionResult = {
  questions?: AskQuestionItem[]
  answers?: Record<string, string>
  [k: string]: unknown
}

class MemoryLru<V> {
  private map = new Map<string, V>()
  constructor(private readonly maxEntries: number) {}

  get(key: string): V | undefined {
    const val = this.map.get(key)
    if (val === undefined) return undefined
    this.map.delete(key)
    this.map.set(key, val)
    return val
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key)
    this.map.set(key, value)
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value
      if (oldest !== undefined) this.map.delete(oldest)
    }
  }

  delete(key: string): void {
    this.map.delete(key)
  }

  get size(): number {
    return this.map.size
  }
}

type Priority = 0 | 1 | 2
type QueueItem = { priority: Priority; resolve: () => void }
type ContextTurn = { role: 'user' | 'assistant'; text: string }
type ThinkingRef = { id: string; source: string; target: string }

type RuntimeContext = {
  options: Record<string, PluginOptions[string]>
  pendingTimers: Map<string, { text: string; cancel: () => void }>
  inflight: Set<string>
  inflightBlocks: Set<string>
  failedPrompts: MemoryLru<string>
  replyCache: MemoryLru<TranslationRecord>
  blockCache: MemoryLru<string>
  promptOrigCache: MemoryLru<string>
  promptEngCache: MemoryLru<string>
  pendingThinking: ThinkingRef | null
  replyThinkingMap: MemoryLru<ThinkingRef>
  toolThinkingMap: MemoryLru<ThinkingRef>
  recentTurns: ContextTurn[]
  running: number
  queue: QueueItem[]
  translatingInput: boolean
  testStatus: { running: boolean; message: string; failed?: boolean }
  models: { request: number; running: boolean; baseUrl: string; ids: string[]; error: string }
  settingsView: { more: boolean; manualModel: boolean }
  updateState: UpdateState
  updateChecked: boolean
  storeIndex: [string, number][] | null
}

function createContext(configuredOptions: PluginOptions): RuntimeContext {
  return {
    options: { ...configuredOptions },
    pendingTimers: new Map(),
    inflight: new Set(),
    inflightBlocks: new Set(),
    failedPrompts: new MemoryLru(64),
    replyCache: new MemoryLru(300),
    blockCache: new MemoryLru(1200),
    promptOrigCache: new MemoryLru(300),
    promptEngCache: new MemoryLru(300),
    pendingThinking: null,
    replyThinkingMap: new MemoryLru(200),
    toolThinkingMap: new MemoryLru(200),
    recentTurns: [],
    running: 0,
    queue: [],
    translatingInput: false,
    testStatus: { running: false, message: '' },
    models: { request: 0, running: false, baseUrl: '', ids: [], error: '' },
    settingsView: { more: false, manualModel: false },
    updateState: createUpdateState(),
    updateChecked: false,
    storeIndex: null,
  }
}

function pushContextTurn(ctx: RuntimeContext, role: 'user' | 'assistant', snippet: string): void {
  const clean = compactContextSnippet(snippet, 160)
  if (!clean) return
  ctx.recentTurns.push({ role, text: clean })
  while (ctx.recentTurns.length > MAX_CONTEXT_TURNS * 2) {
    ctx.recentTurns.shift()
  }
}

function buildContextSummary(ctx: RuntimeContext): string {
  if (ctx.recentTurns.length === 0) return ''
  return ctx.recentTurns
    .map(t => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
    .join('\n')
}

function clearSessionTransient(ctx: RuntimeContext, resetContext: boolean): void {
  for (const timer of ctx.pendingTimers.values()) {
    timer.cancel()
  }
  ctx.pendingTimers.clear()
  ctx.pendingThinking = null
  if (resetContext) {
    ctx.recentTurns = []
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function replyCacheId(target: string, source: string): string {
  return hash(`reply:${target}:${source.trim()}`)
}

function thinkingCacheId(target: string, source: string): string {
  return hash(`think:${target}:${source.trim()}`)
}

function blockCacheId(target: string, blockText: string): string {
  return hash(`blk:${target}:${blockText.trim()}`)
}

function labelCacheId(target: string, label: string): string {
  return hash(`label:${target}:${label.trim()}`)
}

function labelFieldOf(tool: string): string {
  return tool === 'WebSearch' ? 'query' : 'description'
}

function labelOf(tool: string, input: unknown): string | undefined {
  if (typeof input !== 'object' || input === null) return undefined
  const value = (input as Record<string, unknown>)[labelFieldOf(tool)]
  return typeof value === 'string' && value.trim() ? value : undefined
}

function isSlashOrShell(text: string): boolean {
  return /^\s*[!/]/.test(text)
}

function hasImagePlaceholder(text: string): boolean {
  return /\[Image\s*#\d+\]/i.test(text)
}

function extractImagesFromContent(content: readonly { type: string; [k: string]: unknown }[]): ImageAttachment[] {
  const images: ImageAttachment[] = []
  for (const block of content) {
    if (images.length >= MAX_VISION_IMAGES) break
    if (block.type !== 'image') continue
    const source = block.source as { type?: string; media_type?: string; data?: string } | undefined
    if (
      source?.type === 'base64' &&
      typeof source.media_type === 'string' &&
      typeof source.data === 'string' &&
      source.data.length > 0 &&
      source.data.length <= MAX_IMAGE_BASE64_CHARS
    ) {
      images.push({ mediaType: source.media_type, data: source.data })
    }
  }
  return images
}

async function withPriorityLimit<T>(ctx: RuntimeContext, priority: Priority, work: () => Promise<T>): Promise<T> {
  if (ctx.running >= MAX_REQUESTS) {
    await new Promise<void>(resolve => {
      const idx = ctx.queue.findIndex(item => item.priority > priority)
      if (idx < 0) ctx.queue.push({ priority, resolve })
      else ctx.queue.splice(idx, 0, { priority, resolve })
    })
  }
  ctx.running++
  try {
    return await work()
  } finally {
    ctx.running--
    ctx.queue.shift()?.resolve()
  }
}

function optBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    if (v === 'false' || v === '0' || v === 'off') return false
    if (v === 'true' || v === '1' || v === 'on') return true
  }
  return fallback
}

// ---- Top-level `$`-taking helpers ----

async function safeNow($: EngineInterface): Promise<number> {
  try {
    return await $.clock.now()
  } catch {
    return 0
  }
}

async function isEnabled($: EngineInterface, ctx: RuntimeContext): Promise<boolean> {
  const v = await read($, enabledAtom)
  if (v === 'on') return true
  if (v === 'off') return false
  return optBool(ctx.options.enabled, true)
}

async function getRawLanguageSetting($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  const v = await read($, languageAtom)
  if (v) return v
  return cleanText(ctx.options.language) || 'auto'
}

async function getLanguage($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  const raw = await getRawLanguageSetting($, ctx)
  const lower = raw.toLowerCase()
  if (!lower || lower === 'auto' || lower === 'system') {
    const envLoc =
      (await $.env.get('LC_ALL')) ||
      (await $.env.get('LC_MESSAGES')) ||
      (await $.env.get('LANG')) ||
      ''
    return detectSystemLanguage(envLoc).name
  }
  return resolveLanguageSpec(raw).name
}

async function getMode($: EngineInterface, ctx: RuntimeContext): Promise<DisplayMode> {
  const v = await read($, modeAtom)
  if (v === 'only' || v === 'bilingual') return v
  const cfg = cleanText(ctx.options.mode)
  return cfg === 'bilingual' ? 'bilingual' : 'only'
}

async function getOrder($: EngineInterface, ctx: RuntimeContext): Promise<BilingualOrder> {
  const v = await read($, orderAtom)
  if (v === 'translation-first' || v === 'original-first') return v
  const cfg = cleanText(ctx.options.order)
  return cfg === 'original-first' ? 'original-first' : 'translation-first'
}

async function getFormat($: EngineInterface, ctx: RuntimeContext): Promise<ApiFormat> {
  const v = await read($, formatAtom)
  if (FORMATS.includes(v as ApiFormat)) return v as ApiFormat
  const cfg = cleanText(ctx.options.apiFormat)
  return FORMATS.includes(cfg as ApiFormat) ? (cfg as ApiFormat) : 'auto'
}

async function getEffort($: EngineInterface, ctx: RuntimeContext): Promise<ThinkingEffort> {
  const v = await read($, effortAtom)
  if (EFFORTS.includes(v as ThinkingEffort)) return v as ThinkingEffort
  const cfg = cleanText(ctx.options.thinkingEffort)
  return EFFORTS.includes(cfg as ThinkingEffort) ? (cfg as ThinkingEffort) : 'disabled'
}

async function isTranslateThinkingEnabled($: EngineInterface, ctx: RuntimeContext): Promise<boolean> {
  const v = await read($, thinkingAtom)
  if (v === 'on') return true
  if (v === 'off') return false
  return optBool(ctx.options.translateThinking, false)
}

async function isVisionEnabled($: EngineInterface, ctx: RuntimeContext): Promise<boolean> {
  const v = await read($, visionAtom)
  if (v === 'on') return true
  if (v === 'off') return false
  return optBool(ctx.options.visionContext, true)
}

async function isBarVisible($: EngineInterface, ctx: RuntimeContext): Promise<boolean> {
  const v = await read($, showBarAtom)
  if (v === 'on') return true
  if (v === 'off') return false
  return optBool(ctx.options.showBar, true)
}

let savingQueue: Promise<void> = Promise.resolve()

function persistStore($: EngineInterface, ctx: RuntimeContext, key: string, value: unknown): void {
  savingQueue = savingQueue
    .then(async () => {
      const size = key.length + JSON.stringify(value).length
      if (!ctx.storeIndex) {
        const listed = await $.store.get(SAVED_INDEX_KEY)
        ctx.storeIndex = (Array.isArray(listed) ? listed : []).filter(
          (entry): entry is [string, number] =>
            Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'number',
        )
      }
      ctx.storeIndex = ctx.storeIndex.filter(entry => entry[0] !== key)
      ctx.storeIndex.push([key, size])
      let total = ctx.storeIndex.reduce((sum, [, n]) => sum + n, 0)
      while (total > SAVED_LIMIT && ctx.storeIndex.length > 1) {
        const [oldest, n] = ctx.storeIndex.shift()!
        total -= n
        await $.store.delete(oldest)
      }
      await $.store.set(key, value)
      await $.store.set(SAVED_INDEX_KEY, ctx.storeIndex)
    })
    .catch(() => {
      // Best-effort persistent cache
    })
}

async function getSavedTranslation(
  $: EngineInterface,
  ctx: RuntimeContext,
  id: string,
): Promise<TranslationRecord | undefined> {
  const mem = ctx.replyCache.get(id)
  if (mem) return mem
  const { value } = await $.state.get({ ...translatedRef, id })
  if (value) {
    ctx.replyCache.set(id, value)
    return value
  }
  const stored = await $.store.get(`t:${id}`)
  if (typeof stored === 'object' && stored !== null) {
    const rec = stored as TranslationRecord
    ctx.replyCache.set(id, rec)
    return rec
  }
  return undefined
}

async function getSavedBlock($: EngineInterface, ctx: RuntimeContext, bId: string): Promise<string | undefined> {
  const mem = ctx.blockCache.get(bId)
  if (mem !== undefined) return mem
  const stored = await $.store.get(`b:${bId}`)
  if (typeof stored === 'string') {
    ctx.blockCache.set(bId, stored)
    return stored
  }
  return undefined
}

function saveBlock($: EngineInterface, ctx: RuntimeContext, bId: string, translated: string): void {
  ctx.blockCache.set(bId, translated)
  persistStore($, ctx, `b:${bId}`, translated)
}

async function getSavedPromptText(
  $: EngineInterface,
  ctx: RuntimeContext,
  kind: 'original' | 'english',
  id: string,
): Promise<string | undefined> {
  const cache = kind === 'original' ? ctx.promptOrigCache : ctx.promptEngCache
  const mem = cache.get(id)
  if (mem !== undefined) return mem
  const { value } =
    kind === 'original' ? await $.state.get({ ...originalRef, id }) : await $.state.get({ ...englishRef, id })
  if (value) {
    cache.set(id, value)
    return value
  }
  const stored = await $.store.get(`${kind === 'original' ? 'o' : 'e'}:${id}`)
  if (typeof stored === 'string') {
    cache.set(id, stored)
    return stored
  }
  return undefined
}

async function rememberPromptPair(
  $: EngineInterface,
  ctx: RuntimeContext,
  typedText: string,
  englishText: string,
): Promise<void> {
  const engId = hash(englishText.trim())
  const typedId = hash(typedText.trim())
  ctx.promptOrigCache.set(engId, typedText)
  ctx.promptEngCache.set(typedId, englishText)
  await $.state.set({ ...originalRef, id: engId }, typedText)
  await $.state.set({ ...englishRef, id: typedId }, englishText)
  persistStore($, ctx, `o:${engId}`, typedText)
  persistStore($, ctx, `e:${typedId}`, englishText)
  pushContextTurn(ctx, 'user', `${compactContextSnippet(typedText, 80)} => ${compactContextSnippet(englishText, 100)}`)
}

async function saveSensitiveApiKey($: EngineInterface, keyValue: string): Promise<string | undefined> {
  const trimmed = keyValue.trim()
  if (!trimmed) return undefined
  if (/[\r\n]/.test(trimmed)) {
    await $.ui.toast('cc-translate: API key must be a single line')
    return undefined
  }
  try {
    const rows = await $.config.list()
    const owner = rows.find(row => row.key === `${$.plugin.name}.baseUrl`)?.provider.plugin
    if (!owner) throw new Error('Plugin configuration entry not found')
    const cli = await findClaudeCli($)
    const res = await $.process.run([cli, 'plugin', 'configure', owner, '--values-stdin', '--json'], {
      env: owner.endsWith('@inline') ? { CLAUDE_CODE_PLUGIN_DIRS: $.plugin.root } : undefined,
      stdin: JSON.stringify({ apiKey: trimmed }),
      timeoutMs: 10000,
    })
    if (res.exitCode !== 0) throw new Error('Failed to write API key')
    return trimmed
  } catch {
    await $.ui.toast(
      'cc-translate: Could not auto-save API key. Use /plugin configure or set DEEPSEEK_API_KEY / CC_TRANSLATE_API_KEY.',
    )
    return undefined
  }
}

async function completeRequest(
  $: EngineInterface,
  ctx: RuntimeContext,
  systemPrompt: string,
  input: string,
  images?: readonly ImageAttachment[],
  effortOverride?: ThinkingEffort,
): Promise<string> {
  const fmt = await getFormat($, ctx)
  const pref = await read($, providerAtom)
  const eff = effortOverride ?? (await getEffort($, ctx))
  return completeWithFallback($, ctx.options, fmt, pref, eff, systemPrompt, input, images)
}

async function translateOutgoingPrompt(
  $: EngineInterface,
  ctx: RuntimeContext,
  typedText: string,
  images?: readonly ImageAttachment[],
): Promise<string> {
  const protectedPrompt = protectFencedCode(typedText)
  const hasImages = Boolean(images && images.length > 0)
  const lang = await getLanguage($, ctx)
  const contextSummary = buildContextSummary(ctx)
  const rawEnglish = await withPriorityLimit(ctx, 0, () =>
    completeRequest(
      $,
      ctx,
      toEnglishPrompt(lang, hasImages, contextSummary),
      protectedPrompt.text,
      hasImages ? images : undefined,
    ),
  )
  return restoreFencedCode(rawEnglish, protectedPrompt.blocks)
}

async function translateSingleBlock(
  $: EngineInterface,
  ctx: RuntimeContext,
  blockText: string,
  target: string,
  priority: Priority,
): Promise<string> {
  const bId = blockCacheId(target, blockText)
  const cached = await getSavedBlock($, ctx, bId)
  if (cached !== undefined) return cached

  const contextSummary = buildContextSummary(ctx)
  const translated = await withPriorityLimit(ctx, priority, () =>
    completeRequest($, ctx, wholePrompt(target, contextSummary), blockText),
  )
  saveBlock($, ctx, bId, translated)
  return translated
}

async function pretranslateCompletedBlocks(
  $: EngineInterface,
  ctx: RuntimeContext,
  source: string,
  target: string,
): Promise<void> {
  const allBlocks = splitBlocks(source)
  if (allBlocks.length < 2) return
  const finalizedProse = allBlocks
    .slice(0, -1)
    .filter(needsTranslation)
    .map(b => b.text)

  for (const text of finalizedProse) {
    const bId = blockCacheId(target, text)
    if (ctx.blockCache.get(bId) !== undefined || ctx.inflightBlocks.has(bId)) continue
    ctx.inflightBlocks.add(bId)
    void translateSingleBlock($, ctx, text, target, 1)
      .then(() => {
        $.ui.invalidate('ui.render')
      })
      .catch(() => {
        // Full reply pass retries if needed
      })
      .finally(() => {
        ctx.inflightBlocks.delete(bId)
      })
  }
}

async function publishReplyRecord(
  $: EngineInterface,
  ctx: RuntimeContext,
  id: string,
  record: TranslationRecord,
  persist: boolean,
): Promise<void> {
  ctx.replyCache.set(id, record)
  await $.state.set({ ...translatedRef, id }, record)
  if (persist) {
    persistStore($, ctx, `t:${id}`, record)
  }
}

async function translateThinkingBlock(
  $: EngineInterface,
  ctx: RuntimeContext,
  id: string,
  thinkingText: string,
  target: string,
  attempt = 1,
): Promise<void> {
  if (ctx.inflight.has(id)) return
  ctx.inflight.add(id)
  let failed = false
  try {
    const existing = await getSavedTranslation($, ctx, id)
    if (existing) {
      await $.state.set({ ...translatedRef, id }, existing)
      return
    }
    const started = await safeNow($)
    const protectedText = protectFencedCode(thinkingText)
    const contextSummary = buildContextSummary(ctx)
    // Thinking blocks are often intermediate notes: use fast effort if text is short so UI feels instant
    const curEffort = await getEffort($, ctx)
    const eff: ThinkingEffort =
      thinkingText.length < 300 && (curEffort === 'high' || curEffort === 'max') ? 'disabled' : curEffort
    const raw = await withPriorityLimit(ctx, 1, () =>
      completeRequest($, ctx, thinkingPrompt(target, contextSummary), protectedText.text, undefined, eff),
    )
    const restored = restoreFencedCode(raw, protectedText.blocks)
    const finished = await safeNow($)
    const ms = started > 0 && finished >= started ? finished - started : 0
    await publishReplyRecord($, ctx, id, { whole: restored, ms }, true)
    $.ui.invalidate('ui.render')
  } catch (err) {
    failed = true
    if (attempt >= MAX_ATTEMPTS) {
      await $.ui.toast(`cc-translate: ${describeError(err)}`)
    }
  } finally {
    ctx.inflight.delete(id)
  }
  if (failed && attempt < MAX_ATTEMPTS) {
    $.clock.after(RETRY_MS, () => {
      void translateThinkingBlock($, ctx, id, thinkingText, target, attempt + 1)
    })
  }
}

async function translateReply(
  $: EngineInterface,
  ctx: RuntimeContext,
  id: string,
  source: string,
  target: string,
  attempt = 1,
): Promise<void> {
  if (ctx.inflight.has(id)) return
  ctx.inflight.add(id)
  let failed = false

  try {
    const existing = await getSavedTranslation($, ctx, id)
    if (existing && !existing.partial) {
      await $.state.set({ ...translatedRef, id }, existing)
      return
    }

    const started = await safeNow($)
    const proseBlocks = splitBlocks(source)
      .filter(needsTranslation)
      .map(b => b.text)

    if (proseBlocks.length === 0) return

    if (proseBlocks.length === 1) {
      const bId = blockCacheId(target, proseBlocks[0]!)
      const cachedBlock = await getSavedBlock($, ctx, bId)
      if (cachedBlock === undefined) {
        const protectedSource = protectFencedCode(source)
        const contextSummary = buildContextSummary(ctx)
        const rawWhole = await withPriorityLimit(ctx, 1, () =>
          completeRequest($, ctx, wholePrompt(target, contextSummary), protectedSource.text),
        )
        const restored = restoreFencedCode(rawWhole, protectedSource.blocks)
        const finished = await safeNow($)
        const ms = started > 0 && finished >= started ? finished - started : 0
        if (protectedSource.blocks.length === 0) {
          saveBlock($, ctx, bId, restored)
        }
        await publishReplyRecord($, ctx, id, { whole: restored, ms }, true)
        pushContextTurn(ctx, 'assistant', source)
        return
      }
      const finished = await safeNow($)
      const ms = started > 0 && finished >= started ? finished - started : 0
      await publishReplyRecord($, ctx, id, { blocks: [cachedBlock], ms }, true)
      pushContextTurn(ctx, 'assistant', source)
      return
    }

    const resultBlocks: (string | undefined)[] = await Promise.all(
      proseBlocks.map(text => getSavedBlock($, ctx, blockCacheId(target, text))),
    )
    let doneCount = resultBlocks.filter(b => b !== undefined).length
    const totalCount = proseBlocks.length

    if (doneCount === totalCount) {
      const finished = await safeNow($)
      const ms = started > 0 && finished >= started ? finished - started : 0
      await publishReplyRecord($, ctx, id, { blocks: resultBlocks as string[], ms }, true)
      pushContextTurn(ctx, 'assistant', source)
      return
    }

    const missingOrigIndices: number[] = []
    const missingTexts: string[] = []
    for (let i = 0; i < proseBlocks.length; i++) {
      if (resultBlocks[i] === undefined) {
        missingOrigIndices.push(i)
        missingTexts.push(proseBlocks[i]!)
      }
    }

    const chunks = chunkProseBlocks(missingTexts, 6, 1600)
    const contextSummary = buildContextSummary(ctx)

    if (doneCount > 0) {
      await publishReplyRecord(
        $,
        ctx,
        id,
        { blocks: [...resultBlocks], partial: true, doneBlocks: doneCount, totalBlocks: totalCount },
        false,
      )
    }

    let chunkFallbackNeeded = false

    await Promise.all(
      chunks.map(async chunk => {
        if (chunk.blocks.length === 1) {
          const origIdx = missingOrigIndices[chunk.indices[0]!]!
          const text = chunk.blocks[0]!
          const translated = await translateSingleBlock($, ctx, text, target, 1)
          resultBlocks[origIdx] = translated
          doneCount++
        } else {
          const raw = await withPriorityLimit(ctx, 1, () =>
            completeRequest($, ctx, blocksPrompt(target, contextSummary), formatBlocksInput(chunk.blocks)),
          )
          const parsed = parseBlocksOutput(raw, chunk.blocks.length)
          if (!parsed) {
            if (chunks.length === 1) {
              chunkFallbackNeeded = true
              return
            }
            const repaired = await Promise.all(
              chunk.blocks.map(text => translateSingleBlock($, ctx, text, target, 1)),
            )
            for (let k = 0; k < chunk.indices.length; k++) {
              const origIdx = missingOrigIndices[chunk.indices[k]!]!
              resultBlocks[origIdx] = repaired[k]!
              doneCount++
            }
          } else {
            const fixed = await Promise.all(
              parsed.map((out, k) => {
                const src = chunk.blocks[k] ?? ''
                if (isUntranslatedEcho(src, out, target)) {
                  return withPriorityLimit(ctx, 1, () =>
                    completeRequest($, ctx, wholePrompt(target, contextSummary), src),
                  ).catch(() => out)
                }
                return Promise.resolve(out)
              }),
            )
            for (let k = 0; k < chunk.indices.length; k++) {
              const origIdx = missingOrigIndices[chunk.indices[k]!]!
              const src = chunk.blocks[k]!
              const tr = fixed[k]!
              saveBlock($, ctx, blockCacheId(target, src), tr)
              resultBlocks[origIdx] = tr
              doneCount++
            }
          }
        }

        if (chunks.length > 1 && doneCount < totalCount) {
          await publishReplyRecord(
            $,
            ctx,
            id,
            { blocks: [...resultBlocks], partial: true, doneBlocks: doneCount, totalBlocks: totalCount },
            false,
          )
        }
      }),
    )

    if (chunkFallbackNeeded) {
      const protectedSource = protectFencedCode(source)
      const rawWhole = await withPriorityLimit(ctx, 1, () =>
        completeRequest($, ctx, wholePrompt(target, contextSummary), protectedSource.text),
      )
      const restored = restoreFencedCode(rawWhole, protectedSource.blocks)
      const finished = await safeNow($)
      const ms = started > 0 && finished >= started ? finished - started : 0
      await publishReplyRecord($, ctx, id, { whole: restored, ms }, true)
      pushContextTurn(ctx, 'assistant', source)
      return
    }

    const finished = await safeNow($)
    const ms = started > 0 && finished >= started ? finished - started : 0
    await publishReplyRecord($, ctx, id, { blocks: resultBlocks as string[], ms }, true)
    pushContextTurn(ctx, 'assistant', source)
  } catch (err) {
    failed = true
    if (attempt >= MAX_ATTEMPTS) {
      await $.ui.toast(`cc-translate: ${describeError(err)}`)
    }
  } finally {
    ctx.inflight.delete(id)
  }

  if (failed && attempt < MAX_ATTEMPTS) {
    $.clock.after(RETRY_MS, () => {
      void translateReply($, ctx, id, source, target, attempt + 1)
    })
  }
}

async function translateLabel(
  $: EngineInterface,
  ctx: RuntimeContext,
  id: string,
  label: string,
  target: string,
  attempt = 1,
): Promise<void> {
  if (ctx.inflight.has(id)) return
  ctx.inflight.add(id)
  let failed = false
  try {
    const existing = await getSavedTranslation($, ctx, id)
    if (existing) {
      await $.state.set({ ...translatedRef, id }, existing)
      return
    }
    const started = await safeNow($)
    const curEffort = await getEffort($, ctx)
    const labelEffort: ThinkingEffort =
      label.length < 100 && (curEffort === 'high' || curEffort === 'max') ? 'disabled' : curEffort
    const raw = await withPriorityLimit(ctx, 2, () =>
      completeRequest($, ctx, labelPrompt(target), label, undefined, labelEffort),
    )
    const finished = await safeNow($)
    const ms = started > 0 && finished >= started ? finished - started : 0
    const whole = raw.split('\n')[0]?.trim() || raw.trim()
    await publishReplyRecord($, ctx, id, { whole, ms }, true)
  } catch (err) {
    failed = true
    if (attempt >= MAX_ATTEMPTS) {
      await $.ui.toast(`cc-translate: ${describeError(err)}`)
    }
  } finally {
    ctx.inflight.delete(id)
  }
  if (failed && attempt < MAX_ATTEMPTS) {
    $.clock.after(RETRY_MS, () => {
      void translateLabel($, ctx, id, label, target, attempt + 1)
    })
  }
}

function scheduleDebounced(
  $: EngineInterface,
  ctx: RuntimeContext,
  slot: string,
  source: string,
  task: () => Promise<void>,
): void {
  const existing = ctx.pendingTimers.get(slot)
  if (existing?.text === source) return
  existing?.cancel()
  const timer = $.clock.after(SETTLE_MS, () => {
    ctx.pendingTimers.delete(slot)
    void task()
  })
  ctx.pendingTimers.set(slot, { text: source, cancel: timer.cancel })
}

async function renderStepLabel(
  $: EngineInterface,
  ctx: RuntimeContext,
  mode: DisplayMode,
  slot: string,
  label: string,
): Promise<string | undefined> {
  const lang = await getLanguage($, ctx)
  const english = isMostlyEnglish(label, lang)
  if (english === undefined || (mode === 'only' && !english)) return undefined
  const target = english ? lang : 'English'
  const id = labelCacheId(target, label)
  const cached = await getSavedTranslation($, ctx, id)
  if (cached?.whole !== undefined) {
    return combinePair(label, cached.whole, mode, await getOrder($, ctx), english, (a, b) => `${a} / ${b}`)
  }
  scheduleDebounced($, ctx, slot, label, () => translateLabel($, ctx, id, label, target))
  return undefined
}

async function translateWrittenContent(
  $: EngineInterface,
  ctx: RuntimeContext,
  content: readonly { type: string; [field: string]: unknown }[],
): Promise<void> {
  if (!(await isEnabled($, ctx))) return
  const mode = await getMode($, ctx)
  const targetLang = await getLanguage($, ctx)
  const doThinking = await isTranslateThinkingEnabled($, ctx)

  for (const block of content) {
    if (block.type === 'thinking' && typeof block.thinking === 'string') {
      if (!doThinking) continue
      const thought = block.thinking.trim()
      if (!thought) continue
      const english = isMostlyEnglish(thought, targetLang)
      if (english === undefined || (mode === 'only' && !english)) continue
      const target = english ? targetLang : 'English'
      const tId = thinkingCacheId(target, thought)
      ctx.pendingThinking = { id: tId, source: thought, target }
      void translateThinkingBlock($, ctx, tId, thought, target)
    } else if (block.type === 'text' && typeof block.text === 'string') {
      const source = block.text
      const english = isMostlyEnglish(source, targetLang)
      if (english === undefined || (mode === 'only' && !english)) continue
      const target = english ? targetLang : 'English'
      const rId = replyCacheId(target, source)
      if (ctx.pendingThinking) {
        ctx.replyThinkingMap.set(rId, ctx.pendingThinking)
        ctx.pendingThinking = null
        $.ui.invalidate('ui.render')
      }
      void translateReply($, ctx, rId, source, target)
    } else if (block.type === 'tool_use' && typeof block.name === 'string') {
      if (ctx.pendingThinking && typeof block.id === 'string') {
        ctx.toolThinkingMap.set(block.id, ctx.pendingThinking)
        ctx.pendingThinking = null
      }
      const label = labelOf(block.name, block.input)
      const english = label === undefined ? undefined : isMostlyEnglish(label, targetLang)
      if (!label || english === undefined || (mode === 'only' && !english)) continue
      const target = english ? targetLang : 'English'
      void translateLabel($, ctx, labelCacheId(target, label), label, target)
    }
  }
}

async function describeProviderLine($: EngineInterface, options: PluginOptions, p: ResolvedProvider): Promise<string> {
  const hasKey = Boolean(await resolveApiKey($, options, p))
  const keyState = p.noKeyRequired ? 'no key needed' : hasKey ? 'API key set' : 'no API key'
  return `${p.name} [${p.format} · effort=${p.effort}] · ${p.model || '(no model)'} @ ${p.baseUrl} (${keyState})`
}

async function buildStatusText($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  const isOn = await isEnabled($, ctx)
  const mode = await getMode($, ctx)
  const order = await getOrder($, ctx)
  const lang = await getLanguage($, ctx)
  const spec = resolveLanguageSpec(lang)
  const fmt = await getFormat($, ctx)
  const eff = await getEffort($, ctx)
  const doThinking = await isTranslateThinkingEnabled($, ctx)
  const vis = await isVisionEnabled($, ctx)
  const pref = await read($, providerAtom)
  const chain = buildProviderChain(ctx.options, fmt, pref, eff)
  const lines = await Promise.all(chain.map(p => describeProviderLine($, ctx.options, p)))
  const modeText = isOn ? `${MODE_LABEL[mode]}${mode === 'bilingual' ? ` (${order})` : ''}` : 'OFF / 已关闭'
  const stats = `Cache / 缓存: ${ctx.replyCache.size} replies / ${ctx.blockCache.size} blocks · Context: ${ctx.recentTurns.length}`
  const verBadge = ctx.updateState.hasUpdate
    ? `v${CURRENT_VERSION} (↑ v${ctx.updateState.latestVersion} available: /translate update)`
    : `v${CURRENT_VERSION}`
  const header = `cc-translate ${verBadge}: ${modeText} | ${spec.nativeName} (${spec.name}) ⇄ English | Format: ${fmt} | Effort: ${eff} | Thinking: ${doThinking ? 'ON' : 'OFF'} | Vision: ${vis ? 'ON' : 'OFF'}`
  if (lines.length === 1) return `${header}\nProvider: ${lines[0]}\n${stats}`
  return `${header}\nProviders:\n${lines.map((l, i) => `  ${i + 1}. ${l}`).join('\n')}\n${stats}`
}

async function saveOption(
  $: EngineInterface,
  ctx: RuntimeContext,
  field: string,
  value: string | boolean,
): Promise<void> {
  ctx.options[field] = value
  try {
    await $.config.set({ key: `${$.plugin.name}.${field}`, value })
  } catch {
    // Graceful fallback in unit tests or read-only config hosts
  }
  $.ui.invalidate('ui.render')
}

async function applyPreset($: EngineInterface, ctx: RuntimeContext, presetName: string): Promise<void> {
  const p = PRESETS[presetName]
  if (!p) return
  await update($, providerAtom, () => '')
  await $.store.set('provider', '')
  await update($, formatAtom, () => p.format)
  await $.store.set('apiFormat', p.format)
  await saveOption($, ctx, 'apiFormat', p.format)
  await saveOption($, ctx, 'baseUrl', p.baseUrl)
  await saveOption($, ctx, 'model', p.model)
  ctx.settingsView = { ...ctx.settingsView, manualModel: false }
  if (p.noKeyRequired) await refreshModelList($, ctx)
}

async function runConnectionTest($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  if (ctx.testStatus.running) return 'Connection test already running…'
  ctx.testStatus = { running: true, message: '' }
  $.ui.invalidate('ui.render')
  try {
    const started = await safeNow($)
    const lang = await getLanguage($, ctx)
    const sampleEn = await completeRequest($, ctx, toEnglishPrompt(lang), '你好，这是一个连接测试。')
    const finished = await safeNow($)
    const ms = started > 0 && finished >= started ? finished - started : 0
    const fmt = await getFormat($, ctx)
    const pref = await read($, providerAtom)
    const eff = await getEffort($, ctx)
    const active = buildProviderChain(ctx.options, fmt, pref, eff)[0]
    const latency = ms > 0 ? ` (${ms}ms)` : ''
    const msg = `Connected / 连接成功${latency} · ${active?.model ?? ''} · "${sampleEn.slice(0, 60)}"`
    ctx.testStatus = { running: false, message: `✓ ${ms > 0 ? `${ms}ms · ` : ''}${active?.model ?? ''} · "${sampleEn.slice(0, 60)}"` }
    $.ui.invalidate('ui.render')
    return msg
  } catch (err) {
    const msg = `Failed / 连接失败: ${describeError(err)}`
    ctx.testStatus = { running: false, message: `✗ ${describeError(err)}`, failed: true }
    $.ui.invalidate('ui.render')
    return msg
  }
}

async function refreshModelList($: EngineInterface, ctx: RuntimeContext): Promise<void> {
  // The newest request wins, so a reply for an old URL or key never replaces a newer one
  const request = ctx.models.request + 1
  ctx.models = { ...ctx.models, request, running: true, error: '' }
  $.ui.invalidate('ui.render')
  let result = { baseUrl: '', ids: [] as string[], error: '' }
  try {
    result = { ...(await fetchModelIds($, ctx.options, await getFormat($, ctx))), error: '' }
  } catch (err) {
    result.error = `${uiLabelsFor(await getLanguage($, ctx)).modelsFailed}: ${describeError(err)}`
  }
  if (ctx.models.request !== request) return
  ctx.models = { request, running: false, ...result }
  $.ui.invalidate('ui.render')
}

async function renderThinkingHeader(
  $: EngineInterface,
  ctx: RuntimeContext,
  e: RenderInput<'AssistantMessage' | 'ToolUse'>,
  thinkingRef: ThinkingRef | undefined,
  lang: string,
): Promise<RenderElement | undefined> {
  if (!thinkingRef || !(await isTranslateThinkingEnabled($, ctx))) return undefined
  const ui = $.ui.resolve(e)
  if (!ui?.Box || !ui?.Button || !ui?.Text) return undefined
  const { Box, Button, Text } = ui
  const labels = uiLabelsFor(lang)
  const record = await getSavedTranslation($, ctx, thinkingRef.id)
  const hidden = Boolean((await $.state.get({ ...hideThinkingRef, id: thinkingRef.id })).value)

  if (!record?.whole) {
    return Box({
      key: `cc-think-pending-${thinkingRef.id}`,
      marginBottom: 1,
      children: Text({ dimColor: true, children: labels.thinkingPending }),
    })
  }

  return Box({
    key: `cc-think-box-${thinkingRef.id}`,
    flexDirection: 'column',
    marginBottom: 1,
    children: [
      Box({
        flexDirection: 'row',
        gap: 2,
        children: [
          Text({ dimColor: true, bold: true, children: labels.thinkingHeader }),
          Button({
            key: `cc-think-toggle-${thinkingRef.id}`,
            label: hidden ? labels.showThinking : labels.hideThinking,
            plain: true,
            hover: { bold: true },
            onPress: () => {
              void (async () => {
                await $.state.set({ ...hideThinkingRef, id: thinkingRef.id }, !hidden)
                $.ui.invalidate('ui.render')
              })()
            },
            children: Text({ dimColor: true, underline: true, children: hidden ? labels.showThinking : labels.hideThinking }),
          }),
        ],
      }),
      ...(!hidden
        ? [
            Box({
              marginLeft: 2,
              children: Text({ dimColor: true, children: record.whole }),
            }),
          ]
        : []),
    ],
  })
}

function wrapWithHeaderAndFooter(
  $: EngineInterface,
  e: RenderInput<'UserMessage' | 'AssistantMessage'>,
  drawing: RenderElement,
  header: RenderElement | undefined,
  toggleKey: string,
  toggleLabel: string | undefined,
  onToggle: (() => Promise<void>) | undefined,
  statusText?: string,
): RenderElement {
  const ui = $.ui.resolve(e)
  if (!ui?.Box || !ui?.Button || !ui?.Text) return drawing
  const { Box, Button, Text } = ui
  const hasFooter = Boolean((toggleLabel && onToggle) || statusText)
  if (!header && !hasFooter) return drawing

  return Box({
    flexDirection: 'column',
    children: [
      ...(header ? [header] : []),
      drawing,
      ...(hasFooter
        ? [
            Box({
              key: `cc-toggle-row-${toggleKey}`,
              marginLeft: 2,
              flexDirection: 'row',
              gap: 2,
              children: [
                ...(toggleLabel && onToggle
                  ? [
                      Button({
                        key: `cc-toggle-btn-${toggleKey}`,
                        label: toggleLabel,
                        plain: true,
                        hover: { bold: true },
                        onPress: () => {
                          void onToggle()
                        },
                        children: Text({ dimColor: true, underline: true, children: toggleLabel }),
                      }),
                    ]
                  : []),
                ...(statusText ? [Text({ dimColor: true, children: statusText })] : []),
              ],
            }),
          ]
        : []),
    ],
  })
}

// Terminal columns a label takes: CJK, kana, hangul and full-width forms take two
function labelColumns(text: string): number {
  return [...text].reduce((sum, ch) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(ch) ? 2 : 1), 0)
}

async function openSettingsPane($: EngineInterface, ctx: RuntimeContext): Promise<void> {
  const labels = uiLabelsFor(await getLanguage($, ctx))
  ctx.settingsView = { more: false, manualModel: false }
  await $.ui.open({
    id: SETTINGS_PANE_ID,
    title: labels.settingsTitle,
    focus: true,
    closeOnEscape: true,
    rows: 20,
    columns: 64,
  })
  const main = buildMainProvider(ctx.options, await getFormat($, ctx), 'disabled')
  if (ctx.models.baseUrl !== main.baseUrl && (await resolveApiKey($, ctx.options, main))) {
    void refreshModelList($, ctx)
  }
}

// ---- Mod Registration ----

export const register: Register = (on, configuredOptions) => {
  const ctx = createContext(configuredOptions)

  on('session.start', async ($, e, next) => {
    // Compare configuredOptions against the last seen snapshot so explicit edits made via
    // `/plugin configure` or `claude plugin configure` always take precedence over stale $.store overrides!
    const prevCfg = (await $.store.get('cc_last_user_config')) as Record<string, unknown> | undefined
    const cfgChanged = (key: string) => prevCfg !== undefined && prevCfg[key] !== ctx.options[key]

    const savedEnabled = await $.store.get('enabled')
    if (typeof savedEnabled === 'boolean' && !cfgChanged('enabled')) {
      await update($, enabledAtom, () => (savedEnabled ? 'on' : 'off'))
    } else if (cfgChanged('enabled')) {
      await $.store.delete('enabled')
    }

    const savedMode = await $.store.get('mode')
    if (MODES.includes(savedMode as DisplayMode) && !cfgChanged('mode')) {
      await update($, modeAtom, () => savedMode as DisplayMode)
    } else if (cfgChanged('mode')) {
      await $.store.delete('mode')
    }

    const savedOrder = await $.store.get('order')
    if (ORDERS.includes(savedOrder as BilingualOrder) && !cfgChanged('order')) {
      await update($, orderAtom, () => savedOrder as BilingualOrder)
    } else if (cfgChanged('order')) {
      await $.store.delete('order')
    }

    const savedLang = await $.store.get('language')
    if (typeof savedLang === 'string' && savedLang.trim() && !cfgChanged('language')) {
      await update($, languageAtom, () => savedLang.trim())
    } else if (cfgChanged('language')) {
      await $.store.delete('language')
    }

    const savedFormat = await $.store.get('apiFormat')
    if (FORMATS.includes(savedFormat as ApiFormat) && !cfgChanged('apiFormat')) {
      await update($, formatAtom, () => savedFormat as ApiFormat)
    } else if (cfgChanged('apiFormat')) {
      await $.store.delete('apiFormat')
    }

    const savedEffort = await $.store.get('thinkingEffort')
    if (EFFORTS.includes(savedEffort as ThinkingEffort) && !cfgChanged('thinkingEffort')) {
      await update($, effortAtom, () => savedEffort as ThinkingEffort)
    } else if (cfgChanged('thinkingEffort')) {
      await $.store.delete('thinkingEffort')
    }

    const savedThinking = await $.store.get('translateThinking')
    if (typeof savedThinking === 'boolean' && !cfgChanged('translateThinking')) {
      await update($, thinkingAtom, () => (savedThinking ? 'on' : 'off'))
    } else if (cfgChanged('translateThinking')) {
      await $.store.delete('translateThinking')
    }

    const savedVision = await $.store.get('visionContext')
    if (typeof savedVision === 'boolean' && !cfgChanged('visionContext')) {
      await update($, visionAtom, () => (savedVision ? 'on' : 'off'))
    } else if (cfgChanged('visionContext')) {
      await $.store.delete('visionContext')
    }

    const savedProvider = await $.store.get('provider')
    if (typeof savedProvider === 'string') {
      await update($, providerAtom, () => savedProvider)
    }

    const savedBar = await $.store.get('showBar')
    if (typeof savedBar === 'boolean' && !cfgChanged('showBar')) {
      await update($, showBarAtom, () => (savedBar ? 'on' : 'off'))
    } else if (cfgChanged('showBar')) {
      await $.store.delete('showBar')
    }

    await $.store.set('cc_last_user_config', {
      enabled: ctx.options.enabled,
      mode: ctx.options.mode,
      order: ctx.options.order,
      language: ctx.options.language,
      apiFormat: ctx.options.apiFormat,
      thinkingEffort: ctx.options.thinkingEffort,
      translateThinking: ctx.options.translateThinking,
      visionContext: ctx.options.visionContext,
      showBar: ctx.options.showBar,
    })

    await $.command.register({
      name: 'translate',
      description: 'Multilingual translation: /translate on|off|only|bilingual|lang|thinking|format|effort|vision|provider|settings|test|update|status',
      argumentHint: 'on | off | only | bilingual | lang <code> | thinking on|off | settings | test | update | status',
      immediate: true,
    })
    return next(e)
  })

  on('session.end', async (_$, e, next) => {
    clearSessionTransient(ctx, true)
    return next(e)
  })

  on('classic.SessionStart', async ($, e, next) => {
    clearSessionTransient(ctx, e.source !== 'compact')
    $.ui.invalidate('ui.render')
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'translate' }, async ($, e) => {
    const raw = e.args.trim()
    const lower = raw.toLowerCase()
    const [cmd = '', ...rest] = lower.split(/\s+/)
    const arg = rest.join(' ').trim()
    const rawArg = raw.slice(cmd.length).trim()

    if (cmd === 'on') {
      await update($, enabledAtom, () => 'on')
      await $.store.set('enabled', true)
      await saveOption($, ctx, 'enabled', true)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'off') {
      await update($, enabledAtom, () => 'off')
      await $.store.set('enabled', false)
      await saveOption($, ctx, 'enabled', false)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'only' || cmd === 'bilingual') {
      await update($, enabledAtom, () => 'on')
      await update($, modeAtom, () => cmd)
      await $.store.set('enabled', true)
      await $.store.set('mode', cmd)
      await saveOption($, ctx, 'enabled', true)
      await saveOption($, ctx, 'mode', cmd)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'translation-first' || cmd === 'original-first') {
      await update($, orderAtom, () => cmd)
      await $.store.set('order', cmd)
      await saveOption($, ctx, 'order', cmd)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'lang' || cmd === 'language') {
      if (!rawArg) {
        const list = SUPPORTED_LANGUAGES.map(l => `${l.code} (${l.nativeName} / ${l.name})`).join('\n  ')
        return { text: `Supported languages:\n  auto (Follow system locale)\n  ${list}\n\nUsage: /translate lang auto | ja` }
      }
      if (arg === 'auto' || arg === 'system') {
        await update($, languageAtom, () => 'auto')
        await $.store.set('language', 'auto')
        await saveOption($, ctx, 'language', 'auto')
        return { text: await buildStatusText($, ctx) }
      }
      const spec = resolveLanguageSpec(rawArg)
      await update($, languageAtom, () => spec.name)
      await $.store.set('language', spec.name)
      await saveOption($, ctx, 'language', spec.name)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'thinking' || cmd === 'thought') {
      if (arg === 'on' || arg === 'off') {
        const val = arg === 'on'
        await update($, thinkingAtom, () => (val ? 'on' : 'off'))
        await $.store.set('translateThinking', val)
        await saveOption($, ctx, 'translateThinking', val)
        return { text: await buildStatusText($, ctx) }
      }
      return { text: 'Usage / 用法: /translate thinking on | off' }
    }
    if (cmd === 'format') {
      if (!FORMATS.includes(arg as ApiFormat)) {
        return { text: 'Usage / 用法: /translate format auto | openai | anthropic' }
      }
      await update($, formatAtom, () => arg as ApiFormat)
      await $.store.set('apiFormat', arg)
      await saveOption($, ctx, 'apiFormat', arg)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'effort') {
      if (!EFFORTS.includes(arg as ThinkingEffort)) {
        return { text: `Usage / 用法: /translate effort ${EFFORTS.join(' | ')}` }
      }
      await update($, effortAtom, () => arg as ThinkingEffort)
      await $.store.set('thinkingEffort', arg)
      await saveOption($, ctx, 'thinkingEffort', arg)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'vision') {
      if (arg === 'on' || arg === 'off') {
        const val = arg === 'on'
        await update($, visionAtom, () => (val ? 'on' : 'off'))
        await $.store.set('visionContext', val)
        await saveOption($, ctx, 'visionContext', val)
        return { text: `cc-translate: Vision context ${val ? 'ON / 已开启' : 'OFF / 已关闭'}` }
      }
      return { text: 'Usage / 用法: /translate vision on | off' }
    }
    if (cmd === 'provider' || cmd === 'providers') {
      if (arg) {
        const picked = arg === 'default' ? '' : arg
        if (picked && !PRESETS[picked]) {
          return { text: `Unknown preset "${picked}". Available: ${PRESET_NAMES.join(', ')} or default` }
        }
        await update($, providerAtom, () => picked)
        await $.store.set('provider', picked)
        $.ui.invalidate('ui.render')
      }
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'bar') {
      if (arg === 'on' || arg === 'off') {
        const show = arg === 'on'
        await update($, showBarAtom, () => (show ? 'on' : 'off'))
        await $.store.set('showBar', show)
        await saveOption($, ctx, 'showBar', show)
        return { text: `cc-translate: Status bar ${show ? 'shown / 已开启' : 'hidden / 已隐藏'}` }
      }
      return { text: 'Usage / 用法: /translate bar on | off' }
    }
    if (cmd === 'settings' || cmd === 'config') {
      await openSettingsPane($, ctx)
      return {}
    }
    if (cmd === 'test' || cmd === 'check') {
      const msg = await runConnectionTest($, ctx)
      return { text: `cc-translate: ${msg}` }
    }
    if (cmd === 'update' || cmd === 'upgrade') {
      const msg = await performGitHubUpdate($, ctx.updateState)
      return { text: `cc-translate: ${msg}` }
    }
    if (cmd === 'check-update') {
      const res = await checkGitHubUpdate($, ctx.updateState, true)
      return { text: `cc-translate: ${res.message}` }
    }
    if (!cmd || cmd === 'status') {
      return { text: await buildStatusText($, ctx) }
    }
    return { text: USAGE }
  })

  // Translate /btw quick questions
  on('command.run', { command: 'btw' }, async ($, e, next) => {
    const lang = await getLanguage($, ctx)
    if (!(await isEnabled($, ctx)) || !e.args.trim() || isMostlyEnglish(e.args, lang) !== false) {
      return next(e)
    }
    try {
      const english = await translateOutgoingPrompt($, ctx, e.args)
      return next({ ...e, args: english })
    } catch (err) {
      await $.ui.toast(`cc-translate: /btw translation failed, sent as typed (${describeError(err)})`)
      return next(e)
    }
  }).catch(($, e, next) => next(e))

  // Outgoing Prompt Translation (Native -> English)
  on('prompt.submit', async ($, e, next) => {
    const lang = await getLanguage($, ctx)
    if (
      e.command ||
      e.isMeta ||
      (e.origin && !['composer', 'bridge', 'sdk'].includes(e.origin.kind)) ||
      !(await isEnabled($, ctx)) ||
      isSlashOrShell(e.text) ||
      isMostlyEnglish(e.text, lang) !== false
    ) {
      return next(e)
    }

    if ((await isVisionEnabled($, ctx)) && hasImagePlaceholder(e.text)) {
      return next(e)
    }

    const labels = uiLabelsFor(lang)
    ctx.translatingInput = true
    $.ui.status(labels.translatingPrompt)
    $.ui.invalidate('ui.render')
    let english: string
    try {
      english = await translateOutgoingPrompt($, ctx, e.text)
    } catch (err) {
      const reason = describeError(err)
      await $.ui.toast(`cc-translate: Prompt translation failed, sent as typed (${reason})`)
      ctx.failedPrompts.set(hash(e.text.trim()), reason)
      return next(e)
    } finally {
      ctx.translatingInput = false
      $.ui.status(undefined)
      $.ui.invalidate('ui.render')
    }

    await rememberPromptPair($, ctx, e.text, english)
    return next({ ...e, text: english })
  }).catch(($, e, next) => next(e))

  // Handles prompts with attached images (with vision context!) or first-turn prompts before prompt.submit loaded
  on('session.append', { door: 'prompt' }, async ($, e, next) => {
    if (e.agentId || e.message.isMeta || !(await isEnabled($, ctx))) return next(e)
    const content = e.message.content
    const typedText = content
      .filter(block => block.type === 'text' && typeof block.text === 'string')
      .map(block => block.text as string)
      .join('\n\n')

    const lang = await getLanguage($, ctx)
    if (!typedText.trim() || isSlashOrShell(typedText)) {
      return next(e)
    }

    // Prevent double-translation when prompt.submit already translated a prompt that quotes many native UI strings
    const key = hash(typedText.trim())
    if (await getSavedPromptText($, ctx, 'original', key)) {
      return next(e)
    }

    if (isMostlyEnglish(typedText, lang) !== false) {
      return next(e)
    }

    let reason = ctx.failedPrompts.get(key)
    ctx.failedPrompts.delete(key)

    const images = (await isVisionEnabled($, ctx)) ? extractImagesFromContent(content) : []
    const hasImages = images.length > 0
    const labels = uiLabelsFor(lang)

    let english: string | undefined
    if (reason === undefined) {
      ctx.translatingInput = true
      $.ui.status(hasImages ? labels.translatingVisionPrompt : labels.translatingPrompt)
      $.ui.invalidate('ui.render')
      try {
        english = await translateOutgoingPrompt($, ctx, typedText, hasImages ? images : undefined)
      } catch (err) {
        reason = describeError(err)
      } finally {
        ctx.translatingInput = false
        $.ui.status(undefined)
        $.ui.invalidate('ui.render')
      }
    }

    if (english === undefined) {
      const stored = await next(e)
      await $.session.append({
        message: {
          type: 'system',
          content: [{ type: 'text', text: `cc-translate: Prompt reached Claude untranslated (${reason})` }],
        },
      })
      return stored
    }

    await rememberPromptPair($, ctx, typedText, english)
    let placed = false
    const rewritten = content.flatMap(block => {
      if (block.type !== 'text') return [block]
      if (placed) return []
      placed = true
      return [{ type: 'text', text: english }]
    })
    return next({ ...e, message: { ...e.message, content: rewritten } })
  }).catch(($, e, next) => next(e))

  // Observe Claude's response (text, thinking, tool_use) without mutating signed thinking blocks
  on('session.append', { door: 'response' }, async ($, e, next) => {
    const stored = await next(e)
    if (!e.agentId) {
      void translateWrittenContent($, ctx, stored.message?.content ?? e.message.content)
    }
    return stored
  }).catch(($, e, next) => next(e))

  // Interactive AskUserQuestion: translate user's native-language answers back to English
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const result = await next(e)
    if (!(await isEnabled($, ctx)) || result.deny || result.isError || !result.result) return result
    const output = result.result as AskQuestionResult
    if (!output.answers || typeof output.answers !== 'object') return result

    const lang = await getLanguage($, ctx)
    const translatedAnswers: Record<string, string> = { ...output.answers }
    let changed = false
    for (const [qKey, ansVal] of Object.entries(output.answers)) {
      if (typeof ansVal === 'string' && ansVal.trim() && isMostlyEnglish(ansVal, lang) === false) {
        try {
          translatedAnswers[qKey] = await translateOutgoingPrompt($, ctx, ansVal)
          changed = true
        } catch {
          // keep original answer
        }
      }
    }
    if (!changed) return result
    return {
      result: { ...output, answers: translatedAnswers },
      ...(result.context ? { context: result.context } : {}),
    }
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const mode = await getMode($, ctx)
    const questions = e.props.questions as AskQuestionItem[] | undefined
    if (!Array.isArray(questions)) return next(e)

    let changed = false
    const translatedQuestions = await Promise.all(
      questions.map(async (q, qi) => {
        const qSlot = `askq:${e.requestId ?? ''}:${qi}`
        const qShown = q.question ? await renderStepLabel($, ctx, mode, `${qSlot}:q`, q.question) : undefined
        const hShown = q.header ? await renderStepLabel($, ctx, mode, `${qSlot}:h`, q.header) : undefined
        let optionsChanged = false
        const opts = Array.isArray(q.options)
          ? await Promise.all(
              q.options.map(async (opt, oi) => {
                const lShown = opt.label
                  ? await renderStepLabel($, ctx, mode, `${qSlot}:o${oi}:l`, opt.label)
                  : undefined
                const dShown = opt.description
                  ? await renderStepLabel($, ctx, mode, `${qSlot}:o${oi}:d`, opt.description)
                  : undefined
                if (lShown || dShown) optionsChanged = true
                return {
                  ...opt,
                  ...(lShown ? { label: lShown } : {}),
                  ...(dShown ? { description: dShown } : {}),
                }
              }),
            )
          : q.options
        if (qShown || hShown || optionsChanged) changed = true
        return {
          ...q,
          ...(qShown ? { question: qShown } : {}),
          ...(hShown ? { header: hShown } : {}),
          ...(optionsChanged ? { options: opts } : {}),
        }
      }),
    )
    return changed ? next({ ...e, props: { ...e.props, questions: translatedQuestions } }) : next(e)
  })

  // Message Rendering
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const meta = e.props as { task?: unknown; from?: unknown }
    if (meta.task || meta.from) return next(e)
    const mode = await getMode($, ctx)
    const lang = await getLanguage($, ctx)
    const labels = uiLabelsFor(lang)
    const id = hash(e.props.text.trim())
    const [original, english] = await Promise.all([
      getSavedPromptText($, ctx, 'original', id),
      getSavedPromptText($, ctx, 'english', id),
    ])
    const typedText = original ?? (english ? e.props.text : undefined)
    const sentEnglish = original ? e.props.text : english
    if (!typedText || !sentEnglish) return next(e)

    const toggleId = `user:${hash(sentEnglish.trim())}`
    const forceEnglish = Boolean((await $.state.get({ ...showOriginalRef, id: toggleId })).value)
    const shown = forceEnglish
      ? sentEnglish
      : combinePair(typedText, sentEnglish, mode, await getOrder($, ctx), false, (a, b) => `${a}\n\n↳ ${b}`)

    const drawing = await next({ ...e, props: { ...e.props, text: shown } })
    if (mode !== 'only') return drawing

    return wrapWithHeaderAndFooter(
      $,
      e,
      drawing,
      undefined,
      toggleId,
      forceEnglish ? labels.showMyOriginal : labels.viewSentEnglish,
      async () => {
        await $.state.set({ ...showOriginalRef, id: toggleId }, !forceEnglish)
        $.ui.invalidate('ui.render')
      },
    )
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const mode = await getMode($, ctx)
    const lang = await getLanguage($, ctx)
    const labels = uiLabelsFor(lang)
    const source = e.props.text
    const english = isMostlyEnglish(source, lang)
    if (english === undefined || (mode === 'only' && !english)) return next(e)

    const target = english ? lang : 'English'
    const id = replyCacheId(target, source)
    const thinkingRef = ctx.replyThinkingMap.get(id)
    const thinkingHeader = await renderThinkingHeader($, ctx, e, thinkingRef, lang)
    const record = await getSavedTranslation($, ctx, id)

    if (record) {
      const toggleId = `assistant:${id}`
      const forceOriginal = Boolean((await $.state.get({ ...showOriginalRef, id: toggleId })).value)
      const renderedText = layoutReply(source, record, mode, await getOrder($, ctx), english, forceOriginal)
      const drawing = await next({ ...e, props: { ...e.props, text: renderedText } })

      const statusText = record.partial
        ? labels.progressLong(record.doneBlocks ?? 0, record.totalBlocks ?? 0)
        : typeof record.ms === 'number' && record.ms > 0
          ? `(${(record.ms / 1000).toFixed(1)}s)`
          : undefined

      if (mode !== 'only') {
        return wrapWithHeaderAndFooter($, e, drawing, thinkingHeader, toggleId, undefined, undefined, undefined)
      }

      return wrapWithHeaderAndFooter(
        $,
        e,
        drawing,
        thinkingHeader,
        toggleId,
        forceOriginal ? labels.showTranslated : labels.viewOriginalEnglish,
        async () => {
          await $.state.set({ ...showOriginalRef, id: toggleId }, !forceOriginal)
          $.ui.invalidate('ui.render')
        },
        statusText,
      )
    }

    if (e.props.onScreen === null) {
      const drawing = await next(e)
      return thinkingHeader
        ? wrapWithHeaderAndFooter($, e, drawing, thinkingHeader, `offscreen:${id}`, undefined, undefined)
        : drawing
    }

    const allBlocks = splitBlocks(source)
    const proseBlocks = allBlocks.filter(needsTranslation).map(b => b.text)
    if (proseBlocks.length >= 2) {
      void pretranslateCompletedBlocks($, ctx, source, target)
      const cachedPartial = proseBlocks.map(t => ctx.blockCache.get(blockCacheId(target, t)))
      const readyCount = cachedPartial.filter(x => x !== undefined).length
      if (readyCount > 0) {
        const partialRec: TranslationRecord = {
          blocks: cachedPartial,
          partial: true,
          doneBlocks: readyCount,
          totalBlocks: proseBlocks.length,
        }
        const renderedPartial = layoutReply(source, partialRec, mode, await getOrder($, ctx), english, false)
        const slot = `${e.requestId ?? ''}:${source.slice(0, 48)}`
        scheduleDebounced($, ctx, slot, source, () => translateReply($, ctx, id, source, target))
        const drawing = await next({ ...e, props: { ...e.props, text: renderedPartial } })
        return wrapWithHeaderAndFooter(
          $,
          e,
          drawing,
          thinkingHeader,
          `partial:${id}`,
          undefined,
          undefined,
          mode === 'only' ? labels.progressLive(readyCount, proseBlocks.length) : undefined,
        )
      }
    }

    const slot = `${e.requestId ?? ''}:${source.slice(0, 48)}`
    scheduleDebounced($, ctx, slot, source, () => translateReply($, ctx, id, source, target))
    const drawing = await next(e)
    return thinkingHeader
      ? wrapWithHeaderAndFooter($, e, drawing, thinkingHeader, `pending:${id}`, undefined, undefined)
      : drawing
  })

  // Tool Step Labels (also displays thinking translation if a thinking block directly preceded a tool call)
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const lang = await getLanguage($, ctx)
    const thinkingRef = ctx.toolThinkingMap.get(e.props.tool_use_id)
    const thinkingHeader = await renderThinkingHeader($, ctx, e, thinkingRef, lang)

    const label = labelOf(e.props.tool, e.props.input)
    let nextEvent = e
    if (label) {
      const mode = await getMode($, ctx)
      const slot = `label:${e.props.tool_use_id}`
      const shown = await renderStepLabel($, ctx, mode, slot, label)
      if (shown) {
        const input = { ...(e.props.input as Record<string, unknown>), [labelFieldOf(e.props.tool)]: shown }
        nextEvent = { ...e, props: { ...e.props, input } }
      }
    }

    const drawing = await next(nextEvent)
    if (!thinkingHeader) return drawing
    const ui = $.ui.resolve(e)
    if (!ui?.Box) return drawing
    return ui.Box({ flexDirection: 'column', children: [thinkingHeader, drawing] })
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    // Respect Claude Code's native collapsed state; never force-expand tool groups into raw output floods
    if (!e.props.isExpanded) return next(e)
    const mode = await getMode($, ctx)
    let changed = false
    const calls = await Promise.all(
      e.props.calls.map(async (call, idx) => {
        const label = labelOf(call.tool, call.input)
        if (!label) return call
        const slot = `label:${call.tool_use_id ?? `${e.requestId}:${idx}`}`
        const shown = await renderStepLabel($, ctx, mode, slot, label)
        if (!shown) return call
        changed = true
        return { ...call, input: { ...(call.input as Record<string, unknown>), [labelFieldOf(call.tool)]: shown } }
      }),
    )
    return changed ? next({ ...e, props: { ...e.props, calls } }) : next(e)
  })

  // Compact Status Bar Above Prompt
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawing = await next(e)
    if (e.props.hasSurvey || !(await isBarVisible($, ctx))) return drawing
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return drawing

    const ui = $.ui.resolve(e)
    if (!ui?.Box || !ui?.Text || !ui?.Button) return drawing
    const { Box, Text, Button } = ui

    if (!ctx.updateChecked) {
      ctx.updateChecked = true
      void checkGitHubUpdate($, ctx.updateState, false)
    }

    const isOn = await isEnabled($, ctx)
    const mode = await getMode($, ctx)
    const lang = await getLanguage($, ctx)
    const spec = resolveLanguageSpec(lang)
    const labels = uiLabelsFor(lang)
    const fmt = await getFormat($, ctx)
    const eff = await getEffort($, ctx)
    const doThinking = await isTranslateThinkingEnabled($, ctx)
    const pref = await read($, providerAtom)
    const active = buildProviderChain(ctx.options, fmt, pref, eff)[0]
    const hasKey = active ? Boolean(await resolveApiKey($, ctx.options, active)) : false

    const chip = (key: string, label: string, color: 'success' | 'warning' | 'briefLabelYou', onPress: () => void | Promise<void>) =>
      Box({
        key: `cc-bar-${key}`,
        flexShrink: 0,
        children: Button({
          key: `cc-btn-${key}`,
          label,
          plain: true,
          hover: { bold: true },
          onPress,
          children: Text({ color, children: label }),
        }),
      })

    return Box({
      flexDirection: 'column',
      children: [
        Box({
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 2,
          children: [
            Text({ dimColor: true, children: spec.shortTag }),
            chip('toggle', isOn ? labels.onChip : labels.offChip, isOn ? 'success' : 'warning', () => {
              void (async () => {
                const nextVal = !isOn
                await update($, enabledAtom, () => (nextVal ? 'on' : 'off'))
                await $.store.set('enabled', nextVal)
                await saveOption($, ctx, 'enabled', nextVal)
              })()
            }),
            ...(isOn
              ? [
                  chip('mode', mode === 'only' ? labels.onlyMode : labels.bilingualMode, 'briefLabelYou', () => {
                    void (async () => {
                      const nextMode: DisplayMode = mode === 'only' ? 'bilingual' : 'only'
                      await update($, modeAtom, () => nextMode)
                      await $.store.set('mode', nextMode)
                      await saveOption($, ctx, 'mode', nextMode)
                    })()
                  }),
                ]
              : []),
            // Return the promise: an open that outlives the press counts as unasked and stays hidden below 144 columns
            chip('settings', labels.settingsChip, 'briefLabelYou', () => openSettingsPane($, ctx)),
            ...(ctx.updateState.hasUpdate || ctx.updateState.updating
              ? [
                  chip(
                    'update',
                    ctx.updateState.updating ? labels.updatingChip : `↑ v${ctx.updateState.latestVersion}`,
                    'warning',
                    () => {
                      void performGitHubUpdate($, ctx.updateState).then(msg => $.ui.toast(`cc-translate: ${msg}`))
                    },
                  ),
                ]
              : []),
            ...(ctx.translatingInput ? [Text({ color: 'warning', children: labels.translatingPrompt })] : []),
            ...(isOn
              ? [
                  hasKey || active?.noKeyRequired
                    ? Text({ dimColor: true, children: `${active?.model || labels.noModel} · ${eff}${doThinking ? ' · ∴' : ''}` })
                    : Text({ color: 'warning', children: labels.noKey }),
                ]
              : []),
          ],
        }),
        drawing,
      ],
    })
  })

  // Interactive Settings Modal Pane (/translate settings)
  on('ui.render', { component: 'Pane', requestId: SETTINGS_PANE_ID }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)
    const ui = $.ui.resolve(e)
    if (!ui?.Box || !ui?.Text || !ui?.Button || !ui?.Input || !ui?.Select) return next(e)
    const { Box, Text, Button, Input, Select } = ui

    const isOn = await isEnabled($, ctx)
    const mode = await getMode($, ctx)
    const order = await getOrder($, ctx)
    const rawLang = await getRawLanguageSetting($, ctx)
    const lang = await getLanguage($, ctx)
    const envLoc =
      (await $.env.get('LC_ALL')) ||
      (await $.env.get('LC_MESSAGES')) ||
      (await $.env.get('LANG')) ||
      ''
    const detectedSys = detectSystemLanguage(envLoc)
    const selectLangVal = rawLang.toLowerCase() === 'auto' || rawLang.toLowerCase() === 'system' ? 'auto' : lang
    const labels = uiLabelsFor(lang)
    const fmt = await getFormat($, ctx)
    const eff = await getEffort($, ctx)
    const doThinking = await isTranslateThinkingEnabled($, ctx)
    const vis = await isVisionEnabled($, ctx)
    const showBar = await isBarVisible($, ctx)
    // Offer a fetched list only while the Base URL it came from is still the one configured
    const main = buildMainProvider(ctx.options, fmt, eff)
    const hasKey = Boolean(await resolveApiKey($, ctx.options, main))
    const view = ctx.settingsView
    const fetchedIds = ctx.models.baseUrl === main.baseUrl ? ctx.models.ids : []
    const modelIds =
      fetchedIds.length > 0 && main.model && !fetchedIds.includes(main.model) ? [main.model, ...fetchedIds] : fetchedIds

    const fieldNames = [
      labels.fieldTranslate, labels.fieldMode, labels.fieldOrder, labels.fieldLanguage, labels.fieldThinking,
      labels.fieldProvider, labels.fieldBaseUrl, labels.fieldApiKey, labels.fieldModel, labels.fieldEffort,
      labels.fieldProtocol, labels.fieldVision, labels.fieldBar, labels.fieldFallback,
    ]
    const labelWidth = Math.max(...fieldNames.map(labelColumns)) + 2
    const row = (name: string, control: RenderElement) =>
      Box({
        flexDirection: 'row',
        children: [
          Box({ width: labelWidth, flexShrink: 0, children: Text({ dimColor: true, children: name }) }),
          Box({ flexGrow: 1, flexShrink: 1, children: control }),
        ],
      })
    const toggle = (key: string, active: boolean, set: (value: boolean) => Promise<void>) =>
      Button({
        key,
        label: active ? labels.onChip : labels.offChip,
        plain: true,
        onPress: () => set(!active),
        children: Text({ color: active ? 'success' : 'inactive', children: active ? labels.onChip : labels.offChip }),
      })
    const notice = ctx.testStatus.message
      ? { text: ctx.testStatus.message, failed: Boolean(ctx.testStatus.failed) }
      : ctx.models.error
        ? { text: ctx.models.error, failed: true }
        : undefined

    return Box({
      flexDirection: 'column',
      paddingX: 1,
      children: [
        row(
          labels.fieldTranslate,
          toggle('cc-set-enabled', isOn, async value => {
            await update($, enabledAtom, () => (value ? 'on' : 'off'))
            await $.store.set('enabled', value)
            await saveOption($, ctx, 'enabled', value)
          }),
        ),
        row(
          labels.fieldLanguage,
          Select({
            key: 'cc-set-lang',
            value: selectLangVal,
            options: [
              { value: 'auto', label: labels.autoSystemLang(detectedSys.nativeName) },
              ...SUPPORTED_LANGUAGES.map(l => ({ value: l.name, label: l.nativeName })),
            ],
            onSelect: async v => {
              await update($, languageAtom, () => v)
              await $.store.set('language', v)
              await saveOption($, ctx, 'language', v)
            },
          }),
        ),
        row(
          labels.fieldMode,
          Select({
            key: 'cc-set-mode',
            value: mode,
            options: [
              { value: 'only', label: labels.onlyMode },
              { value: 'bilingual', label: labels.bilingualMode },
            ],
            onSelect: async v => {
              const nextMode = v as DisplayMode
              await update($, modeAtom, () => nextMode)
              await $.store.set('mode', nextMode)
              await saveOption($, ctx, 'mode', nextMode)
            },
          }),
        ),
        ...(mode === 'bilingual'
          ? [
              row(
                labels.fieldOrder,
                Select({
                  key: 'cc-set-order',
                  value: order,
                  options: [
                    { value: 'translation-first', label: labels.orderTranslationFirst },
                    { value: 'original-first', label: labels.orderOriginalFirst },
                  ],
                  onSelect: async v => {
                    const nextOrder = v as BilingualOrder
                    await update($, orderAtom, () => nextOrder)
                    await $.store.set('order', nextOrder)
                    await saveOption($, ctx, 'order', nextOrder)
                  },
                }),
              ),
            ]
          : []),
        row(
          labels.fieldThinking,
          toggle('cc-set-thinking', doThinking, async value => {
            await update($, thinkingAtom, () => (value ? 'on' : 'off'))
            await $.store.set('translateThinking', value)
            await saveOption($, ctx, 'translateThinking', value)
          }),
        ),
        Box({ marginTop: 1, children: Text({ bold: true, children: labels.secEndpoint }) }),
        row(
          labels.fieldProvider,
          Select({
            key: 'cc-set-provider',
            value: main.name,
            options: [
              ...(PRESETS[main.name] ? [] : [{ value: main.name, label: labels.customProvider }]),
              ...PRESET_NAMES.map(name => ({ value: name, label: PROVIDER_TITLES[name] ?? name })),
            ],
            onSelect: v => applyPreset($, ctx, v),
          }),
        ),
        row(
          labels.fieldBaseUrl,
          Input({
            key: 'cc-set-baseurl',
            value: main.baseUrl,
            submitLabel: labels.saveBtn,
            placeholder: 'https://api.deepseek.com',
            onSubmit: async val => {
              await saveOption($, ctx, 'baseUrl', val.trim())
              await $.ui.toast('cc-translate: Base URL saved')
            },
          }),
        ),
        ...(main.noKeyRequired
          ? []
          : [
              row(
                labels.fieldApiKey,
                Input({
                  key: 'cc-set-apikey',
                  value: '',
                  submitLabel: labels.saveBtn,
                  placeholder: hasKey ? labels.keySetPlaceholder : labels.keyUnsetPlaceholder,
                  onSubmit: async val => {
                    const saved = await saveSensitiveApiKey($, val)
                    if (saved) {
                      ctx.options.apiKey = saved
                      $.ui.invalidate('ui.render')
                      await $.ui.toast('cc-translate: API Key saved')
                      await refreshModelList($, ctx)
                    }
                  },
                }),
              ),
            ]),
        row(
          labels.fieldModel,
          modelIds.length > 0 && !view.manualModel
            ? Select({
                key: 'cc-set-pick-model',
                value: main.model,
                options: [...modelIds.map(id => ({ value: id, label: id })), { value: MANUAL_MODEL, label: labels.manualModel }],
                onSelect: async v => {
                  if (v === MANUAL_MODEL) {
                    ctx.settingsView = { ...ctx.settingsView, manualModel: true }
                    $.ui.invalidate('ui.render')
                    return
                  }
                  await saveOption($, ctx, 'model', v)
                },
              })
            : Input({
                key: 'cc-set-model',
                value: main.model,
                submitLabel: labels.saveBtn,
                placeholder: 'deepseek-flash',
                onSubmit: async val => {
                  ctx.settingsView = { ...ctx.settingsView, manualModel: false }
                  await saveOption($, ctx, 'model', val.trim())
                  await $.ui.toast('cc-translate: Model ID saved')
                },
              }),
        ),
        row(
          labels.fieldEffort,
          Select({
            key: 'cc-set-effort',
            value: eff,
            options: EFFORTS.map(v => ({ value: v, label: labels.effortLabels[v] })),
            onSelect: async v => {
              const nextEff = v as ThinkingEffort
              await update($, effortAtom, () => nextEff)
              await $.store.set('thinkingEffort', nextEff)
              await saveOption($, ctx, 'thinkingEffort', nextEff)
            },
          }),
        ),
        ...(view.more
          ? [
              row(
                labels.fieldProtocol,
                Select({
                  key: 'cc-set-format',
                  value: fmt,
                  options: FORMATS.map(v => ({
                    value: v,
                    label: v === 'auto' ? labels.formatAuto : v === 'openai' ? labels.formatOpenAI : labels.formatAnthropic,
                  })),
                  onSelect: async v => {
                    const nextFmt = v as ApiFormat
                    await update($, formatAtom, () => nextFmt)
                    await $.store.set('apiFormat', nextFmt)
                    await saveOption($, ctx, 'apiFormat', nextFmt)
                  },
                }),
              ),
              row(
                labels.fieldFallback,
                Input({
                  key: 'cc-set-fallback',
                  value: cleanText(ctx.options.fallback),
                  submitLabel: labels.saveBtn,
                  placeholder: labels.fallbackPlaceholder,
                  onSubmit: async val => {
                    await saveOption($, ctx, 'fallback', val.trim())
                    await $.ui.toast('cc-translate: Fallbacks saved')
                  },
                }),
              ),
              row(
                labels.fieldVision,
                toggle('cc-set-vision', vis, async value => {
                  await update($, visionAtom, () => (value ? 'on' : 'off'))
                  await $.store.set('visionContext', value)
                  await saveOption($, ctx, 'visionContext', value)
                }),
              ),
              row(
                labels.fieldBar,
                toggle('cc-set-bar', showBar, async value => {
                  await update($, showBarAtom, () => (value ? 'on' : 'off'))
                  await $.store.set('showBar', value)
                  await saveOption($, ctx, 'showBar', value)
                }),
              ),
            ]
          : []),
        Box({
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 1,
          marginTop: 1,
          children: [
            Button({
              key: 'cc-set-test',
              variant: 'primary',
              label: ctx.testStatus.running ? labels.testingBtn : labels.testBtn,
              onPress: async () => {
                await runConnectionTest($, ctx)
              },
            }),
            Button({
              key: 'cc-set-more',
              label: view.more ? labels.lessBtn : labels.moreBtn,
              onPress: () => {
                ctx.settingsView = { ...ctx.settingsView, more: !ctx.settingsView.more }
                $.ui.invalidate('ui.render')
              },
            }),
            ...(view.more
              ? [
                  Button({
                    key: 'cc-set-fetch-models',
                    label: ctx.models.running ? labels.fetchingModelsBtn : labels.fetchModelsBtn,
                    onPress: () => refreshModelList($, ctx),
                  }),
                ]
              : []),
            ...(view.more || ctx.updateState.hasUpdate
              ? [
                  Button({
                    key: 'cc-set-update',
                    label: ctx.updateState.updating
                      ? labels.updatingBtn
                      : ctx.updateState.hasUpdate
                        ? labels.updateToBtn(ctx.updateState.latestVersion)
                        : labels.updateBtn,
                    onPress: async () => {
                      const res = await performGitHubUpdate($, ctx.updateState)
                      await $.ui.toast(`cc-translate: ${res}`)
                    },
                  }),
                ]
              : []),
          ],
        }),
        ...(notice ? [Text({ color: notice.failed ? 'error' : 'success', children: notice.text })] : []),
        Text({ dimColor: true, children: `${labels.navHint} · v${CURRENT_VERSION}` }),
      ],
    })
  })
}
