# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>让 Claude Code 始终用英文满血思考，用你的母语无感交流</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="#简体中文"><strong>简体中文</strong></a> ·
  <a href="docs/i18n/README.zh-Hant.md">繁體中文</a> ·
  <a href="#english"><strong>English</strong></a> ·
  <a href="docs/i18n/README.ja.md">日本語</a> ·
  <a href="docs/i18n/README.ko.md">한국어</a> ·
  <a href="docs/i18n/README.es.md">Español</a> ·
  <a href="docs/i18n/README.fr.md">Français</a> ·
  <a href="docs/i18n/README.de.md">Deutsch</a><br />
  <a href="docs/i18n/README.pt.md">Português</a> ·
  <a href="docs/i18n/README.ru.md">Русский</a> ·
  <a href="docs/i18n/README.ar.md">العربية</a> ·
  <a href="docs/i18n/README.it.md">Italiano</a> ·
  <a href="docs/i18n/README.vi.md">Tiếng Việt</a> ·
  <a href="docs/i18n/README.th.md">ไทย</a> ·
  <a href="docs/i18n/README.id.md">Bahasa Indonesia</a> ·
  <a href="docs/i18n/README.hi.md">हिन्दी</a> ·
  <a href="docs/i18n/README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Claude%20Code-%3E%3D%202.1.287-6b8afd" alt="Claude Code >= 2.1.287" />
  <img src="https://img.shields.io/badge/Languages-16%2B-34d399" alt="16+ Languages" />
</p>

<p align="center">
  <img src="assets/demo-seamless.png" alt="CC Translate Seamless Mode &amp; Thinking Translation Demo" width="960" />
</p>

---

## 简体中文

**CC Translate** 是面向 **Claude Code** 的原生多语言无感翻译插件：你用母语（中文、日语、韩语、西语、法语、德语等 16+ 主流语言）自然提问，插件在底层自动将提示词翻译为英文发给 Claude（充分释放 Claude 的英文推理能力与代码准确度），并将 Claude 返回的英文回复、**思考过程（可选开关）**、工具步骤标签与交互提问自动翻译回你的母语展示。

### 效果预览

| 交互式设置面板（`/translate settings`） | 全球 16+ 主流语言支持（单语 / 双语） |
| :---: | :---: |
| <img src="assets/demo-settings.png" alt="Interactive Settings Panel" width="470" /> | <img src="assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

### 核心特性

- **纯母语无感模式（默认 `only`）**：你输入中文、看到的也是中文；Claude 在底层收到英文并全程在英文上下文中推理。每条消息下方附带轻量的 `[查看发送的英文]` / `[查看英文原文]` 按钮，随时一键核对原文，也可随时切换双语对照模式（`bilingual`）。
- **思考过程翻译开关（`translateThinking`）**：可通过 `/translate thinking on|off` 或设置面板一键开启。插件只读取 Claude 的思考块进行翻译，**绝不修改带签名的原始思考块**，并在对应回复或工具调用上方以可折叠的 `∴ 思考过程译文` 呈现，零破坏、零签名报错。
- **支持全球 16+ 主流语言（默认跟随系统语言 `auto`）**：内置简体中文、繁體中文、日本語、한국어、Español、Français、Deutsch、Português、Русский、العربية、Italiano、Tiếng Việt、ไทย、Bahasa Indonesia、हिन्दी、Türkçe（及任意自定义语言）；**设置面板菜单与按钮语言会随所选语言自动本地化**（中文即全中文菜单，日语即全日文菜单），同时支持拉丁字母语种精准识别。
- **双协议原生兼容（OpenAI & Anthropic）**：
  - **OpenAI Chat Completions 格式**（`/chat/completions`）：默认开箱支持 DeepSeek，内置智谱 GLM、通义千问 Qwen、OpenAI、OpenRouter、本地 Ollama 及任意 OpenAI 兼容接口。
  - **Anthropic Messages 格式**（`/v1/messages`）：原生支持官方 `api.anthropic.com`（`x-api-key` + `anthropic-version`）、`api.deepseek.com/anthropic` 以及各类 Anthropic 兼容接口（HTTP 401 时自动切换 `Bearer` 认证重试）。
