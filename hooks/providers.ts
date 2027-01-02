import type { EngineInterface, PluginOptions } from 'claude-code'
import type { ApiFormat, ResolvedApiFormat, ThinkingEffort } from '../types'
import { stripThinkingTags } from './text'

export type ImageAttachment = {
  mediaType: string
  data: string
}

export type PresetConfig = {
  label: string
  format: ResolvedApiFormat
  baseUrl: string
  model: string
  keyEnv?: string
  altKeyEnv?: string
  keyOption?: string
  body: Record<string, unknown>
  noKeyRequired?: boolean
}

export const DEFAULT_LANGUAGE = 'Simplified Chinese'
export const DEFAULT_BASE_URL = 'https://api.deepseek.com'
export const ANTHROPIC_VERSION = '2023-06-01'

const ANTHROPIC_THINKING_BUDGETS: Record<Exclude<ThinkingEffort, 'disabled' | 'default'>, number> = {
  low: 1024,
  medium: 2048,
  high: 4096,
  max: 8192,
}

export const PRESETS: Record<string, PresetConfig> = {
  deepseek: {
    label: 'DeepSeek (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    keyEnv: 'DEEPSEEK_API_KEY',
    keyOption: 'deepseekApiKey',
    body: {},
  },
  'deepseek-anthropic': {
    label: 'DeepSeek (Anthropic 格式)',
    format: 'anthropic',
    baseUrl: 'https://api.deepseek.com/anthropic',
    model: 'deepseek-flash',
    keyEnv: 'DEEPSEEK_API_KEY',
    keyOption: 'deepseekApiKey',
    body: {},
  },
  anthropic: {
    label: 'Anthropic (Messages 格式)',
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-haiku-4-5',
    keyEnv: 'CC_TRANSLATE_ANTHROPIC_API_KEY',
    altKeyEnv: 'ANTHROPIC_API_KEY',
    keyOption: 'anthropicApiKey',
    body: {},
  },
  zhipu: {
    label: '智谱 GLM (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    keyEnv: 'ZHIPU_API_KEY',
    keyOption: 'zhipuApiKey',
    body: {},
  },
  qwen: {
    label: '通义千问 Qwen (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-flash',
    keyEnv: 'DASHSCOPE_API_KEY',
    keyOption: 'qwenApiKey',
    body: {},
  },
  openai: {
    label: 'OpenAI (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    keyEnv: 'OPENAI_API_KEY',
    keyOption: 'openaiApiKey',
    body: {},
  },
  openrouter: {
    label: 'OpenRouter (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'deepseek/deepseek-chat',
    keyEnv: 'OPENROUTER_API_KEY',
    keyOption: 'openrouterApiKey',
    body: {},
  },
  ollama: {
    label: 'Ollama 本地模型 (OpenAI 格式)',
    format: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen3:8b',
    body: {},
    noKeyRequired: true,
  },
}

export const PRESET_NAMES = Object.keys(PRESETS)

export type ResolvedProvider = {
  name: string
  main: boolean
  format: ResolvedApiFormat
  baseUrl: string
  model: string
  effort: ThinkingEffort
  body: Record<string, unknown>
  noKeyRequired?: boolean
  keyHint: string
}

export function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function hostOf(url: string): string {
  return (/^[a-z]+:\/\/([^/]+)/i.exec(url)?.[1] ?? '').toLowerCase()
}

export function isDeepSeekModelOrHost(baseUrl: string, model: string): boolean {
  return /deepseek/i.test(model) || hostOf(baseUrl).includes('deepseek.com')
}

export function parseExtraBody(options: PluginOptions): Record<string, unknown> {
  const raw = cleanText(options.extraBody)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // ignore malformed extraBody
  }
  return {}
}

export function parseModelMap(options: PluginOptions): Record<string, string> {
  const out: Record<string, string> = {}
  for (const pair of cleanText(options.models).split(',')) {
    const at = pair.indexOf('=')
    if (at > 0) {
      out[pair.slice(0, at).trim().toLowerCase()] = pair.slice(at + 1).trim()
    }
  }
  return out
}

export function parseList(value: unknown): string[] {
  return cleanText(value)
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
}

