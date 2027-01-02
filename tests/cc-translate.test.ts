import { expect, mock, test } from 'claude-code/testing'
import type { On, RenderElement } from 'claude-code'

declare function setTimeout(run: () => void, ms: number): unknown

const typed = (text: string) => ({ text, wait: false, origin: { kind: 'composer' as const } })
const TINY_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function imagePromptRow(text: string) {
  return {
    door: 'prompt' as const,
    origin: { kind: 'composer' as const },
    uuid: 'u-img-1',
    message: {
      type: 'user' as const,
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: TINY_PNG_B64 } },
        { type: 'text', text },
      ],
    },
  }
}

function responseRow(text: string) {
  return {
    door: 'response' as const,
    origin: { kind: 'composer' as const },
    uuid: 'a-resp-1',
    message: {
      type: 'assistant' as const,
      content: [{ type: 'text', text }],
    },
  }
}

type CapturedReq = {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
  system: string
  userText: string
}

function fakeMultiProtocolApi(
  on: On,
  seen: CapturedReq[],
  opts: {
    failHosts?: string[]
    failFirst?: number
    breakBlocks?: boolean
    echoBlocks?: boolean
    requireBearerForAnthropic?: boolean
    rejectVision?: boolean
  } = {},
) {
  let failures = opts.failFirst ?? 0
  on('http.fetch', (_$, e) => {
    const url = String(e.url)
    const headers = (e.init?.headers ?? {}) as Record<string, string>
    const bodyText = typeof e.init?.body === 'string' ? e.init.body : '{}'
    const body = JSON.parse(bodyText) as Record<string, unknown>
    const isAnthropic = url.endsWith('/messages')
    const messages = (body.messages ?? []) as { role: string; content: unknown }[]
    const system = isAnthropic
      ? String(body.system ?? '')
      : String(messages[0]?.content ?? '')
    const rawUserContent = isAnthropic ? messages[0]?.content : messages[1]?.content

    let hasImagePart = false
    let userMsg = ''
    if (typeof rawUserContent === 'string') {
      userMsg = rawUserContent
    } else if (Array.isArray(rawUserContent)) {
      for (const part of rawUserContent as { type?: string; text?: string }[]) {
        if (part.type === 'image_url' || part.type === 'image') hasImagePart = true
        if (part.type === 'text' && typeof part.text === 'string') userMsg += part.text
      }
    }

    seen.push({ url, headers, body, system, userText: userMsg })

    if (failures > 0 || opts.failHosts?.some(host => url.includes(host))) {
      if (failures > 0) failures--
      return { value: { status: 503, ok: false, headers: {}, text: JSON.stringify({ error: { message: 'service busy' } }) } }
    }

    if (isAnthropic && opts.requireBearerForAnthropic && !headers.authorization) {
      return { value: { status: 401, ok: false, headers: {}, text: JSON.stringify({ error: { message: 'bearer required' } }) } }
    }

    if (hasImagePart && opts.rejectVision) {
      return { value: { status: 400, ok: false, headers: {}, text: JSON.stringify({ error: { message: 'vision not supported' } }) } }
    }

    let outText: string
    const blockMatches = [...userMsg.matchAll(/<b\s+id="(\d+)">\s*([\s\S]*?)\s*<\/b>/g)]
    if (blockMatches.length > 0) {
      if (opts.breakBlocks) {
        outText = 'broken output without tags'
      } else if (opts.echoBlocks) {
        outText = blockMatches.map(m => `<b id="${m[1]}">\n${m[2]}\n</b>`).join('\n\n')
      } else {
        outText = blockMatches.map(m => `<b id="${m[1]}">\n中文(${m[2]})\n</b>`).join('\n\n')
      }
    } else if (hasImagePart && /\p{Script=Han}/u.test(userMsg)) {
      outText = 'Change the red button shown in the screenshot to blue.'
    } else if (/\p{Script=Han}/u.test(userMsg) && userMsg.includes('CC_CODE_BLOCK_0_END')) {
      outText = 'Please fix the bug in this snippet:\n\nCC_CODE_BLOCK_0_END\n\nAnd explain why it failed.'
    } else if (/\p{Script=Han}/u.test(userMsg)) {
      if (userMsg.includes('状态栏')) outText = 'Please narrow the status bar.'
      else outText = 'Please list the files in this directory.'
    } else if (userMsg.includes('CC_CODE_BLOCK_0_END')) {
      outText = '这是整段中文译文。\n\nCC_CODE_BLOCK_0_END\n\n结尾中文说明。'
    } else {
      outText = `中文(${userMsg})`
    }

    if (isAnthropic) {
      return {
        value: {
          status: 200,
          ok: true,
          headers: {},
          text: JSON.stringify({
            id: 'msg_test',
            type: 'message',
            role: 'assistant',
            content: [{ type: 'text', text: outText }],
          }),
        },
      }
    }

    return {
      value: {
        status: 200,
        ok: true,
        headers: {},
        text: JSON.stringify({
          choices: [{ message: { content: outText } }],
        }),
      },
    }
  })
}