- **思考等级控制（`thinkingEffort`）**：支持 `disabled` / `default` / `low` / `medium` / `high` / `max`，自动适配 DeepSeek `thinking` + `reasoning_effort` 与 Anthropic `thinking.budget_tokens`。
- **识图上下文辅助翻译（`visionContext`）**：粘贴截图并配母语提问时，自动将图片作为视觉上下文一并传给具备识图能力的翻译模型（如 DeepSeek Flash），让译文精准对应图中的界面文字与报错信息；原图完整保留发给 Claude。非识图模型返回 400 时自动回退纯文本翻译。
- **长对话与长文本深度优化**：
  - **长回复分块并发 + 渐进式渲染**：长篇回复自动按块切分并并发翻译（上限 4 路并发），每完成一个分块立刻刷新显示进度。
  - **流式输出前置段落预翻译 + 块级缓存复用**：Claude 正在输出后段时，前面已完成段落提前翻译入缓存，完稿后零重复翻译。
  - **长提示词代码块 / 日志剥离保护**：大段围栏代码与堆栈日志不发给翻译接口，译完后原样还原给 Claude。
  - **滑动上下文窗口**：保留最近 4 轮对话术语摘要，保证多轮对话指代消歧与术语一致，`/clear` 时自动重置。
  - **滚屏防风暴 + 优先级队列 + 有界 LRU 缓存**：屏幕外未缓存旧历史不触发并发请求；用户发出的提示词永远最高优先级（P0）；内存与持久化缓存均有严格上限。
- **零外部代理进程**：基于 Claude Code 原生 Mod API（要求 Claude Code `>= v2.1.287`），不修改 `ANTHROPIC_BASE_URL`，兼容 Pebrel、Windows Terminal、iTerm2、VS Code 等任意终端及 Claude Desktop。

### 支持的主流语言

| 代码 | 语言 | 状态栏标识 | 代码 | 语言 | 状态栏标识 |
| --- | --- | :---: | --- | --- | :---: |
| `zh-Hans` | 简体中文 (Simplified Chinese) | `中⇄EN` | `ru` | Русский (Russian) | `RU⇄EN` |
| `zh-Hant` | 繁體中文 (Traditional Chinese) | `繁⇄EN` | `ar` | العربية (Arabic) | `AR⇄EN` |
| `ja` | 日本語 (Japanese) | `日⇄EN` | `it` | Italiano (Italian) | `IT⇄EN` |
| `ko` | 한국어 (Korean) | `한⇄EN` | `vi` | Tiếng Việt (Vietnamese) | `VI⇄EN` |
| `es` | Español (Spanish) | `ES⇄EN` | `th` | ไทย (Thai) | `TH⇄EN` |
| `fr` | Français (French) | `FR⇄EN` | `id` | Bahasa Indonesia (Indonesian) | `ID⇄EN` |
| `de` | Deutsch (German) | `DE⇄EN` | `hi` | हिन्दी (Hindi) | `HI⇄EN` |
| `pt` | Português (Portuguese) | `PT⇄EN` | `tr` | Türkçe (Turkish) | `TR⇄EN` |

也支持通过 `/translate lang <语言名>` 指定任意其他语言。

### 快速安装

安装命令会按需添加插件市场，无需先删除市场。如果你使用 Claude Code 2.1.287 至 2.1.291，请用下方的会话内命令安装。

**命令行安装（推荐，需 Claude Code 2.1.292 及以上版本）**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**在 Claude Code 会话内安装：**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

**从源码本地安装：**

```bash
git clone https://github.com/popjoke/cc-translate.git
claude plugin install cc-translate --marketplace ./cc-translate
```

从源码安装时，Claude Code 会直接从 `cc-translate` 目录加载插件，请保留该目录。

安装后，新开 Claude Code 会话或运行 `/reload-plugins`，再用 `/translate status` 确认插件已加载。

### 配置翻译接口

任选以下方式之一（默认预设为 DeepSeek，也支持任意 OpenAI / Anthropic 格式接口）：

1. **终端内可视化面板（推荐）**：在 Claude Code 中输入 `/translate settings`，选择服务商（DeepSeek / Anthropic / 智谱 / 通义 / OpenAI / OpenRouter / Ollama），或填写自己的接口地址与 API Key；模型列表会自动获取，直接下拉选择即可，最后点击 **测试连接**。接口协议、备用服务商、识图辅助等低频选项收在 **更多选项** 中。
2. 在 Claude Code 会话中运行 `/plugin configure cc-translate@cc-translate`，按提示填写**插件配置**。
3. **环境变量**：设置 `CC_TRANSLATE_API_KEY`，或对应预设变量：`DEEPSEEK_API_KEY`、`ANTHROPIC_API_KEY`（或 `CC_TRANSLATE_ANTHROPIC_API_KEY`）、`ZHIPU_API_KEY`、`DASHSCOPE_API_KEY`、`OPENAI_API_KEY`、`OPENROUTER_API_KEY`。

在终端运行 `claude plugin configure cc-translate@cc-translate` 只会列出配置项及其设置状态。用脚本保存配置时，请加上 `--values-stdin`，通过标准输入传入 JSON 对象。每个值必须是单行字符串，例如 `{"mode":"bilingual","translateThinking":"true"}`。如果 Windows 启动脚本未转发标准输入，可改用第 2 种方式。

### 常用斜杠命令