export function detectFormat(
  requested: ApiFormat,
  baseUrl: string,
  model: string,
  presetFormat?: ResolvedApiFormat,
): ResolvedApiFormat {
  if (requested === 'openai' || requested === 'anthropic') return requested

  const lowerUrl = baseUrl.toLowerCase().replace(/\/+$/, '')
  if (lowerUrl.endsWith('/chat/completions')) return 'openai'
  if (lowerUrl.endsWith('/messages') || lowerUrl.endsWith('/anthropic') || lowerUrl.includes('/anthropic/')) {
    return 'anthropic'
  }
  const host = hostOf(lowerUrl)
  if (host.includes('anthropic.com')) return 'anthropic'
  if (presetFormat) return presetFormat

  if (/^claude[-/]/i.test(model.trim()) && !host.includes('openrouter.ai') && !host.includes('openai.com')) {
    return 'anthropic'
  }
  return 'openai'
}

export function resolveOpenAIEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) throw new Error('Translation baseUrl is not configured / 未设置翻译接口地址 (baseUrl)')
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new Error(`Invalid baseUrl "${trimmed}" (must start with http:// or https://)`)
  }
  let path = url.pathname.replace(/\/+$/, '')
  if (path.endsWith('/chat/completions')) {
    url.pathname = path
    return url.toString()
  }
  if (!path) {
    path = url.hostname.toLowerCase() === 'api.deepseek.com' ? '/chat/completions' : '/v1/chat/completions'
  } else {
    path = `${path}/chat/completions`
  }
  url.pathname = path
  return url.toString()
}

export function resolveAnthropicEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) throw new Error('Translation baseUrl is not configured / 未设置翻译接口地址 (baseUrl)')
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new Error(`Invalid baseUrl "${trimmed}" (must start with http:// or https://)`)
  }
  let path = url.pathname.replace(/\/+$/, '')
  if (path.endsWith('/messages')) {
    url.pathname = path
    return url.toString()
  }
  if (path.endsWith('/v1')) {
    path = `${path}/messages`
  } else {
    path = `${path}/v1/messages`
  }
  url.pathname = path
  return url.toString()
}

function matchPresetByUrl(baseUrl: string): string | undefined {
  const lower = baseUrl.toLowerCase().replace(/\/+$/, '')
  if (lower.includes('api.deepseek.com/anthropic')) return 'deepseek-anthropic'
  const h = hostOf(lower)
  return PRESET_NAMES.find(name => {
    if (name === 'deepseek-anthropic') return false
    return hostOf(PRESETS[name]!.baseUrl) === h
  })
}

function buildThinkingFields(
  format: ResolvedApiFormat,
  effort: ThinkingEffort,
  baseUrl: string,
  model: string,
): Record<string, unknown> {
  const isDS = isDeepSeekModelOrHost(baseUrl, model)
  if (format === 'anthropic') {
    if (effort === 'disabled') return { temperature: 0 }
    if (effort === 'default') return {}
    const budget = ANTHROPIC_THINKING_BUDGETS[effort]
    return {
      max_tokens: budget + 4096,
      thinking: { type: 'enabled', budget_tokens: budget },
    }
  }

  // OpenAI Chat Completions format
  if (effort === 'disabled') {
    return isDS ? { thinking: { type: 'disabled' }, temperature: 0 } : { temperature: 0 }
  }
  if (effort === 'default') {
    return {}
  }
  return isDS
    ? { thinking: { type: 'enabled' }, reasoning_effort: effort }
    : { reasoning_effort: effort }
}