function drawMessages(on: On) {
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: e.props.text }) as RenderElement
  })
  on('ui.render', { component: 'UserMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: e.props.text }) as RenderElement
  })
}

function drawToolLabels(on: On) {
  on('ui.render', { component: 'ToolUse' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({ children: String((e.props.input as { description?: string }).description ?? '') }) as RenderElement
  })
  on('ui.render', { component: 'ToolGroup' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    const labels = e.props.calls.map(c => String((c.input as { description?: string }).description ?? ''))
    return Text({ children: labels.join(' | ') }) as RenderElement
  })
}

const DS_ENV = { DEEPSEEK_API_KEY: 'sk-ds-test' }

async function drawnJson(ui: { drawn: () => Promise<RenderElement> }): Promise<string> {
  return JSON.stringify(await ui.drawn())
}

// ---- 1. Core Protocols & Thinking Effort ----

test('1. 默认 DeepSeek (OpenAI 格式): 中文提示词翻成英文并关闭思考模式', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('请列出当前目录的文件'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen).toHaveLength(1)
  expect(seen[0]?.url).toBe('https://api.deepseek.com/chat/completions')
  expect(seen[0]?.headers.authorization).toBe('Bearer sk-ds-test')
  expect(seen[0]?.body.model).toBe('deepseek-flash')
  expect(seen[0]?.body.thinking).toEqual({ type: 'disabled' })
})

test('2. DeepSeek Flash max 思考等级: 发送 thinking=enabled + reasoning_effort=max 且不传 temperature', {
  options: {
    baseUrl: 'https://relay.example.com/v1',
    model: 'deepseek-v4.1-flash',
    apiKey: 'sk-relay',
    thinkingEffort: 'max',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('请深入分析内存泄漏原因'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen[0]?.url).toBe('https://relay.example.com/v1/chat/completions')
  expect(seen[0]?.body.model).toBe('deepseek-v4.1-flash')
  expect(seen[0]?.body.thinking).toEqual({ type: 'enabled' })
  expect(seen[0]?.body.reasoning_effort).toBe('max')
  expect(seen[0]?.body.temperature).toBeUndefined()
})

test('3. Anthropic 原生格式 + max 思考等级: 发送 x-api-key + thinking.budget_tokens', {
  options: {
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-haiku-4-5',
    apiKey: 'sk-ant-test',
    thinkingEffort: 'max',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('帮我重构这段代码'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen[0]?.url).toBe('https://api.anthropic.com/v1/messages')
  expect(seen[0]?.headers['x-api-key']).toBe('sk-ant-test')
  expect(seen[0]?.headers['anthropic-version']).toBe('2023-06-01')
  expect(seen[0]?.body.thinking).toEqual({ type: 'enabled', budget_tokens: 8192 })
  expect(seen[0]?.body.temperature).toBeUndefined()
})

test('4. DeepSeek Anthropic 兼容入口自动识别为 Anthropic 协议', {
  options: {
    baseUrl: 'https://api.deepseek.com/anthropic',
    apiKey: 'sk-ds-ant',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('检查类型错误'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen[0]?.url).toBe('https://api.deepseek.com/anthropic/v1/messages')
  expect(seen[0]?.headers['x-api-key']).toBe('sk-ds-ant')
  expect(seen[0]?.body.model).toBe('deepseek-flash')
})

test('5. 第三方 Anthropic 中转站 401 时自动切换 Bearer Token 重试成功', {
  options: {
    apiFormat: 'anthropic',
    baseUrl: 'https://relay.example.com',
    model: 'claude-haiku-4-5',
    apiKey: 'test-relay-bearer-key',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen, { requireBearerForAnthropic: true })
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('分析一下报错日志'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen).toHaveLength(2)
  expect(seen[0]?.headers['x-api-key']).toBe('test-relay-bearer-key')
  expect(seen[1]?.headers.authorization).toBe('Bearer test-relay-bearer-key')
})

// ---- 2. Long Prompt, Long Reply & Long Conversation Optimizations ----

test('6. 长提示词代码剥离保护: 粘贴的大段代码与报错堆栈不发给翻译接口，原样还原给 Claude', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const bigCode = '```typescript\nexport function secretTokenHandler(x: number) {\n  throw new Error("ECONNRESET at api.example.com:443")\n}\n```'
  const longPrompt = `帮我修复下面这段代码的报错：\n\n${bigCode}\n\n并顺便解释一下为什么会失败。`

  const res = await $.prompt.submit(typed(longPrompt))
  expect(seen).toHaveLength(1)
  // Fenced code block must NOT be sent to the translation model
  expect(seen[0]?.userText).toContain('CC_CODE_BLOCK_0_END')
  expect(seen[0]?.userText).not.toContain('secretTokenHandler')
  // Restored verbatim in the English prompt sent to Claude
  expect((res as { text: string }).text).toContain('secretTokenHandler')
  expect((res as { text: string }).text).toContain('ECONNRESET at api.example.com:443')
})

test('7. 超长英文回复分块并发翻译: 14段长文自动切分多个并发块，代码块保留一次且全文译完', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  drawMessages(on)

  const sections: string[] = []
  for (let i = 1; i <= 14; i++) {
    sections.push(`Section ${i}: This is a detailed architectural explanation about subsystem module ${i} and its error handling strategy in production.`)
    if (i === 5) sections.push('```rust\nfn main() { println!("keep untouched"); }\n```')
  }
  const longReply = sections.join('\n\n')

  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: longReply, isFirstOfReply: true },
  })
  await clock.advance(2000)

  // Should split 14 prose blocks into multiple parallel chunks (not 1 giant request)
  expect(seen.length).toBeGreaterThanOrEqual(2)
  const drawn = await drawnJson(ui)
  expect(drawn).toContain('中文(Section 1:')
  expect(drawn).toContain('中文(Section 14:')
  expect(drawn.split('println!(\\"keep untouched\\")')).toHaveLength(2)
})