| 命令 | 说明 |
| --- | --- |
| `/translate` 或 `/translate status` | 查看当前状态、目标语言、协议格式、思考翻译开关、通道与缓存统计 |
| `/translate on` / `/translate off` | 开启 / 暂停翻译 |
| `/translate only` | 纯母语无感模式（默认，每条消息可点开查看英文原文） |
| `/translate bilingual` | 双语对照模式 |
| `/translate translation-first` / `original-first` | 切换双语显示顺序 |
| `/translate lang <代码\|语言名>` | 切换目标语言（如 `zh-Hans`、`zh-Hant`、`ja`、`ko`、`es`、`fr`、`de`） |
| `/translate thinking on\|off` | 开启 / 关闭 Claude 思考过程翻译 |
| `/translate format auto\|openai\|anthropic` | 切换翻译接口协议（自动识别 / OpenAI / Anthropic） |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | 切换翻译模型思考等级 |
| `/translate vision on\|off` | 开启 / 关闭识图上下文辅助翻译 |
| `/translate provider <预设名\|default>` | 临时切换主翻译通道预设 |
| `/translate bar on\|off` | 显示 / 隐藏输入框上方的快捷状态栏 |
| `/translate settings` | 打开终端内交互式设置面板 |
| `/translate test` | 测试当前翻译接口连通性与耗时 |
| `/translate update` | 直接从 GitHub 拉取最新版本并热重载生效（支持市场安装、源码克隆及离线包自动迁移） |
| `/translate check-update` | 检查 GitHub 是否有新版本 |

---

## English

**CC Translate** is a native multilingual translation plugin for **Claude Code** that lets developers work in their native language (16+ major languages) while keeping Claude operating completely in English under the hood: outgoing prompts are automatically translated into English before reaching Claude, and Claude's English replies, **optional thinking blocks**, tool step labels, and `AskUserQuestion` dialogs are seamlessly translated back.

### Key Features

- **Seamless Native-Language Mode (`only` by default)**: Write prompts and read clean native-language replies while Claude reasons in pure English. Every message includes a subtle toggle (`View sent English` / `View original English`) to inspect the English anytime, or switch to side-by-side `bilingual` mode.
- **Optional Thinking-Block Translation (`translateThinking`)**: Toggle via `/translate thinking on|off` or `/translate settings`. Observes Claude's reasoning blocks **without ever mutating signed thinking payloads**, displaying a clean collapsible translated thinking note (`∴ Thinking (translated)`) right above the reply or tool call.
- **16+ Built-in World Languages (Follows System Locale `auto` by Default)**: Simplified Chinese (`zh-Hans`), Traditional Chinese (`zh-Hant`), Japanese (`ja`), Korean (`ko`), Spanish (`es`), French (`fr`), German (`de`), Portuguese (`pt`), Russian (`ru`), Arabic (`ar`), Italian (`it`), Vietnamese (`vi`), Thai (`th`), Indonesian (`id`), Hindi (`hi`), Turkish (`tr`), plus any custom language—with smart detection even for unaccented Latin-script prompts and **fully localized settings menus matching your chosen language**.
- **Dual-Protocol API Engine (OpenAI & Anthropic)**:
  - **OpenAI Chat Completions (`/chat/completions`)**: Out-of-the-box presets for DeepSeek (default), Zhipu GLM, Qwen (DashScope), OpenAI, OpenRouter, local Ollama, and any OpenAI-compatible gateway.
  - **Anthropic Messages (`/v1/messages`)**: Native support for official `api.anthropic.com` (`x-api-key` + `anthropic-version`), `api.deepseek.com/anthropic`, and third-party Anthropic-compatible relays (with automatic `Authorization: Bearer` retry on HTTP 401).
- **Configurable Thinking Effort (`thinkingEffort`)**: Supports `disabled`, `default`, `low`, `medium`, `high`, and `max`—automatically mapping to DeepSeek `thinking` + `reasoning_effort` and Anthropic `thinking.budget_tokens`.
- **Vision-Aware Prompt Translation (`visionContext`)**: Passes attached screenshots as visual context to vision-capable translation models (e.g. DeepSeek Flash) for accurate UI/error translation while preserving original images for Claude. Automatically falls back to text-only if a non-vision model returns HTTP 400.
- **Engineered for Long Conversations & Long Replies**:
  - **Chunked Parallel Translation & Progressive Rendering**: Long Markdown replies split into bounded chunks (up to 6 blocks / 1,600 chars) translated concurrently (up to 4 workers) with live progress indicators.
  - **Streaming Pre-Translation & Per-Block Cache**: Earlier completed paragraphs start translating while Claude is still streaming later paragraphs, reusing cached blocks with zero duplicate API calls.
  - **Code & Log Stripping on Outgoing Prompts**: Fenced code blocks and pasted stack traces are replaced with placeholders before hitting the translation API and restored verbatim for Claude.
  - **Sliding Context Window**: Keeps a compact 4-turn terminology summary for consistent technical terms and pronoun disambiguation across multi-turn sessions; resets automatically on `/clear`.
  - **Scrollback Storm Protection, Priority Queue & Bounded LRU**: Off-screen historical messages (`onScreen === null`) never trigger backfill storms; user prompts always get highest priority (`P0`); memory and persistent caches are strictly bounded.