export function buildMainProvider(
  options: PluginOptions,
  formatOverride: ApiFormat,
  effort: ThinkingEffort,
): ResolvedProvider {
  const baseUrl = (cleanText(options.baseUrl) || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const matched = matchPresetByUrl(baseUrl)
  const preset = matched ? PRESETS[matched] : undefined
  const modelMap = parseModelMap(options)
  const model = cleanText(options.model) || (matched ? modelMap[matched] : '') || preset?.model || ''
  const format = detectFormat(formatOverride, baseUrl, model, preset?.format)
  const extraBody = parseExtraBody(options)
  const thinkingBody = buildThinkingFields(format, effort, baseUrl, model)

  return {
    name: matched ?? 'custom',
    main: true,
    format,
    baseUrl,
    model,
    effort,
    body: { ...preset?.body, ...thinkingBody, ...extraBody },
    noKeyRequired: preset?.noKeyRequired,
    keyHint: preset?.keyEnv
      ? `plugin 选项 apiKey / 环境变量 CC_TRANSLATE_API_KEY 或 ${preset.keyEnv}`
      : 'plugin 选项 apiKey 或环境变量 CC_TRANSLATE_API_KEY',
  }
}

export function buildPresetProvider(
  options: PluginOptions,
  name: string,
  effort: ThinkingEffort,
): ResolvedProvider {
  const preset = PRESETS[name]!
  const modelMap = parseModelMap(options)
  const extraBody = parseExtraBody(options)
  const model = modelMap[name] || preset.model
  const thinkingBody = buildThinkingFields(preset.format, effort, preset.baseUrl, model)
  return {
    name,
    main: false,
    format: preset.format,
    baseUrl: preset.baseUrl,
    model,
    effort,
    body: { ...preset.body, ...thinkingBody, ...extraBody },
    noKeyRequired: preset.noKeyRequired,
    keyHint: preset.keyOption
      ? `plugin 选项 ${preset.keyOption}${preset.keyEnv ? ` 或环境变量 ${preset.keyEnv}` : ''}`
      : '无需 API Key',
  }
}

export function buildProviderChain(
  options: PluginOptions,
  formatOverride: ApiFormat,
  preferredProvider: string,
  effort: ThinkingEffort = 'disabled',
): ResolvedProvider[] {
  const chain: ResolvedProvider[] = [buildMainProvider(options, formatOverride, effort)]
  for (const name of parseList(options.fallback)) {
    if (PRESETS[name] && !chain.some(p => p.name === name)) {
      chain.push(buildPresetProvider(options, name, effort))
    }
  }
  if (preferredProvider) {
    const idx = chain.findIndex(p => p.name === preferredProvider)
    if (idx > 0) {
      chain.unshift(...chain.splice(idx, 1))
    } else if (idx < 0 && PRESETS[preferredProvider]) {
      chain.unshift(buildPresetProvider(options, preferredProvider, effort))
    }
  }
  return chain
}

export async function lookupPresetKey($: EngineInterface, options: PluginOptions, name: string): Promise<string> {
  switch (name) {
    case 'deepseek':
    case 'deepseek-anthropic':
      return cleanText(options.deepseekApiKey) || cleanText(await $.env.get('DEEPSEEK_API_KEY'))
    case 'anthropic':
      return (
        cleanText(options.anthropicApiKey) ||
        cleanText(await $.env.get('CC_TRANSLATE_ANTHROPIC_API_KEY')) ||
        cleanText(await $.env.get('ANTHROPIC_API_KEY'))
      )
    case 'zhipu':
      return cleanText(options.zhipuApiKey) || cleanText(await $.env.get('ZHIPU_API_KEY'))
    case 'qwen':
      return cleanText(options.qwenApiKey) || cleanText(await $.env.get('DASHSCOPE_API_KEY'))
    case 'openai':
      return cleanText(options.openaiApiKey) || cleanText(await $.env.get('OPENAI_API_KEY'))
    case 'openrouter':
      return cleanText(options.openrouterApiKey) || cleanText(await $.env.get('OPENROUTER_API_KEY'))
    case 'ollama':
      return 'ollama'
    default:
      return ''
  }
}

export async function resolveApiKey(
  $: EngineInterface,
  options: PluginOptions,
  provider: ResolvedProvider,
): Promise<string | undefined> {
  if (provider.main) {
    const own = cleanText(options.apiKey) || cleanText(await $.env.get('CC_TRANSLATE_API_KEY'))
    if (own) return own
  }
  const presetKey = await lookupPresetKey($, options, provider.name)
  if (presetKey) return presetKey
  if (provider.noKeyRequired) return 'local'
  return undefined
}

function formatHttpError(status: number, bodyText: string, format: ResolvedApiFormat): Error {
  let detail = ''
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string }; message?: string }
    detail = cleanText(parsed?.error?.message) || cleanText(parsed?.message)
  } catch {
    // non-JSON
  }
  const tag = format === 'anthropic' ? 'Anthropic 接口' : 'OpenAI 接口'
  if (detail) return new Error(`${tag} HTTP ${status}: ${detail}`)
  if (status === 401) return new Error(`${tag} HTTP 401: API Key 无效或未授权`)
  if (status === 403) return new Error(`${tag} HTTP 403: 无访问权限`)
  if (status === 404) return new Error(`${tag} HTTP 404: 接口路径或模型不存在，请检查 baseUrl 与 apiFormat`)
  if (status === 429) return new Error(`${tag} HTTP 429: 触发限流或余额不足`)
  return new Error(`${tag} HTTP ${status}`)
}