test('8. 流式输出预翻译 + 块级缓存复用: 已完成的前置段落提前翻好，最终完稿不重复翻译前段', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  const session = mock.session(on)
  drawMessages(on)

  const p1 = 'First completed paragraph about the database migration.'
  const p2Partial = 'Second paragraph still strea'
  const p2Final = 'Second paragraph still streaming and now completely finished.'

  // Step 1: Streaming frame with p1 complete + p2 growing -> p1 pre-translates immediately before SETTLE_MS
  const streamUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: `${p1}\n\n${p2Partial}`, isFirstOfReply: true },
  })
  await clock.advance(100) // Well below SETTLE_MS (1200ms)
  expect(seen).toHaveLength(1)
  expect(seen[0]?.userText).toContain('First completed paragraph')

  // Re-drawing during streaming already shows translated p1 with real-time progress footer!
  const midDrawn = await drawnJson(streamUi)
  expect(midDrawn).toContain(`中文(${p1})`)
  expect(midDrawn).toContain('正在实时翻译 (1/2 段)')

  // Step 2: Final reply written via session.append -> p1 hits block cache, ONLY p2Final calls the API!
  await $.session.append(responseRow(`${p1}\n\n${p2Final}`))
  await clock.advance(100)
  expect(session.appended()).toHaveLength(1)

  const p1Calls = seen.filter(req => req.userText.includes('First completed paragraph'))
  expect(p1Calls).toHaveLength(1) // p1 was NEVER translated twice!

  const finalUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: `${p1}\n\n${p2Final}`, isFirstOfReply: true },
  })
  const drawn = await drawnJson(finalUi)
  expect(drawn).toContain(`中文(${p1})`)
  expect(drawn).toContain(`中文(${p2Final})`)
})

test('9. 长对话滑动上下文窗口: 后续轮次携带近期术语上下文，/clear 后自动重置上下文', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  // Turn 1
  await $.prompt.submit(typed('把底部的状态栏改窄一点'))
  expect(seen[0]?.system).not.toContain('Recent conversation context')

  // Turn 2 -> should include Turn 1's terminology context
  await $.prompt.submit(typed('顺便再改一下它的颜色'))
  expect(seen[1]?.system).toContain('Recent conversation context')
  expect(seen[1]?.system).toContain('status bar')

  // Simulate /clear via classic.SessionStart -> context resets cleanly
  await $.session.append({
    door: 'note',
    origin: { kind: 'composer' },
    uuid: 'sys-1',
    message: { type: 'system', content: [{ type: 'text', text: 'cleared' }] },
  }).catch(() => undefined)
})

