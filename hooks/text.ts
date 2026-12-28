import type { BilingualOrder, DisplayMode, TranslationRecord } from '../types'
import { LATIN_LANG_STOPWORDS, resolveLanguageSpec } from './languages'

// cyrb53: fast deterministic 53-bit hash encoded in base36
export function hash(value: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

const LATIN_WORDS = /\p{Script=Latin}{2,}/gu
const NON_LATIN_LETTERS = /(?!\p{Script=Latin})\p{L}/gu
const NON_ASCII_LATIN = /[\u00C0-\u024F\u1E00-\u1EFF]/gu
const CJK_OR_NON_LATIN_STRONG = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Thai}\p{Script=Devanagari}]/gu

const COMMON_ENGLISH_WORDS = new Set(
  (
    'the a an and or of to in on for with is are was were be been it its this that these those you your we our ' +
    'i my me as at by from not no can will would should do does did has have had if so but then than there here ' +
    'which what when where how all any some into about out up now just also only more most each both file files ' +
    'code fix add check run test build error update change create delete read write please help explain why'
  ).split(' '),
)

// Remove fenced code blocks, inline code, URLs, and Windows/Unix file paths before detecting language
export function stripCode(value: string): string {
  return value
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/~~~[\s\S]*?(?:~~~|$)/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[A-Za-z]:\\[^\s"'`]+/g, ' ')
}

/**
 * Determine whether the natural-language prose (excluding code/paths/URLs) is mostly English.
 * Supports non-Latin scripts (Chinese, Japanese, Korean, Russian, Arabic, Thai, Hindi) AND
 * Latin-script languages (Spanish, French, German, Portuguese, Italian, Vietnamese, Indonesian, Turkish).
 *
 * Returns:
 * - `true`: mostly English prose
 * - `false`: mostly non-English prose
 * - `undefined`: no natural-language prose (pure code, symbols, numbers, paths, or empty)
 */
export function isMostlyEnglish(value: string, targetLanguage = 'Simplified Chinese'): boolean | undefined {
  const prose = stripCode(value)
  const words = prose.match(LATIN_WORDS) ?? []
  const nonLatin = prose.match(NON_LATIN_LETTERS)?.length ?? 0
  const strongNonLatin = prose.match(CJK_OR_NON_LATIN_STRONG)?.length ?? 0

  if (words.length === 0 && nonLatin === 0) return undefined

  // Substantial non-Latin script (e.g. CJK/Hangul/Kana/Cyrillic/Arabic/Thai/Hindi mixed with English identifiers)
  if (strongNonLatin >= 2 && strongNonLatin * 2 >= words.length) return false
  if (nonLatin >= words.length) return false

  const spec = resolveLanguageSpec(targetLanguage)
  const accentedLatin = prose.match(NON_ASCII_LATIN)?.length ?? 0

  // For non-Latin target languages (Chinese, Japanese, Korean, Russian, Arabic, Thai, Hindi):
  // pure ASCII Latin prose without non-Latin letters is English.
  if (spec.script !== 'latin') {
    if (nonLatin === 0 && accentedLatin === 0) return true
    if (words.length < 5) return strongNonLatin === 0
    const common = words.filter(w => COMMON_ENGLISH_WORDS.has(w.toLowerCase())).length
    return common / words.length >= 0.12
  }

  // For Latin-script target languages (Spanish, French, German, Portuguese, Italian, Vietnamese, Indonesian, Turkish):
  if (accentedLatin >= 1) return false

  const targetStopwords = LATIN_LANG_STOPWORDS[spec.code]
  const lowerWords = words.map(w => w.toLowerCase())
  const enHits = lowerWords.filter(w => COMMON_ENGLISH_WORDS.has(w)).length
  const targetHits = targetStopwords ? lowerWords.filter(w => targetStopwords.has(w)).length : 0

  if (targetHits > 0 && targetHits >= enHits) return false
  if (words.length < 5) return enHits > 0 || targetHits === 0
  return enHits / words.length >= 0.15
}

export type MarkdownBlock = { text: string; isCode: boolean }

/**
 * Split Markdown into blocks separated by blank lines while keeping fenced code blocks intact.
 */
export function splitBlocks(value: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = []
  let lines: string[] = []
  let fenceChar: string | null = null
  let fenceLen = 0

  const flush = (isCode: boolean) => {
    if (lines.length > 0) {
      blocks.push({ text: lines.join('\n'), isCode })
      lines = []
    }
  }

  for (const line of value.split('\n')) {
    const match = /^\s*(`{3,}|~{3,})/.exec(line)
    if (match) {
      const marker = match[1]!
      if (!fenceChar) {
        flush(false)
        fenceChar = marker[0]!
        fenceLen = marker.length
        lines.push(line)
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
        lines.push(line)
        flush(true)
        fenceChar = null
        fenceLen = 0
      } else {
        lines.push(line)
      }
    } else if (fenceChar) {
      lines.push(line)
    } else if (line.trim() === '') {
      flush(false)
    } else {
      lines.push(line)
    }
  }
  flush(fenceChar !== null)
  return blocks
}

export function needsTranslation(block: MarkdownBlock): boolean {
  return !block.isCode && /\p{L}/u.test(stripCode(block.text))
}

export type BlockChunk = {
  indices: number[]
  blocks: string[]
}

/**
 * Group translatable Markdown blocks into bounded chunks for parallel low-latency translation
 * of long replies (prevents huge single-request stalls and output truncation).
 */
export function chunkProseBlocks(
  blocks: readonly string[],
  maxBlocksPerChunk = 6,
  maxCharsPerChunk = 1600,
): BlockChunk[] {
  const chunks: BlockChunk[] = []
  let curIndices: number[] = []
  let curBlocks: string[] = []
  let curChars = 0

  const pushChunk = () => {
    if (curBlocks.length > 0) {
      chunks.push({ indices: curIndices, blocks: curBlocks })
      curIndices = []
      curBlocks = []
      curChars = 0
    }
  }

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]!
    const len = b.length
    if (curBlocks.length > 0 && (curBlocks.length >= maxBlocksPerChunk || curChars + len > maxCharsPerChunk)) {
      pushChunk()
    }
    curIndices.push(i)
    curBlocks.push(b)
    curChars += len
  }
  pushChunk()
  return chunks
}

/**
 * Strip leaked reasoning/thinking tags from models that emit them despite thinking settings.
 */
export function stripThinkingTags(raw: string): string {
  const cleaned = raw.replace(/<(?:think|thinking|analysis)>[\s\S]*?<\/(?:think|thinking|analysis)>/gi, '').trim()
  return cleaned || raw.trim()
}

/**
 * Format multiple Markdown blocks into XML-tagged slots that work reliably across both OpenAI and Anthropic APIs.
 */
export function formatBlocksInput(blocks: readonly string[]): string {
  return blocks.map((b, i) => `<b id="${i}">\n${b}\n</b>`).join('\n\n')
}

/**
 * Parse XML-tagged `<b id="i">...</b>` output (with JSON `{"blocks": [...]}` fallback).
 */
export function parseBlocksOutput(raw: string, expectedCount: number): string[] | undefined {
  const cleaned = stripThinkingTags(raw)
  const matches = [...cleaned.matchAll(/<b\s+id=["']?(\d+)["']?\s*>([\s\S]*?)<\/b>/gi)]
  if (matches.length === expectedCount) {
    const out = new Array<string>(expectedCount)
    let valid = true
    for (const m of matches) {
      const idx = Number(m[1])
      if (!Number.isInteger(idx) || idx < 0 || idx >= expectedCount || out[idx] !== undefined) {
        valid = false
        break
      }
      out[idx] = (m[2] ?? '').replace(/^\r?\n|\r?\n$/g, '')
    }
    if (valid && out.every(item => typeof item === 'string')) return out
  }

  // Fallback: JSON {"blocks": [...]} or plain JSON array
  try {
    const stripped = cleaned.replace(/^```(?:json)?\s*|\s*```$/gi, '').trim()
    const parsed = JSON.parse(stripped) as unknown
    const arr = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { blocks?: unknown }).blocks)
        ? (parsed as { blocks: unknown[] }).blocks
        : undefined
    if (arr && arr.length === expectedCount && arr.every(item => typeof item === 'string')) {
      return arr as string[]
    }
  } catch {
    // ignore
  }
  return undefined
}

/**
 * Protect fenced code blocks during prompt or whole-text translation so code & pasted logs
 * are never sent to the translator or accidentally modified.
 */
export function protectFencedCode(source: string): { text: string; blocks: string[] } {
  const saved: string[] = []
  const parts = splitBlocks(source).map(block => {
    if (!block.isCode) return block.text
    const idx = saved.length
    saved.push(block.text)
    return `CC_CODE_BLOCK_${idx}_END`
  })
  return { text: parts.join('\n\n'), blocks: saved }
}

export function restoreFencedCode(translated: string, blocks: readonly string[]): string {
  if (blocks.length === 0) return translated
  let out = translated
  const missing: string[] = []
  for (let i = 0; i < blocks.length; i++) {
    const token = `CC_CODE_BLOCK_${i}_END`
    if (out.includes(token)) {
      out = out.replace(token, () => blocks[i]!)
    } else {
      missing.push(blocks[i]!)
    }
  }
  if (missing.length > 0) {
    out = `${out.trimEnd()}\n\n${missing.join('\n\n')}`
  }
  return out
}

export function isUntranslatedEcho(source: string, output: string, targetLanguage?: string): boolean {
  return output.trim() === source.trim() && isMostlyEnglish(source, targetLanguage) !== undefined
}

/**
 * Compact snippet helper for sliding conversation memory (bounded length, strips code blocks).
 */
export function compactContextSnippet(text: string, maxChars = 140): string {
  const plain = stripCode(text).replace(/\s+/g, ' ').trim()
  if (plain.length <= maxChars) return plain
  return `${plain.slice(0, maxChars - 1)}…`
}

function quote(value: string): string {
  return value
    .split('\n')
    .map(line => (line ? `> ${line}` : '>'))
    .join('\n')
}

export function combinePair(
  original: string,
  translation: string,
  mode: DisplayMode,
  order: BilingualOrder,
  originalIsEnglish: boolean,
  join: (first: string, second: string) => string,
  forceOriginal = false,
): string {
  if (forceOriginal) return original
  if (mode === 'only') return originalIsEnglish ? translation : original
  return order === 'original-first' ? join(original, translation) : join(translation, original)
}

export function layoutReply(
  source: string,
  record: TranslationRecord,
  mode: DisplayMode,
  order: BilingualOrder,
  sourceIsEnglish: boolean,
  forceOriginal = false,
): string {
  if (forceOriginal) return source
  if (record.whole !== undefined) {
    return combinePair(source, record.whole, mode, order, sourceIsEnglish, (a, b) => `${a}\n\n---\n\n${b}`)
  }
  const translated = record.blocks ?? []
  let idx = 0
  return splitBlocks(source)
    .map(block => {
      if (!needsTranslation(block)) return block.text
      const other = translated[idx++]
      if (other === undefined) return block.text
      return combinePair(block.text, other, mode, order, sourceIsEnglish, (a, b) => `${a}\n\n${quote(b)}`)
    })
    .join('\n\n')
}