function extractOpenAIContent(text: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('OpenAI 接口返回了非 JSON 内容')
  }
  const choice = (
    data as { choices?: { finish_reason?: string; message?: { content?: unknown; refusal?: string } }[] }
  )?.choices?.[0]
  const message = choice?.message
  if (!message) throw new Error('OpenAI 接口响应缺少 choices[0].message')
  if (typeof message.refusal === 'string' && message.refusal.trim()) {
    throw new Error(`翻译模型拒绝响应: ${message.refusal.trim()}`)
  }
  const content = message.content
  let out = ''
  if (typeof content === 'string') {
    out = content
  } else if (Array.isArray(content)) {
    out = content
      .filter((part): part is { type: string; text: string } => typeof part?.text === 'string')
      .map(part => part.text)
      .join('')
  }
  const cleaned = stripThinkingTags(out)
  if (!cleaned) {
    if (choice?.finish_reason === 'length') {
      throw new Error('译文输出达到长度上限（finish_reason=length），建议降低思考等级如 /translate effort disabled')
    }
    throw new Error('OpenAI 接口返回了空译文')
  }
  return cleaned
}

function extractAnthropicContent(text: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Anthropic 接口返回了非 JSON 内容')
  }
  const blocks = (data as { content?: { type?: string; text?: string }[] })?.content
  if (!Array.isArray(blocks) || blocks.length === 0) {
    throw new Error('Anthropic 接口响应缺少 content 数组')
  }
  const joined = blocks
    .filter(block => block?.type === 'text' && typeof block.text === 'string')
    .map(block => block.text!)
    .join('')
  const cleaned = stripThinkingTags(joined)
  if (!cleaned) throw new Error('Anthropic 接口返回了空译文')
  return cleaned
}

async function sendAnthropicOnce(
  $: EngineInterface,
  endpoint: string,
  apiKey: string,
  noKeyRequired: boolean | undefined,
  useBearer: boolean,
  payload: string,
) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'anthropic-version': ANTHROPIC_VERSION,
  }
  if (apiKey && !noKeyRequired) {
    if (useBearer) headers.authorization = `Bearer ${apiKey}`
    else headers['x-api-key'] = apiKey
  }
  return $.http.fetch(endpoint, { method: 'POST', headers, body: payload })
}

async function callProviderOnce(
  $: EngineInterface,
  provider: ResolvedProvider,
  apiKey: string,
  systemPrompt: string,
  userInput: string,
  images?: readonly ImageAttachment[],
): Promise<{ ok: boolean; status: number; text: string; content?: string }> {
  const hasImages = Boolean(images && images.length > 0)

  if (provider.format === 'anthropic') {
    const endpoint = resolveAnthropicEndpoint(provider.baseUrl)
    const userContent = hasImages
      ? [
          ...images!.map(img => ({
            type: 'image',
            source: { type: 'base64', media_type: img.mediaType, data: img.data },
          })),
          { type: 'text', text: userInput },
        ]
      : userInput

    const payload = JSON.stringify({
      model: provider.model,
      max_tokens: 8192,
      system: systemPrompt,
      messages: [{ role: 'user', content: userContent }],
      ...provider.body,
    })

    let res = await sendAnthropicOnce($, endpoint, apiKey, provider.noKeyRequired, false, payload)
    if ((res.status === 401 || res.status === 403) && hostOf(endpoint) !== 'api.anthropic.com' && apiKey) {
      const retry = await sendAnthropicOnce($, endpoint, apiKey, provider.noKeyRequired, true, payload)
      if (retry.ok || retry.status !== 401) res = retry
    }
    if (!res.ok) return { ok: false, status: res.status, text: res.text }
    return { ok: true, status: res.status, text: res.text, content: extractAnthropicContent(res.text) }
  }

  // OpenAI Chat Completions format
  const endpoint = resolveOpenAIEndpoint(provider.baseUrl)
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (apiKey && !provider.noKeyRequired) {
    headers.authorization = `Bearer ${apiKey}`
  }

  const userContent = hasImages
    ? [
        ...images!.map(img => ({
          type: 'image_url',
          image_url: { url: `data:${img.mediaType};base64,${img.data}` },
        })),
        { type: 'text', text: userInput },
      ]
    : userInput

  const res = await $.http.fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: provider.model,
      stream: false,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      ...provider.body,
    }),
  })
  if (!res.ok) return { ok: false, status: res.status, text: res.text }
  return { ok: true, status: res.status, text: res.text, content: extractOpenAIContent(res.text) }
}