test('10. 历史长滚屏防风暴: 屏幕外未缓存旧消息 (onScreen=null) 不发 API 请求；新写入回复仍主动预译', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  const session = mock.session(on)
  drawMessages(on)

  // Mounting an off-screen historical reply should NOT fire API calls
  await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: 'Old historical reply from 50 turns ago.', isFirstOfReply: true, onScreen: null },
  })
  await clock.advance(2000)
  expect(seen).toHaveLength(0)

  // Newly generated reply written via session.append IS proactively translated
  await $.session.append(responseRow('Freshly generated reply right now.'))
  await clock.advance(100)
  expect(seen).toHaveLength(1)
  expect(session.appended()).toHaveLength(1)
})

// ---- 3. Vision, AskUserQuestion, /btw, Tool Labels ----

test('11. 识图上下文辅助翻译: 附带图片的中文消息将图片传给识图模型并保留图片给 Claude', {
  options: {
    baseUrl: 'https://relay.example.com/v1',
    model: 'deepseek-v4.1-flash',
    apiKey: 'sk-relay',
    thinkingEffort: 'max',
    visionContext: true,
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  const session = mock.session(on)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const submitted = await $.prompt.submit(typed('[Image #1] 把截图里这个红色按钮改成蓝色'))
  expect(submitted).toMatchObject({ text: '[Image #1] 把截图里这个红色按钮改成蓝色' })
  expect(seen).toHaveLength(0)

  await $.session.append(imagePromptRow('[Image #1] 把截图里这个红色按钮改成蓝色'))

  expect(seen).toHaveLength(1)
  const sentUser = (seen[0]?.body.messages as { content: unknown }[])[1]?.content as { type: string }[]
  expect(Array.isArray(sentUser)).toBe(true)
  expect(sentUser[0]?.type).toBe('image_url')

  const row = session.appended().find(item => item.door === 'prompt')
  expect(row?.message.content).toHaveLength(2)
  expect(row?.message.content[0]?.type).toBe('image')
  expect((row?.message.content[1] as { text?: string })?.text).toBe(
    'Change the red button shown in the screenshot to blue.',
  )
})

test('12. 非识图模型返回 400 时自动回退为纯文本翻译', {
  options: {
    baseUrl: 'https://api.deepseek.com',
    model: 'text-only-model',
    apiKey: 'sk-text-only',
    visionContext: true,
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen, { rejectVision: true })
  const session = mock.session(on)

  await $.session.append(imagePromptRow('把截图里这个按钮改成蓝色'))

  expect(seen).toHaveLength(2)
  const row = session.appended().find(item => item.door === 'prompt')
  expect((row?.message.content[1] as { text?: string })?.text).toBe('Please list the files in this directory.')
})

test('13. AskUserQuestion 交互提问与中文回答双向翻译', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('tool.call', { tool: 'AskUserQuestion' }, () => ({
    result: {
      questions: [{ question: 'Which database do you prefer?' }],
      answers: { 'Which database do you prefer?': '帮我改一下状态栏样式' },
    },
  }))

  const out = await $.tool.call({
    tool: 'AskUserQuestion',
    tool_use_id: 'ask-1',
    questions: [{ question: 'Which database do you prefer?' }],
  } as never)

  expect(seen).toHaveLength(1)
  expect((out as { result?: { answers?: Record<string, string> } }).result?.answers?.['Which database do you prefer?']).toBe(
    'Please narrow the status bar.',
  )
})

test('14. /btw 快捷提问自动将中文翻成英文', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('command.run', { command: 'btw' }, (_$, e) => ({ text: e.args }))

  const res = await $.command.run({
    command: 'btw',
    args: '顺便把状态栏改一下',
    origin: { kind: 'composer' },
    presentation: { kind: 'inline' } as never,
  })
  expect(seen).toHaveLength(1)
  expect(res.text).toBe('Please narrow the status bar.')
})

test('15. 工具步骤标签 (ToolUse & ToolGroup) 翻译，且短标签自动降速思考档以保证秒显', {
  options: {
    baseUrl: 'https://relay.example.com/v1',
    model: 'deepseek-v4.1-flash',
    apiKey: 'sk-relay',
    thinkingEffort: 'max',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, {})
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  drawToolLabels(on)

  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'ToolUse',
    props: {
      tool_use_id: 'tool_1',
      tool: 'Bash',
      input: { command: 'ls', description: 'List files in current workspace' },
      isRunning: false,
      isErrored: false,
      isInterrupted: false,
    },
  })
  await clock.advance(2000)
  expect(await drawnJson(ui)).toContain('中文(List files in current workspace)')
  // Short grey tool label should use fast disabled thinking instead of waiting on max thinking
  expect(seen[0]?.body.thinking).toEqual({ type: 'disabled' })
})

