import { atom, read, update } from 'claude-code'
import type { EngineInterface, PluginOptions, Register, RenderElement, RenderInput } from 'claude-code'

import type { ApiFormat, BilingualOrder, DisplayMode, ThinkingEffort, ToggleOverride, TranslationRecord } from '../types'
import { blocksPrompt, labelPrompt, toEnglishPrompt, wholePrompt } from './prompts'
import {
  buildProviderChain,
  cleanText,
  completeWithFallback,
  DEFAULT_LANGUAGE,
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

const SETTINGS_PANE_ID = 'cc-translate-settings'

const enabledAtom = atom({ plugin: 'cc-translate', key: 'enabled' } as const, '' as ToggleOverride)
const modeAtom = atom({ plugin: 'cc-translate', key: 'mode' } as const, '' as '' | DisplayMode)
const orderAtom = atom({ plugin: 'cc-translate', key: 'order' } as const, '' as '' | BilingualOrder)
const formatAtom = atom({ plugin: 'cc-translate', key: 'apiFormat' } as const, '' as '' | ApiFormat)
const effortAtom = atom({ plugin: 'cc-translate', key: 'thinkingEffort' } as const, '' as '' | ThinkingEffort)
const visionAtom = atom({ plugin: 'cc-translate', key: 'visionContext' } as const, '' as ToggleOverride)
const providerAtom = atom({ plugin: 'cc-translate', key: 'provider' } as const, '')
const showBarAtom = atom({ plugin: 'cc-translate', key: 'showBar' } as const, '' as ToggleOverride)

const translatedRef = { plugin: 'cc-translate', key: 'translated' } as const
const originalRef = { plugin: 'cc-translate', key: 'original' } as const
const englishRef = { plugin: 'cc-translate', key: 'english' } as const
const showOriginalRef = { plugin: 'cc-translate', key: 'showOriginal' } as const

const MODES: readonly DisplayMode[] = ['only', 'bilingual']
const ORDERS: readonly BilingualOrder[] = ['translation-first', 'original-first']
const FORMATS: readonly ApiFormat[] = ['auto', 'openai', 'anthropic']
const EFFORTS: readonly ThinkingEffort[] = ['disabled', 'default', 'low', 'medium', 'high', 'max']

const MODE_LABEL: Record<DisplayMode, string> = {
  only: '仅中文（无感模式）',
  bilingual: '中英双语对照',
}

const FORMAT_LABEL: Record<ApiFormat, string> = {
  auto: '自动识别 (auto)',
  openai: 'OpenAI 格式',
  anthropic: 'Anthropic (A社) 格式',
}

const EFFORT_LABEL: Record<ThinkingEffort, string> = {
  disabled: '关闭思考 (disabled，最快)',
  default: '服务端默认 (default)',
  low: '低思考 (low)',
  medium: '中思考 (medium)',
  high: '高思考 (high)',
  max: '极限思考 (max)',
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
  '用法: /translate <子命令>',
  '  on | off                       开启 / 关闭翻译',
  '  only                           纯中文无感模式（默认，可单条点开看英文）',
  '  bilingual                      中英双语对照模式',
  '  translation-first              双语模式：中文在前',
  '  original-first                 双语模式：英文在前',
  '  format auto|openai|anthropic   切换翻译接口协议格式（兼容 OpenAI 与 A社）',
  '  effort disabled|default|low|medium|high|max   切换思考等级（如 DeepSeek Flash max）',
  '  vision on|off                  开启 / 关闭识图上下文辅助翻译',
  '  provider <预设名|default>      切换主翻译通道（deepseek / deepseek-anthropic / anthropic / zhipu / qwen / openai / openrouter / ollama）',
  '  bar on|off                     显示 / 隐藏输入框上方快捷栏',
  '  settings                       打开交互式设置面板',
  '  test                           测试当前翻译接口连接与延迟',
  '  status                         查看当前状态与通道配置',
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

// Bounded in-memory LRU cache to prevent unbounded growth in long 100+ turn sessions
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

type Priority = 0 | 1 | 2 // 0 = user prompt (highest), 1 = active reply/dialog, 2 = tool labels/backfill
type QueueItem = { priority: Priority; resolve: () => void }
type ContextTurn = { role: 'user' | 'assistant'; text: string }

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
  recentTurns: ContextTurn[]
  running: number
  queue: QueueItem[]
  translatingInput: boolean
  testStatus: { running: boolean; message: string }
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
    recentTurns: [],
    running: 0,
    queue: [],
    translatingInput: false,
    testStatus: { running: false, message: '' },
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
  if (resetContext) {
    ctx.recentTurns = []
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function languageOf(options: PluginOptions): string {
  return cleanText(options.language) || DEFAULT_LANGUAGE
}

function replyCacheId(target: string, source: string): string {
  return hash(`reply:${target}:${source.trim()}`)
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
          (entry): entry is [string, number] => Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'number',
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

async function findClaudeCli($: EngineInterface): Promise<string> {
  const home = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))
  if (home) {
    for (const name of ['claude.exe', 'claude']) {
      const candidate = `${home.replace(/[\\/]+$/, '')}/.local/bin/${name}`
      if (await $.fs.exists(candidate)) return candidate
    }
  }
  return 'claude'
}

async function saveSensitiveApiKey($: EngineInterface, keyValue: string): Promise<string | undefined> {
  const trimmed = keyValue.trim()
  if (!trimmed) return undefined
  if (/[\r\n]/.test(trimmed)) {
    await $.ui.toast('cc-translate: API Key 不能包含换行符')
    return undefined
  }
  try {
    const rows = await $.config.list()
    const owner = rows.find(row => row.key === `${$.plugin.name}.baseUrl`)?.provider.plugin
    if (!owner) throw new Error('无法定位插件配置项')
    const cli = await findClaudeCli($)
    const res = await $.process.run([cli, 'plugin', 'configure', owner, '--values-stdin', '--json'], {
      env: owner.endsWith('@inline') ? { CLAUDE_CODE_PLUGIN_DIRS: $.plugin.root } : undefined,
      stdin: JSON.stringify({ apiKey: trimmed }),
      timeoutMs: 10000,
    })
    if (res.exitCode !== 0) throw new Error('配置写入失败')
    return trimmed
  } catch {
    await $.ui.toast(
      'cc-translate: 未能自动写入密钥，请使用 /plugin configure 或设置 DEEPSEEK_API_KEY / CC_TRANSLATE_API_KEY 环境变量',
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

/**
 * Translate a user prompt into English while stripping out fenced code blocks / long logs
 * so code is never sent to the translator or modified, and injecting recent conversation context.
 */
async function translateOutgoingPrompt(
  $: EngineInterface,
  ctx: RuntimeContext,
  typedText: string,
  images?: readonly ImageAttachment[],
): Promise<string> {
  const protectedPrompt = protectFencedCode(typedText)
  const hasImages = Boolean(images && images.length > 0)
  const contextSummary = buildContextSummary(ctx)
  const rawEnglish = await withPriorityLimit(ctx, 0, () =>
    completeRequest(
      $,
      ctx,
      toEnglishPrompt(languageOf(ctx.options), hasImages, contextSummary),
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

/**
 * Pre-translate finalized earlier blocks while Claude is still streaming a long reply.
 */
async function pretranslateCompletedBlocks(
  $: EngineInterface,
  ctx: RuntimeContext,
  source: string,
  target: string,
): Promise<void> {
  const allBlocks = splitBlocks(source)
  if (allBlocks.length < 2) return
  // Everything before the last block is separated by a blank line and already finalized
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
        // Tail full-reply pass will retry if needed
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

/**
 * Chunked, parallel, progressively rendered translation for replies of any length.
 * - Reuses per-block cache from streaming pre-translation or earlier turns.
 * - Splits long replies into bounded chunks (~6 blocks / 1600 chars) translated concurrently.
 * - Updates UI progressively as each chunk completes so users don't wait for the entire long document.
 */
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

    // Single-block reply -> direct translation with fenced code protection
    if (proseBlocks.length === 1) {
      const bId = blockCacheId(target, proseBlocks[0]!)
      let translated = await getSavedBlock($, ctx, bId)
      if (translated === undefined) {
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
      await publishReplyRecord($, ctx, id, { blocks: [translated], ms }, true)
      pushContextTurn(ctx, 'assistant', source)
      return
    }

    // Multi-block reply: resolve already-cached blocks first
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

    // Collect uncached blocks and split into bounded chunks for parallel translation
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

    // If some blocks were already pre-translated during streaming, show partial progress right away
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
              // Single chunk failed tag parsing -> use whole-reply fallback with fenced code protection
              chunkFallbackNeeded = true
              return
            }
            // For multi-chunk long replies, fall back block-by-block only for this failed chunk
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
                if (isUntranslatedEcho(src, out)) {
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

        // Progressive UI update as each chunk completes on multi-chunk long replies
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
    // Short 1-line UI/tool labels don't need deep max thinking: keep them snappy while prompts/replies use full effort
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
  const english = isMostlyEnglish(label)
  if (english === undefined || (mode === 'only' && !english)) return undefined
  const target = english ? languageOf(ctx.options) : 'English'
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
  const targetLang = languageOf(ctx.options)
  for (const block of content) {
    if (block.type === 'text' && typeof block.text === 'string') {
      const source = block.text
      const english = isMostlyEnglish(source)
      if (english === undefined || (mode === 'only' && !english)) continue
      const target = english ? targetLang : 'English'
      void translateReply($, ctx, replyCacheId(target, source), source, target)
    } else if (block.type === 'tool_use' && typeof block.name === 'string') {
      const label = labelOf(block.name, block.input)
      const english = label === undefined ? undefined : isMostlyEnglish(label)
      if (!label || english === undefined || (mode === 'only' && !english)) continue
      const target = english ? targetLang : 'English'
      void translateLabel($, ctx, labelCacheId(target, label), label, target)
    }
  }
}

async function describeProviderLine($: EngineInterface, options: PluginOptions, p: ResolvedProvider): Promise<string> {
  const hasKey = Boolean(await resolveApiKey($, options, p))
  const keyState = p.noKeyRequired ? '无需 Key' : hasKey ? 'Key 已配置' : '未配置 Key'
  return `${p.name} [${p.format} · effort=${p.effort}] · ${p.model || '(未设模型)'} @ ${p.baseUrl} (${keyState})`
}

async function buildStatusText($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  const isOn = await isEnabled($, ctx)
  const mode = await getMode($, ctx)
  const order = await getOrder($, ctx)
  const fmt = await getFormat($, ctx)
  const eff = await getEffort($, ctx)
  const vis = await isVisionEnabled($, ctx)
  const pref = await read($, providerAtom)
  const chain = buildProviderChain(ctx.options, fmt, pref, eff)
  const lines = await Promise.all(chain.map(p => describeProviderLine($, ctx.options, p)))
  const modeText = isOn ? `${MODE_LABEL[mode]}${mode === 'bilingual' ? ` (${order})` : ''}` : '已关闭'
  const stats = `缓存: ${ctx.replyCache.size} 回复 / ${ctx.blockCache.size} 块 · 上下文窗口: ${ctx.recentTurns.length} 条`
  const header = `cc-translate: ${modeText} | 协议: ${FORMAT_LABEL[fmt]} | 思考: ${eff} | 识图辅助: ${vis ? '开' : '关'} | ${languageOf(ctx.options)} ⇄ English`
  if (lines.length === 1) return `${header}\n通道: ${lines[0]}\n${stats}`
  return `${header}\n通道顺序:\n${lines.map((l, i) => `  ${i + 1}. ${l}`).join('\n')}\n${stats}`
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
  await $.ui.toast(`cc-translate: 已切换为预设 ${p.label}`)
}

async function runConnectionTest($: EngineInterface, ctx: RuntimeContext): Promise<string> {
  if (ctx.testStatus.running) return '测试正在进行中…'
  ctx.testStatus = { running: true, message: '正在测试翻译接口连接…' }
  $.ui.invalidate('ui.render')
  try {
    const started = await safeNow($)
    const sampleEn = await completeRequest($, ctx, toEnglishPrompt(languageOf(ctx.options)), '你好，这是一个连接测试。')
    const finished = await safeNow($)
    const ms = started > 0 && finished >= started ? finished - started : 0
    const fmt = await getFormat($, ctx)
    const pref = await read($, providerAtom)
    const eff = await getEffort($, ctx)
    const active = buildProviderChain(ctx.options, fmt, pref, eff)[0]
    const latency = ms > 0 ? ` (${ms}ms)` : ''
    const msg = `连接成功${latency} · ${active?.name ?? 'custom'} [${active?.format ?? 'openai'} · effort=${eff}] · 示例译文: "${sampleEn.slice(0, 60)}"`
    ctx.testStatus = { running: false, message: msg }
    $.ui.invalidate('ui.render')
    return msg
  } catch (err) {
    const msg = `连接失败: ${describeError(err)}`
    ctx.testStatus = { running: false, message: msg }
    $.ui.invalidate('ui.render')
    return msg
  }
}

function wrapWithFooter(
  $: EngineInterface,
  e: RenderInput<'UserMessage' | 'AssistantMessage'>,
  drawing: RenderElement,
  toggleKey: string,
  toggleLabel: string | undefined,
  onToggle: (() => Promise<void>) | undefined,
  statusText?: string,
): RenderElement {
  const ui = $.ui.resolve(e)
  if (!ui?.Box || !ui?.Button || !ui?.Text) return drawing
  const { Box, Button, Text } = ui
  return Box({
    flexDirection: 'column',
    children: [
      drawing,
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
    ],
  })
}

async function openSettingsPane($: EngineInterface): Promise<void> {
  await $.ui.open({
    id: SETTINGS_PANE_ID,
    title: 'CC Translate 中英无感翻译设置',
    focus: true,
    closeOnEscape: true,
    rows: 29,
    columns: 76,
  })
}

// ---- Mod Registration ----

export const register: Register = (on, configuredOptions) => {
  const ctx = createContext(configuredOptions)

  on('session.start', async ($, e, next) => {
    const savedEnabled = await $.store.get('enabled')
    if (typeof savedEnabled === 'boolean') {
      await update($, enabledAtom, () => (savedEnabled ? 'on' : 'off'))
    }

    const savedMode = await $.store.get('mode')
    if (MODES.includes(savedMode as DisplayMode)) {
      await update($, modeAtom, () => savedMode as DisplayMode)
    }

    const savedOrder = await $.store.get('order')
    if (ORDERS.includes(savedOrder as BilingualOrder)) {
      await update($, orderAtom, () => savedOrder as BilingualOrder)
    }

    const savedFormat = await $.store.get('apiFormat')
    if (FORMATS.includes(savedFormat as ApiFormat)) {
      await update($, formatAtom, () => savedFormat as ApiFormat)
    }

    const savedEffort = await $.store.get('thinkingEffort')
    if (EFFORTS.includes(savedEffort as ThinkingEffort)) {
      await update($, effortAtom, () => savedEffort as ThinkingEffort)
    }

    const savedVision = await $.store.get('visionContext')
    if (typeof savedVision === 'boolean') {
      await update($, visionAtom, () => (savedVision ? 'on' : 'off'))
    }

    const savedProvider = await $.store.get('provider')
    if (typeof savedProvider === 'string') {
      await update($, providerAtom, () => savedProvider)
    }

    const savedBar = await $.store.get('showBar')
    if (typeof savedBar === 'boolean') {
      await update($, showBarAtom, () => (savedBar ? 'on' : 'off'))
    }

    await $.command.register({
      name: 'translate',
      description: '中英无感翻译控制: /translate on|off|only|bilingual|format|effort|vision|provider|settings|test|status',
      argumentHint: 'on | off | only | bilingual | format | effort | vision | provider | settings | test | status',
      immediate: true,
    })
    return next(e)
  })

  on('session.end', async (_$, e, next) => {
    clearSessionTransient(ctx, true)
    return next(e)
  })

  on('classic.SessionStart', async ($, e, next) => {
    // On /clear or new session start, reset sliding context & cancel stale timers; on /compact keep context
    clearSessionTransient(ctx, e.source !== 'compact')
    $.ui.invalidate('ui.render')
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'translate' }, async ($, e) => {
    const raw = e.args.trim().toLowerCase()
    const [cmd = '', ...rest] = raw.split(/\s+/)
    const arg = rest.join(' ').trim()

    if (cmd === 'on') {
      await update($, enabledAtom, () => 'on')
      await $.store.set('enabled', true)
      $.ui.invalidate('ui.render')
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'off') {
      await update($, enabledAtom, () => 'off')
      await $.store.set('enabled', false)
      $.ui.invalidate('ui.render')
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'only' || cmd === 'bilingual') {
      await update($, enabledAtom, () => 'on')
      await update($, modeAtom, () => cmd)
      await $.store.set('enabled', true)
      await $.store.set('mode', cmd)
      $.ui.invalidate('ui.render')
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'translation-first' || cmd === 'original-first') {
      await update($, orderAtom, () => cmd)
      await $.store.set('order', cmd)
      $.ui.invalidate('ui.render')
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'format') {
      if (!FORMATS.includes(arg as ApiFormat)) {
        return { text: '请指定有效格式: /translate format auto | openai | anthropic' }
      }
      await update($, formatAtom, () => arg as ApiFormat)
      await $.store.set('apiFormat', arg)
      await saveOption($, ctx, 'apiFormat', arg)
      return { text: await buildStatusText($, ctx) }
    }
    if (cmd === 'effort' || cmd === 'thinking') {
      if (!EFFORTS.includes(arg as ThinkingEffort)) {
        return { text: `请指定有效思考等级: /translate effort ${EFFORTS.join(' | ')}` }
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
        return { text: `cc-translate: 识图上下文辅助翻译已${val ? '开启' : '关闭'}` }
      }
      return { text: '用法: /translate vision on | off' }
    }
    if (cmd === 'provider' || cmd === 'providers') {
      if (arg) {
        const picked = arg === 'default' ? '' : arg
        if (picked && !PRESETS[picked]) {
          return { text: `未知预设 "${picked}"，可选: ${PRESET_NAMES.join(', ')} 或 default` }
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
        $.ui.invalidate('ui.render')
        return { text: `cc-translate: 快捷状态栏已${show ? '开启' : '隐藏'}` }
      }
      return { text: '用法: /translate bar on | off' }
    }
    if (cmd === 'settings' || cmd === 'config') {
      await openSettingsPane($)
      return {}
    }
    if (cmd === 'test' || cmd === 'check') {
      const msg = await runConnectionTest($, ctx)
      return { text: `cc-translate: ${msg}` }
    }
    if (!cmd || cmd === 'status') {
      return { text: await buildStatusText($, ctx) }
    }
    return { text: USAGE }
  })

  // Translate /btw quick questions
  on('command.run', { command: 'btw' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx)) || !e.args.trim() || isMostlyEnglish(e.args) !== false) {
      return next(e)
    }
    try {
      const english = await translateOutgoingPrompt($, ctx, e.args)
      return next({ ...e, args: english })
    } catch (err) {
      await $.ui.toast(`cc-translate: /btw 翻译失败，已原样发送 (${describeError(err)})`)
      return next(e)
    }
  }).catch(($, e, next) => next(e))

  // Outgoing Prompt Translation (Chinese -> English, code blocks stripped out & restored verbatim)
  on('prompt.submit', async ($, e, next) => {
    if (
      e.command ||
      e.isMeta ||
      !(await isEnabled($, ctx)) ||
      isSlashOrShell(e.text) ||
      isMostlyEnglish(e.text) !== false
    ) {
      return next(e)
    }

    // Defer prompts referencing pasted image(s) to session.append where base64 image blocks exist
    if ((await isVisionEnabled($, ctx)) && hasImagePlaceholder(e.text)) {
      return next(e)
    }

    ctx.translatingInput = true
    $.ui.status('正在将中文提示词翻译为英文发送给 Claude…')
    $.ui.invalidate('ui.render')
    let english: string
    try {
      english = await translateOutgoingPrompt($, ctx, e.text)
    } catch (err) {
      const reason = describeError(err)
      await $.ui.toast(`cc-translate: 提示词翻译失败，已按原中文发送 (${reason})`)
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

    if (!typedText.trim() || isSlashOrShell(typedText) || isMostlyEnglish(typedText) !== false) {
      return next(e)
    }

    const key = hash(typedText.trim())
    let reason = ctx.failedPrompts.get(key)
    ctx.failedPrompts.delete(key)

    const images = (await isVisionEnabled($, ctx)) ? extractImagesFromContent(content) : []
    const hasImages = images.length > 0

    let english: string | undefined
    if (reason === undefined) {
      ctx.translatingInput = true
      $.ui.status(hasImages ? '正在结合图片上下文将提示词翻译为英文…' : '正在将中文提示词翻译为英文发送给 Claude…')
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
          content: [{ type: 'text', text: `cc-translate: 本条提示词未翻译，已按原文发送给 Claude（原因：${reason}）` }],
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

  // Proactively translate Claude's response as soon as it is written to the session
  on('session.append', { door: 'response' }, async ($, e, next) => {
    const stored = await next(e)
    if (!e.agentId) {
      void translateWrittenContent($, ctx, stored.message?.content ?? e.message.content)
    }
    return stored
  }).catch(($, e, next) => next(e))

  // Interactive AskUserQuestion: translate user's Chinese answers back to English
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const result = await next(e)
    if (!(await isEnabled($, ctx)) || result.deny || result.isError || !result.result) return result
    const output = result.result as AskQuestionResult
    if (!output.answers || typeof output.answers !== 'object') return result

    const translatedAnswers: Record<string, string> = { ...output.answers }
    let changed = false
    for (const [qKey, ansVal] of Object.entries(output.answers)) {
      if (typeof ansVal === 'string' && ansVal.trim() && isMostlyEnglish(ansVal) === false) {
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
    const mode = await getMode($, ctx)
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

    return wrapWithFooter(
      $,
      e,
      drawing,
      toggleId,
      forceEnglish ? '显示我的中文' : '查看发送的英文',
      async () => {
        await $.state.set({ ...showOriginalRef, id: toggleId }, !forceEnglish)
        $.ui.invalidate('ui.render')
      },
    )
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const mode = await getMode($, ctx)
    const source = e.props.text
    const english = isMostlyEnglish(source)
    if (english === undefined || (mode === 'only' && !english)) return next(e)

    const target = english ? languageOf(ctx.options) : 'English'
    const id = replyCacheId(target, source)
    const record = await getSavedTranslation($, ctx, id)

    if (record) {
      const toggleId = `assistant:${id}`
      const forceOriginal = Boolean((await $.state.get({ ...showOriginalRef, id: toggleId })).value)
      const renderedText = layoutReply(source, record, mode, await getOrder($, ctx), english, forceOriginal)
      const drawing = await next({ ...e, props: { ...e.props, text: renderedText } })
      if (mode !== 'only') return drawing

      const statusText = record.partial
        ? `正在翻译长回复 (${record.doneBlocks ?? 0}/${record.totalBlocks ?? 0} 段)…`
        : typeof record.ms === 'number' && record.ms > 0
          ? `(${(record.ms / 1000).toFixed(1)}s)`
          : undefined

      return wrapWithFooter(
        $,
        e,
        drawing,
        toggleId,
        forceOriginal ? '显示中文译文' : '查看英文原文',
        async () => {
          await $.state.set({ ...showOriginalRef, id: toggleId }, !forceOriginal)
          $.ui.invalidate('ui.render')
        },
        statusText,
      )
    }

    // Off-screen historical scrollback: do not trigger API storms until scrolled into view
    // (newly generated replies are already proactively translated via session.append { door: 'response' })
    if (e.props.onScreen === null) {
      return next(e)
    }

    // Streaming optimization: pre-translate finalized earlier paragraphs while tail is still streaming,
    // AND render any already-translated blocks immediately!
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
        if (mode !== 'only') return drawing
        return wrapWithFooter(
          $,
          e,
          drawing,
          `partial:${id}`,
          undefined,
          undefined,
          `正在实时翻译 (${readyCount}/${proseBlocks.length} 段)…`,
        )
      }
    }

    const slot = `${e.requestId ?? ''}:${source.slice(0, 48)}`
    scheduleDebounced($, ctx, slot, source, () => translateReply($, ctx, id, source, target))
    return next(e)
  })

  // Tool Step Labels
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const label = labelOf(e.props.tool, e.props.input)
    if (!label) return next(e)
    const mode = await getMode($, ctx)
    const slot = `label:${e.props.tool_use_id}`
    const shown = await renderStepLabel($, ctx, mode, slot, label)
    if (!shown) return next(e)
    const input = { ...(e.props.input as Record<string, unknown>), [labelFieldOf(e.props.tool)]: shown }
    return next({ ...e, props: { ...e.props, input } })
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (!(await isEnabled($, ctx))) return next(e)
    const mode = await getMode($, ctx)
    if (!e.props.isExpanded && e.props.calls.some(call => labelOf(call.tool, call.input))) {
      return next({ ...e, props: { ...e.props, isExpanded: true } })
    }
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

    const isOn = await isEnabled($, ctx)
    const mode = await getMode($, ctx)
    const fmt = await getFormat($, ctx)
    const eff = await getEffort($, ctx)
    const pref = await read($, providerAtom)
    const active = buildProviderChain(ctx.options, fmt, pref, eff)[0]
    const hasKey = active ? Boolean(await resolveApiKey($, ctx.options, active)) : false

    const chip = (key: string, label: string, color: 'success' | 'warning' | 'briefLabelYou', onPress: () => void) =>
      Box({
        key: `cc-bar-${key}`,
        flexShrink: 0,
        children: Button({
          key: `cc-btn-${key}`,
          label,
          plain: true,
          hover: { bold: true },
          onPress,
          children: Text({ color, children: `[${label}]` }),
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
            Text({ dimColor: true, children: '中⇄EN' }),
            chip('toggle', isOn ? '● 开启' : '○ 关闭', isOn ? 'success' : 'warning', () => {
              void (async () => {
                const nextVal = !isOn
                await update($, enabledAtom, () => (nextVal ? 'on' : 'off'))
                await $.store.set('enabled', nextVal)
                await saveOption($, ctx, 'enabled', nextVal)
              })()
            }),
            ...(isOn
              ? [
                  chip('mode', mode === 'only' ? '仅中文' : '双语对照', 'briefLabelYou', () => {
                    void (async () => {
                      const nextMode: DisplayMode = mode === 'only' ? 'bilingual' : 'only'
                      await update($, modeAtom, () => nextMode)
                      await $.store.set('mode', nextMode)
                      await saveOption($, ctx, 'mode', nextMode)
                    })()
                  }),
                ]
              : []),
            chip('settings', '设置', 'briefLabelYou', () => {
              void openSettingsPane($)
            }),
            ...(ctx.translatingInput ? [Text({ color: 'warning', children: '正在翻译提示词…' })] : []),
            Text({
              dimColor: true,
              children: `${active?.model || '未设模型'} (${active?.format ?? 'openai'} · ${eff})${!hasKey && !active?.noKeyRequired ? ' · 未配 Key' : ''}`,
            }),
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
    const fmt = await getFormat($, ctx)
    const eff = await getEffort($, ctx)
    const vis = await isVisionEnabled($, ctx)
    const pref = await read($, providerAtom)
    const showBar = await isBarVisible($, ctx)
    const active = buildProviderChain(ctx.options, fmt, pref, eff)[0]
    const hasKey = active ? Boolean(await resolveApiKey($, ctx.options, active)) : false

    return Box({
      flexDirection: 'column',
      gap: 1,
      children: [
        Box({
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 1,
          children: [
            Button({
              key: 'cc-set-enabled',
              label: isOn ? '翻译总开关: 已开启' : '翻译总开关: 已关闭',
              onPress: async () => {
                const nextVal = !isOn
                await update($, enabledAtom, () => (nextVal ? 'on' : 'off'))
                await $.store.set('enabled', nextVal)
                await saveOption($, ctx, 'enabled', nextVal)
              },
            }),
            Button({
              key: 'cc-set-mode',
              label: `显示模式: ${MODE_LABEL[mode]}`,
              onPress: async () => {
                const nextMode: DisplayMode = mode === 'only' ? 'bilingual' : 'only'
                await update($, modeAtom, () => nextMode)
                await $.store.set('mode', nextMode)
                await saveOption($, ctx, 'mode', nextMode)
              },
            }),
            Button({
              key: 'cc-set-vision',
              label: `识图辅助: ${vis ? '开启' : '关闭'}`,
              onPress: async () => {
                const nextVis = !vis
                await update($, visionAtom, () => (nextVis ? 'on' : 'off'))
                await $.store.set('visionContext', nextVis)
                await saveOption($, ctx, 'visionContext', nextVis)
              },
            }),
            Button({
              key: 'cc-set-bar',
              label: `快捷栏: ${showBar ? '显示' : '隐藏'}`,
              onPress: async () => {
                const nextBar = !showBar
                await update($, showBarAtom, () => (nextBar ? 'on' : 'off'))
                await $.store.set('showBar', nextBar)
                await saveOption($, ctx, 'showBar', nextBar)
              },
            }),
          ],
        }),
        Box({
          flexDirection: 'column',
          children: [
            Text({ bold: true, children: '1 · 一键切换主流预设' }),
            Box({
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 1,
              children: [
                Button({ key: 'cc-p-ds', label: 'DeepSeek (OpenAI)', onPress: () => applyPreset($, ctx, 'deepseek') }),
                Button({ key: 'cc-p-dsa', label: 'DeepSeek (A社格式)', onPress: () => applyPreset($, ctx, 'deepseek-anthropic') }),
                Button({ key: 'cc-p-ant', label: 'Anthropic (A社)', onPress: () => applyPreset($, ctx, 'anthropic') }),
                Button({ key: 'cc-p-zp', label: '智谱 GLM', onPress: () => applyPreset($, ctx, 'zhipu') }),
                Button({ key: 'cc-p-qw', label: '通义 Qwen', onPress: () => applyPreset($, ctx, 'qwen') }),
                Button({ key: 'cc-p-oa', label: 'OpenAI', onPress: () => applyPreset($, ctx, 'openai') }),
                Button({ key: 'cc-p-ol', label: 'Ollama 本地', onPress: () => applyPreset($, ctx, 'ollama') }),
              ],
            }),
          ],
        }),
        Box({
          flexDirection: 'column',
          children: [
            Text({ bold: true, children: '2 · 接口协议、思考等级与地址（兼容 OpenAI 与 Anthropic/A社）' }),
            Select({
              key: 'cc-set-format',
              label: '接口协议格式',
              value: fmt,
              options: FORMATS.map(v => ({ value: v, label: FORMAT_LABEL[v] })),
              onSelect: async v => {
                const nextFmt = v as ApiFormat
                await update($, formatAtom, () => nextFmt)
                await $.store.set('apiFormat', nextFmt)
                await saveOption($, ctx, 'apiFormat', nextFmt)
              },
            }),
            Select({
              key: 'cc-set-effort',
              label: '思考等级 (Effort)',
              value: eff,
              options: EFFORTS.map(v => ({ value: v, label: EFFORT_LABEL[v] })),
              onSelect: async v => {
                const nextEff = v as ThinkingEffort
                await update($, effortAtom, () => nextEff)
                await $.store.set('thinkingEffort', nextEff)
                await saveOption($, ctx, 'thinkingEffort', nextEff)
              },
            }),
            Input({
              key: 'cc-set-baseurl',
              label: 'Base URL',
              value: cleanText(ctx.options.baseUrl) || 'https://api.deepseek.com',
              submitLabel: '保存',
              placeholder: 'https://api.deepseek.com 或 https://api.anthropic.com',
              onSubmit: async val => {
                await saveOption($, ctx, 'baseUrl', val.trim())
                await $.ui.toast('cc-translate: Base URL 已保存')
              },
            }),
            Input({
              key: 'cc-set-model',
              label: '模型 ID',
              value: cleanText(ctx.options.model) || active?.model || '',
              submitLabel: '保存',
              placeholder: 'deepseek-v4.1-flash / deepseek-flash / claude-haiku-4-5',
              onSubmit: async val => {
                await saveOption($, ctx, 'model', val.trim())
                await $.ui.toast('cc-translate: 模型 ID 已保存')
              },
            }),
            Input({
              key: 'cc-set-apikey',
              label: 'API Key',
              value: '',
              submitLabel: '保存',
              placeholder: hasKey ? '已配置（输入新 Key 可覆盖）' : '未配置（可直接粘贴，或设环境变量 DEEPSEEK_API_KEY）',
              onSubmit: async val => {
                const saved = await saveSensitiveApiKey($, val)
                if (saved) {
                  ctx.options.apiKey = saved
                  $.ui.invalidate('ui.render')
                  await $.ui.toast('cc-translate: API Key 已安全保存')
                }
              },
            }),
            Input({
              key: 'cc-set-fallback',
              label: '备用通道',
              value: cleanText(ctx.options.fallback),
              submitLabel: '保存',
              placeholder: '可选，逗号分隔，例如: zhipu, anthropic, ollama',
              onSubmit: async val => {
                await saveOption($, ctx, 'fallback', val.trim())
                await $.ui.toast('cc-translate: 备用通道已保存')
              },
            }),
          ],
        }),
        Box({
          flexDirection: 'row',
          gap: 2,
          children: [
            Button({
              key: 'cc-set-test',
              label: ctx.testStatus.running ? '正在测试…' : '测试连接',
              onPress: async () => {
                const res = await runConnectionTest($, ctx)
                await $.ui.toast(`cc-translate: ${res}`)
              },
            }),
            Button({
              key: 'cc-set-close',
              label: '关闭设置',
              onPress: () => $.ui.close({ id: SETTINGS_PANE_ID }),
            }),
          ],
        }),
        ...(ctx.testStatus.message ? [Text({ dimColor: true, children: ctx.testStatus.message })] : []),
      ],
    })
  })
}