export async function callProvider(
  $: EngineInterface,
  provider: ResolvedProvider,
  apiKey: string,
  systemPrompt: string,
  userInput: string,
  images?: readonly ImageAttachment[],
): Promise<string> {
  const first = await callProviderOnce($, provider, apiKey, systemPrompt, userInput, images)
  if (first.ok && first.content) return first.content

  // If the provider rejected multimodal image input (400/415/422), gracefully retry as text-only
  if (images && images.length > 0 && (first.status === 400 || first.status === 415 || first.status === 422)) {
    const fallback = await callProviderOnce($, provider, apiKey, systemPrompt, userInput, undefined)
    if (fallback.ok && fallback.content) return fallback.content
    throw formatHttpError(fallback.status, fallback.text, provider.format)
  }

  throw formatHttpError(first.status, first.text, provider.format)
}

export async function completeWithFallback(
  $: EngineInterface,
  options: PluginOptions,
  formatOverride: ApiFormat,
  preferredProvider: string,
  effort: ThinkingEffort,
  systemPrompt: string,
  userInput: string,
  images?: readonly ImageAttachment[],
): Promise<string> {
  const chain = buildProviderChain(options, formatOverride, preferredProvider, effort)
  const errors: string[] = []

  for (const one of chain) {
    const key = await resolveApiKey($, options, one)
    const problem =
      !key && !one.noKeyRequired
        ? `缺少 API Key（请配置 ${one.keyHint}）`
        : !one.model
          ? `未设置模型 ID（请设置 model 或 models 中的 ${one.name}=<model>）`
          : ''
    if (problem) {
      errors.push(chain.length > 1 ? `${one.name}: ${problem}` : problem)
      continue
    }
    try {
      return await callProvider($, one, key ?? '', systemPrompt, userInput, images)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      errors.push(chain.length > 1 ? `${one.name}: ${msg}` : msg)
    }
  }
  throw new Error(errors.join('; '))
}

export function parseModelIds(text: string): string[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  const rows = Array.isArray(data) ? data : (data as { data?: unknown } | null)?.data
  if (!Array.isArray(rows)) return []
  const ids = rows.map(row => cleanText(typeof row === 'string' ? row : (row as { id?: unknown } | null)?.id))
  return [...new Set(ids.filter(Boolean))].sort()
}

/** Lists the model IDs served at the main Base URL, for the settings pane's model picker. */
export async function fetchModelIds(
  $: EngineInterface,
  options: PluginOptions,
  formatOverride: ApiFormat,
): Promise<{ baseUrl: string; ids: string[] }> {
  const provider = buildMainProvider(options, formatOverride, 'disabled')
  const { baseUrl, format } = provider
  const key = (await resolveApiKey($, options, provider)) ?? ''
  const bearer: Record<string, string> = key && !provider.noKeyRequired ? { authorization: `Bearer ${key}` } : {}

  const attempts: { url: string; headers: Record<string, string> }[] = []
  if (format === 'anthropic') {
    const url = `${resolveAnthropicEndpoint(baseUrl).replace(/\/messages$/, '/models')}?limit=1000`
    const version = { 'anthropic-version': ANTHROPIC_VERSION }
    attempts.push({ url, headers: { ...version, ...(key && !provider.noKeyRequired ? { 'x-api-key': key } : {}) } })
    if (hostOf(baseUrl) !== 'api.anthropic.com') {
      attempts.push({ url, headers: { ...version, ...bearer } })
      // Gateways such as DeepSeek serve /anthropic for messages only and list models at the root
      const root = baseUrl.replace(/\/anthropic(\/.*)?$/i, '')
      if (root !== baseUrl) {
        attempts.push({ url: resolveOpenAIEndpoint(root).replace(/\/chat\/completions$/, '/models'), headers: bearer })
      }
    }
  } else {
    attempts.push({ url: resolveOpenAIEndpoint(baseUrl).replace(/\/chat\/completions$/, '/models'), headers: bearer })
  }

  let failure: Error | undefined
  for (const { url, headers } of attempts) {
    const res = await $.http.fetch(url, { method: 'GET', headers })
    const ids = res.ok ? parseModelIds(res.text) : []
    if (ids.length > 0) return { baseUrl, ids }
    failure = res.ok ? new Error('no models returned / 接口未返回模型列表') : formatHttpError(res.status, res.text, format)
  }
  throw failure ?? new Error('no models returned / 接口未返回模型列表')
}