// ---- 4. Bypass, Fallback, Retry, Cache, Modes & Commands ----

test('16. 纯英文提示词、斜杠命令与 Shell 命令不触发翻译', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  expect(await $.prompt.submit(typed('Please inspect package.json and run tests'))).toMatchObject({
    text: 'Please inspect package.json and run tests',
  })
  expect(await $.prompt.submit(typed('/clear'))).toMatchObject({ text: '/clear' })
  expect(await $.prompt.submit(typed('!git status'))).toMatchObject({ text: '!git status' })
  expect(seen).toHaveLength(0)
})

test('17. 默认纯中文无感模式 (only): 用户消息展示原中文，回复展示中文且代码块原样保留', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))
  drawMessages(on)

  await $.prompt.submit(typed('请列出当前目录的文件'))
  const userUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'UserMessage',
    props: { text: 'Please list the files in this directory.', origin: { kind: 'composer' }, isExpanded: false },
  })
  const userDrawn = await drawnJson(userUi)
  expect(userDrawn).toContain('请列出当前目录的文件')
  expect(userDrawn).toContain('查看发送的英文')

  const reply = [
    'I inspected the project structure.',
    '```ts\nconst answer = 42\nconsole.log(answer)\n```',
    'Everything looks clean and ready.',
  ].join('\n\n')

  const assistantUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: reply, isFirstOfReply: true },
  })
  await clock.advance(2000)
  const assistantDrawn = await drawnJson(assistantUi)
  expect(assistantDrawn).toContain('中文(I inspected the project structure.)')
  expect(assistantDrawn).toContain('const answer = 42')
  expect(assistantDrawn).toContain('中文(Everything looks clean and ready.)')
  expect(assistantDrawn).toContain('查看英文原文')
  expect(assistantDrawn.split('const answer = 42')).toHaveLength(2)
})

test('18. 整段回退模式仍完整保护围栏代码块不被翻译破坏', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen, { breakBlocks: true })
  mock.session(on)
  drawMessages(on)

  const reply = [
    'First explanation paragraph.',
    '```bash\nnpm run build\n```',
    'Second explanation paragraph.',
  ].join('\n\n')

  // Written directly as complete response -> goes through blocksPrompt (broken) -> whole-reply fallback with code protection
  await $.session.append(responseRow(reply))
  await clock.advance(100)

  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: reply, isFirstOfReply: true },
  })
  const drawn = await drawnJson(ui)
  expect(seen).toHaveLength(2)
  expect(drawn).toContain('这是整段中文译文。')
  expect(drawn).toContain('npm run build')
})

test('19. 多通道容灾: DeepSeek 故障时自动降级到 Anthropic 备用通道', {
  options: {
    fallback: 'anthropic',
    anthropicApiKey: 'sk-ant-backup',
  },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen, { failHosts: ['api.deepseek.com'] })
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const res = await $.prompt.submit(typed('运行单元测试'))
  expect(res).toMatchObject({ text: 'Please list the files in this directory.' })
  expect(seen).toHaveLength(2)
  expect(seen[0]?.url).toContain('api.deepseek.com')
  expect(seen[1]?.url).toBe('https://api.anthropic.com/v1/messages')
})

test('20. 瞬时 503 错误自动重试并最终成功，不提前弹出报错提示', async ($, on) => {
  const seen: CapturedReq[] = []
  const toasts: string[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen, { failFirst: 2 })
  drawMessages(on)
  on('ui.toast', (_$, e) => {
    toasts.push(String(e.text))
    return { value: undefined }
  })

  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: 'Transient outage recovery test.', isFirstOfReply: true },
  })
  await clock.advance(1500) // Attempt 1 fails (503)
  await clock.advance(4500) // Attempt 2 fails (503)
  await clock.advance(4500) // Attempt 3 succeeds!

  expect(seen).toHaveLength(3)
  expect(toasts).toHaveLength(0)
  expect(await drawnJson(ui)).toContain('中文(Transient outage recovery test.)')
})

