export type DisplayMode = 'only' | 'bilingual'
export type BilingualOrder = 'translation-first' | 'original-first'
export type ApiFormat = 'auto' | 'openai' | 'anthropic'
export type ResolvedApiFormat = 'openai' | 'anthropic'
export type ThinkingEffort = 'disabled' | 'default' | 'low' | 'medium' | 'high' | 'max'
export type ToggleOverride = '' | 'on' | 'off'

export type TranslationRecord = {
  blocks?: (string | undefined)[]
  whole?: string
  ms?: number
  partial?: boolean
  doneBlocks?: number
  totalBlocks?: number
}

declare module 'claude-code' {
  interface PluginState {
    'cc-translate': {
      enabled: ToggleOverride
      mode: '' | DisplayMode
      order: '' | BilingualOrder
      language: string
      apiFormat: '' | ApiFormat
      thinkingEffort: '' | ThinkingEffort
      translateThinking: ToggleOverride
      visionContext: ToggleOverride
      provider: string
      showBar: ToggleOverride
      translated: StateFamily<TranslationRecord>
      original: StateFamily<string>
      english: StateFamily<string>
      showOriginal: StateFamily<boolean>
      hideThinking: StateFamily<boolean>
    }
  }
}