- **Zero External Proxy Daemon**: Built on the native Claude Code Mods API (requires Claude Code `>= v2.1.287`), leaves `ANTHROPIC_BASE_URL` untouched, and works in any terminal (Pebrel, Windows Terminal, iTerm2, VS Code) and Claude Desktop.

### Quick Install

The install command adds the marketplace if needed. There's no need to remove it first. For Claude Code 2.1.287 through 2.1.291, use the in-session command below.

**Via CLI (recommended, requires Claude Code 2.1.292 or later)**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Inside a Claude Code session:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

**From source:**

```bash
git clone https://github.com/popjoke/cc-translate.git
claude plugin install cc-translate --marketplace ./cc-translate
```

If you install from source, keep the `cc-translate` directory. Claude Code loads the plugin directly from it.

After installation, start a new Claude Code session or run `/reload-plugins`, then run `/translate status` to confirm the plugin loaded.

### Configuration

Choose any of the following (DeepSeek is the default preset; any OpenAI or Anthropic-compatible API works):

1. **Interactive In-Terminal Settings Pane (recommended)**: Run `/translate settings` inside Claude Code to pick a provider or enter your own base URL and API key. The model list is fetched automatically, so you choose a model from a dropdown, then run a live connection test. Protocol, fallback providers, vision context, and the status bar toggle are under **More options**.
2. Run `/plugin configure cc-translate@cc-translate` inside Claude Code and follow the prompts to set **plugin options**.
3. **Environment Variables**: Set `CC_TRANSLATE_API_KEY`, or a preset-specific variable: `DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY` (or `CC_TRANSLATE_ANTHROPIC_API_KEY`), `ZHIPU_API_KEY`, `DASHSCOPE_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`.

In a terminal, `claude plugin configure cc-translate@cc-translate` only lists options and shows which ones are set. To save settings from a script, add `--values-stdin` and pipe in a JSON object with single-line string values, such as `{"mode":"bilingual","translateThinking":"true"}`. If a Windows launcher drops standard input, use the in-session command in step 2.

### Slash Commands

| Command | Description |
| --- | --- |
| `/translate` or `/translate status` | Show mode, language, protocol, thinking toggle, provider chain, and cache stats |
| `/translate on` / `/translate off` | Enable or pause translation |
| `/translate only` | Seamless native-language mode (default, with per-message original toggle) |
| `/translate bilingual` | Side-by-side bilingual display mode |
| `/translate translation-first` / `original-first` | Switch bilingual paragraph order |
| `/translate lang <code\|name>` | Switch target language (`zh-Hans`, `zh-Hant`, `ja`, `ko`, `es`, `fr`, `de`, etc.) |
| `/translate thinking on\|off` | Toggle translating Claude's thinking blocks |
| `/translate format auto\|openai\|anthropic` | Switch translation API protocol format |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Adjust translator model thinking effort |
| `/translate vision on\|off` | Toggle vision-aware context translation for image prompts |
| `/translate provider <preset\|default>` | Switch active provider preset |
| `/translate bar on\|off` | Show or hide the compact status bar above the prompt |
| `/translate settings` | Open the interactive settings modal inside Claude Code |
| `/translate test` | Run a live connectivity and latency check |
| `/translate update` | Pull the latest version directly from GitHub and hot-reload |
| `/translate check-update` | Check GitHub for newer versions |

---

## Development & Testing / 本地校验与测试

```bash
claude plugin validate . --strict
claude plugin test .
```

Includes 32 automated tests covering system locale auto-detection, localized settings menus, collapsed `ToolGroup` preservation, GitHub update checks, 16+ languages, thinking-block translation (without mutating signed blocks), dual-protocol OpenAI/Anthropic support, thinking effort, vision context & fallback, long prompt code stripping, chunked parallel long-reply translation, streaming pre-translation, sliding context, scrollback protection, `AskUserQuestion`, `/btw`, provider fallback, and transient 503 retries.

## Acknowledgments / 致谢

Inspired by [xiaobaaaa/translate-bridge](https://github.com/xiaobaaaa/translate-bridge) and [againest1/bilingual-view](https://github.com/againest1/bilingual-view), extended with **16+ global languages**, **collapsible thinking-block translation**, **dual OpenAI & Anthropic (Messages API) protocol support**, **thinking effort control**, **vision-aware prompt translation**, **chunked parallel & streaming pre-translation for long conversations**, and a **seamless native-language default UX**.

## License

[MIT](LICENSE)