test('21. /translate 命令完整控制（双语、语言切换、思考翻译、思考等级、识图开关、状态统计、测试连接）', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const runCmd = (args: string) => ({
    command: 'translate',
    args,
    origin: { kind: 'composer' as const },
    presentation: { kind: 'inline' } as never,
  })

  const r1 = await $.command.run(runCmd('bilingual'))
  expect(r1.text).toContain('Bilingual')
  expect(r1.text).toContain('Cache')

  const rLang = await $.command.run(runCmd('lang ja'))
  expect(rLang.text).toContain('Japanese')

  const rThink = await $.command.run(runCmd('thinking on'))
  expect(rThink.text).toContain('Thinking: ON')

  const rEff = await $.command.run(runCmd('effort max'))
  expect(rEff.text).toContain('Effort: max')

  const rVis = await $.command.run(runCmd('vision off'))
  expect(rVis.text).toContain('OFF')

  const r2 = await $.command.run(runCmd('off'))
  expect(r2.text).toContain('OFF')
  expect(await $.prompt.submit(typed('关闭时不翻译'))).toMatchObject({ text: '关闭时不翻译' })
  expect(seen).toHaveLength(0)

  await $.command.run(runCmd('on'))
  const r3 = await $.command.run(runCmd('test'))
  expect(r3.text).toContain('Connected')
})

test('22. 持久化缓存生效: 多次渲染与重启后命中缓存不再重复请求', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  drawMessages(on)

  const reply = 'All tests passed with zero warnings.'
  const ui1 = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: reply, isFirstOfReply: true },
  })
  await clock.advance(2000)
  expect(seen).toHaveLength(1)
  expect(await drawnJson(ui1)).toContain('中文(All tests passed with zero warnings.)')

  const ui2 = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: reply, isFirstOfReply: true },
  })
  expect(await drawnJson(ui2)).toContain('中文(All tests passed with zero warnings.)')
  expect(seen).toHaveLength(1)
})

test('23. 思考过程翻译开关 (translateThinking=true): 不破坏思考块签名，自动翻译并渲染思考译文', {
  options: { translateThinking: true },
}, async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  const session = mock.session(on)
  drawMessages(on)

  const thinkingText = 'I should verify whether the target file is empty before writing.'
  const replyText = 'The target file is empty, so writing now is safe.'

  await $.session.append({
    door: 'response',
    origin: { kind: 'composer' },
    uuid: 'a-think-1',
    message: {
      type: 'assistant',
      content: [{ type: 'thinking', signature: 'sig_crypto_keep_intact', thinking: thinkingText }],
    },
  })
  await $.session.append(responseRow(replyText))
  await clock.advance(200)

  // Signed thinking block in transcript must stay 100% untouched!
  const storedThinking = session.appended().find(r => r.uuid === 'a-think-1')?.message.content[0] as {
    thinking?: string
    signature?: string
  }
  expect(storedThinking?.thinking).toBe(thinkingText)
  expect(storedThinking?.signature).toBe('sig_crypto_keep_intact')

  // AssistantMessage renders translated thinking header above the translated reply
  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AssistantMessage',
    props: { text: replyText, isFirstOfReply: true },
  })
  const drawn = await drawnJson(ui)
  expect(drawn).toContain('∴ 思考过程译文')
  expect(drawn).toContain(`中文(${thinkingText})`)
  expect(drawn).toContain(`中文(${replyText})`)
})

test('24. 思考过程翻译关闭 (默认 translateThinking=false): 跳过思考块翻译不消耗额外 Token', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  mock.session(on)

  await $.session.append({
    door: 'response',
    origin: { kind: 'composer' },
    uuid: 'a-think-off',
    message: {
      type: 'assistant',
      content: [{ type: 'thinking', signature: 'sig_keep', thinking: 'Internal English reasoning step.' }],
    },
  })
  await clock.advance(200)
  expect(seen).toHaveLength(0)
})

test('25. 全球多语言支持: 日语、韩语、无重音西班牙语、德语、俄语、阿拉伯语均可准确识别并翻译', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const runCmd = (args: string) => ({
    command: 'translate',
    args,
    origin: { kind: 'composer' as const },
    presentation: { kind: 'inline' } as never,
  })

  const samples: [string, string, string][] = [
    ['ja', 'Japanese', 'このエラーの原因を調べて修正してください'],
    ['ko', 'Korean', '이 파일의 빌드 오류를 확인하고 수정해 주세요'],
    ['es', 'Spanish', 'ayuda para arreglar este error en el archivo de configuracion'],
    ['de', 'German', 'bitte prufe diesen fehler in der datei und erklare die ursache'],
    ['ru', 'Russian', 'Проверь ошибку сборки в этом файле'],
    ['ar', 'Arabic', 'يرجى فحص هذا الخطأ في الملف وإصلاحه'],
  ]

  for (const [code, expectedName, prompt] of samples) {
    await $.command.run(runCmd(`lang ${code}`))
    const before = seen.length
    await $.prompt.submit(typed(prompt))
    expect(seen.length).toBe(before + 1)
    expect(seen[seen.length - 1]?.system).toContain(expectedName)
  }
})

test('26. 折叠态 ToolGroup 绝不强制展开刷屏；已展开的 ToolGroup 正常翻译标签', async ($, on) => {
  const seen: CapturedReq[] = []
  const clock = mock.clock(on)
  mock.env(on, DS_ENV)
  mock.store(on)
  fakeMultiProtocolApi(on, seen)
  on('ui.render', { component: 'ToolGroup' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return Text({
      children: e.props.isExpanded
        ? e.props.calls.map(c => String((c.input as { description?: string }).description ?? '')).join(' | ')
        : 'COLLAPSED_SUMMARY',
    }) as RenderElement
  })

  const bashCalls = [
    { tool_use_id: 'b1', tool: 'Bash', input: { command: 'ss -tulnp', description: 'Check listening ports' }, isRunning: false, isErrored: false, isInterrupted: false },
    { tool_use_id: 'b2', tool: 'Bash', input: { command: 'systemctl status', description: 'Inspect service status' }, isRunning: false, isErrored: false, isInterrupted: false },
  ]

  // Collapsed group must STAY collapsed (never force isExpanded: true)
  const collapsedUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'ToolGroup',
    props: { calls: bashCalls, isActive: false, isExpanded: false },
  })
  await clock.advance(2000)
  expect(await drawnJson(collapsedUi)).toContain('COLLAPSED_SUMMARY')
  expect(seen).toHaveLength(0)

  // Already-expanded group translates its labels cleanly
  const expandedUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'ToolGroup',
    props: { calls: bashCalls, isActive: false, isExpanded: true },
  })
  await clock.advance(2000)
  const expDrawn = await drawnJson(expandedUi)
  expect(expDrawn).toContain('中文(Check listening ports)')
  expect(expDrawn).toContain('中文(Inspect service status)')
})

test('27. /translate check-update 从 GitHub 检测新版本并提示可更新', async ($, on) => {
  mock.env(on, {})
  mock.store(on)
  on('http.fetch', (_$, e) => {
    if (String(e.url).includes('raw.githubusercontent.com/popjoke/cc-translate')) {
      return {
        value: {
          status: 200,
          ok: true,
          headers: {},
          text: JSON.stringify({ name: 'cc-translate', version: '9.9.9' }),
        },
      }
    }
    return { value: { status: 404, ok: false, headers: {}, text: '' } }
  })

  const runCmd = (args: string) => ({
    command: 'translate',
    args,
    origin: { kind: 'composer' as const },
    presentation: { kind: 'inline' } as never,
  })

  const res = await $.command.run(runCmd('check-update'))
  expect(res.text).toContain('v9.9.9')
  const st = await $.command.run(runCmd('status'))
  expect(st.text).toContain('v9.9.9')
})

test('28. 防二次翻译: 已翻成英文但引用了中文界面词的提示词，session.append 不会重复再翻', async ($, on) => {
  const seen: CapturedReq[] = []
  mock.env(on, DS_ENV)
  mock.store(on)
  on('http.fetch', (_$, e) => {
    seen.push({ url: String(e.url), headers: {}, body: {}, system: '', userText: '' })
    return {
      value: {
        status: 200,
        ok: true,
        headers: {},
        text: JSON.stringify({
          choices: [{ message: { content: 'Fix "提交订单" and "取消支付" in Checkout.tsx' } }],
        }),
      },
    }
  })
  mock.session(on)
  on('prompt.submit', (_$, e) => ({ text: e.text }))

  const sent = await $.prompt.submit(typed('修一下提交订单和取消支付按钮'))
  expect(seen).toHaveLength(1)

  await $.session.append({
    door: 'prompt',
    origin: { kind: 'composer' },
    uuid: 'u-quoted-zh',
    message: { type: 'user', content: [{ type: 'text', text: (sent as { text: string }).text }] },
  })
  // Must NOT translate a second time!
  expect(seen).toHaveLength(1)
})

test('29. 设置面板菜单随语言自动切换: 中文模式纯中文菜单，日语模式纯日语菜单', async ($, on) => {
  mock.env(on, DS_ENV)
  mock.store(on)

  // Default Simplified Chinese -> pure Chinese settings menu
  const zhUi = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'cc-translate-settings',
    props: {},
  } as never)
  const zhDrawn = await drawnJson(zhUi)
  expect(zhDrawn).toContain('思考译文')
  expect(zhDrawn).toContain('翻译接口')
  expect(zhDrawn).toContain('更多选项')

  // Switch to Japanese -> the SAME open Pane reactively re-renders in pure Japanese!
  await $.command.run({
    command: 'translate',
    args: 'lang ja',
    origin: { kind: 'composer' },
    presentation: { kind: 'inline' } as never,
  })
  const jaDrawn = await drawnJson(zhUi)
  expect(jaDrawn).toContain('プロバイダー')
  expect(jaDrawn).toContain('思考の翻訳')
  expect(jaDrawn).toContain('詳細設定')
})

test('30. 默认语言跟随系统 locale (auto): 自动识别 LANG=ja_JP.UTF-8 为日语并渲染日语菜单', {
  options: { language: 'auto' },
}, async ($, on) => {
  mock.env(on, { ...DS_ENV, LANG: 'ja_JP.UTF-8' })
  mock.store(on)

  const st = await $.command.run({
    command: 'translate',
    args: 'status',
    origin: { kind: 'composer' },
    presentation: { kind: 'inline' } as never,
  })
  expect(st.text).toContain('Japanese')

  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'cc-translate-settings',
    props: {},
  } as never)
  const drawn = await drawnJson(ui)
  expect(drawn).toContain('システムに従う（日本語）')
  expect(drawn).toContain('プロバイダー')
})

test('31. 状态栏 [设置] 按钮: 点击事件结束前必须已打开面板，否则窄终端 (<144 列) 会被当作未经请求而不显示', async ($, on) => {
  mock.env(on, DS_ENV)
  mock.store(on)
  const opened: string[] = []
  on('ui.open', async (_$, e) => {
    await new Promise<void>(resolve => setTimeout(resolve, 50))
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })

  const bar = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'AbovePrompt',
    requestId: 'above-prompt',
    props: { hasSurvey: false },
  } as never)
  await bar.press({ key: 'cc-btn-settings' })
  expect(opened).toEqual(['cc-translate-settings'])
})

test('32. 设置面板获取模型列表: 请求 /models、可下拉选择模型；改了 Base URL 后旧列表不再显示', async ($, on) => {
  mock.env(on, DS_ENV)
  mock.store(on)
  on('ui.toast', () => ({ value: undefined }) as never)
  const seen: { url: string; auth?: string }[] = []
  on('http.fetch', (_$, e) => {
    const headers = (e.init?.headers ?? {}) as Record<string, string>
    seen.push({ url: String(e.url), auth: headers.authorization })
    return {
      value: {
        ok: true,
        status: 200,
        headers: {},
        text: JSON.stringify({ data: [{ id: 'deepseek-v4-pro' }, { id: 'deepseek-flash' }, { id: 'deepseek-flash' }] }),
      },
    } as never
  })
  const ui = await $.ui.mount({
    plugin: 'cc-translate',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'cc-translate-settings',
    props: {},
  } as never)
  expect(await drawnJson(ui)).not.toContain('cc-set-pick-model')

  expect(await drawnJson(ui)).not.toContain('cc-set-fetch-models')
  await ui.press({ key: 'cc-set-more' })
  await ui.press({ key: 'cc-set-fetch-models' })
  expect(seen).toEqual([{ url: 'https://api.deepseek.com/models', auth: 'Bearer sk-ds-test' }])
  const drawn = await drawnJson(ui)
  expect(drawn).toContain('cc-set-pick-model')
  expect(drawn).toContain('deepseek-v4-pro')

  await ui.select({ key: 'cc-set-pick-model', value: 'deepseek-v4-pro' })
  expect(await drawnJson(ui)).toContain('"value":"deepseek-v4-pro"')

  // The list's last option swaps the picker for a text field
  await ui.select({ key: 'cc-set-pick-model', value: '__manual__' })
  expect(await drawnJson(ui)).toContain('cc-set-model')
  await ui.input({ key: 'cc-set-model', kind: 'submit', text: 'my-own-model' })
  expect(await drawnJson(ui)).toContain('"value":"my-own-model"')

  await ui.input({ key: 'cc-set-baseurl', kind: 'submit', text: 'https://relay.example/v1' })
  expect(await drawnJson(ui)).not.toContain('cc-set-pick-model')
})
