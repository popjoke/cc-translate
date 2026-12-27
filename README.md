# CC Translate

<p align="center">
  <strong>Seamless Chinese ⇄ English translation plugin for Claude Code</strong><br />
  <strong>面向 Claude Code 的中英无感翻译插件（兼容 OpenAI 与 Anthropic 双协议）</strong>
</p>

<p align="center">
  <a href="#简体中文"><strong>简体中文</strong></a> ·
  <a href="#english"><strong>English</strong></a> ·
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" /></a>
</p>

---

## 简体中文

让你像平时一样用中文自然使用 **Claude Code**：你输入的中文提示词会在底层自动翻译为英文发给 Claude（充分释放 Claude 的英文理解与推理能力），Claude 返回的英文回答、步骤标签与交互提问再自动翻译回中文展示。

### 核心特性

- **纯中文无感模式（默认 `only`）**：你输入中文、看到的也是中文；Claude 在底层收到英文并全程在英文上下文中推理。每条消息下方附带轻量的 `[查看发送的英文]` / `[查看英文原文]` 按钮，随时一键核对原文，也可随时切换中英双语对照模式（`bilingual`）。
- **双协议原生兼容（OpenAI & Anthropic）**：
  - **OpenAI Chat Completions 格式**（`/chat/completions`）：默认开箱支持 DeepSeek，内置智谱 GLM、通义千问 Qwen、OpenAI、OpenRouter、本地 Ollama 及任意 OpenAI 兼容接口。
  - **Anthropic Messages 格式**（`/v1/messages`）：原生支持官方 `api.anthropic.com`（`x-api-key` + `anthropic-version`）、`api.deepseek.com/anthropic` 以及各类 Anthropic 兼容接口（HTTP 401 时自动切换 `Bearer` 认证重试）。
- **思考等级控制（`thinkingEffort`）**：支持 `disabled` / `default` / `low` / `medium` / `high` / `max`，自动适配 DeepSeek `thinking` + `reasoning_effort` 与 Anthropic `thinking.budget_tokens`。
- **识图上下文辅助翻译（`visionContext`）**：粘贴截图并配中文提问时，自动将图片作为视觉上下文一并传给具备识图能力的翻译模型（如 DeepSeek Flash），让译文精准对应图中的界面文字与报错信息；原图完整保留发给 Claude。若当前翻译模型不支持识图，遇到 400 自动回退纯文本翻译，绝不中断对话。
- **长对话与长文本深度优化**：
  - **长回复分块并发 + 渐进式渲染**：长篇回复自动按块切分并并发翻译（上限 4 路并发），每完成一个分块立刻刷新显示进度。
  - **流式输出前置段落预翻译 + 块级缓存复用**：Claude 正在输出后段时，前面已完成段落提前翻译入缓存，完稿后零重复翻译。
  - **长提示词代码块 / 日志剥离保护**：大段围栏代码与堆栈日志不发给翻译接口，译完后原样还原给 Claude。
  - **滑动上下文窗口**：保留最近 4 轮对话术语摘要，保证多轮对话指代消歧与术语一致，`/clear` 时自动重置。
  - **滚屏防风暴 + 优先级队列 + 有界 LRU 缓存**：屏幕外未缓存旧历史不触发并发请求；用户发出的提示词永远最高优先级（P0）；内存与持久化缓存均有严格上限。
- **零外部代理进程**：基于 Claude Code 原生 Mod API（要求 Claude Code `>= v2.1.287`），不修改 `ANTHROPIC_BASE_URL`，兼容 Pebrel、Windows Terminal、iTerm2、VS Code 等任意终端及 Claude Desktop。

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

1. **终端内可视化面板（推荐）**：在 Claude Code 中输入 `/translate settings`，一键切换预设（DeepSeek / DeepSeek Anthropic / Anthropic / 智谱 / 通义 / OpenAI / Ollama），设置 Base URL、模型 ID、思考等级与 API Key，并点击 **测试连接**。
2. 在 Claude Code 会话中运行 `/plugin configure cc-translate@cc-translate`，按提示填写**插件配置**。
3. **环境变量**：设置 `CC_TRANSLATE_API_KEY`，或对应预设变量：`DEEPSEEK_API_KEY`、`ANTHROPIC_API_KEY`（或 `CC_TRANSLATE_ANTHROPIC_API_KEY`）、`ZHIPU_API_KEY`、`DASHSCOPE_API_KEY`、`OPENAI_API_KEY`、`OPENROUTER_API_KEY`。

在终端运行 `claude plugin configure cc-translate@cc-translate` 只会列出配置项及其设置状态。用脚本保存配置时，请加上 `--values-stdin`，通过标准输入传入 JSON 对象。每个值必须是单行字符串，例如 `{"mode":"bilingual"}`。如果 Windows 启动脚本未转发标准输入，可改用第 2 种方式。

### 常用斜杠命令

| 命令 | 说明 |
| --- | --- |
| `/translate` 或 `/translate status` | 查看当前状态、协议格式、思考等级、通道顺序与缓存统计 |
| `/translate on` / `/translate off` | 开启 / 暂停翻译 |
| `/translate only` | 纯中文无感模式（默认，每条消息可点开查看英文原文） |
| `/translate bilingual` | 中英双语对照模式 |
| `/translate translation-first` / `original-first` | 切换双语显示顺序 |
| `/translate format auto\|openai\|anthropic` | 切换翻译接口协议（自动识别 / OpenAI / Anthropic） |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | 切换翻译模型思考等级 |
| `/translate vision on\|off` | 开启 / 关闭识图上下文辅助翻译 |
| `/translate provider <预设名\|default>` | 临时切换主翻译通道预设 |
| `/translate bar on\|off` | 显示 / 隐藏输入框上方的快捷状态栏 |
| `/translate settings` | 打开终端内交互式设置面板 |
| `/translate test` | 测试当前翻译接口连通性与耗时 |

---

## English

Use **Claude Code** naturally in Chinese (or your preferred language) while keeping Claude operating completely in English under the hood: outgoing Chinese prompts are automatically translated to English before reaching Claude, and Claude's English replies, tool step labels, and interactive `AskUserQuestion` dialogs are seamlessly translated back into Chinese.

### Key Features

- **Seamless Native-Language Mode (`only` by default)**: Type in Chinese and read clean Chinese responses—just like using Claude natively—while Claude reasons in English. Each message includes a subtle toggle button (`View sent English` / `View original`) to inspect the exact English anytime, or switch to side-by-side `bilingual` mode.
- **Dual-Protocol API Engine (OpenAI + Anthropic)**:
  - **OpenAI Chat Completions (`/chat/completions`)**: Out-of-the-box presets for DeepSeek (default), Zhipu GLM, Qwen (DashScope), OpenAI, OpenRouter, local Ollama, and any OpenAI-compatible gateway.
  - **Anthropic Messages (`/v1/messages`)**: Native support for official `api.anthropic.com` (`x-api-key` + `anthropic-version`), `api.deepseek.com/anthropic`, and third-party Anthropic-compatible relays (with automatic `Authorization: Bearer` retry on HTTP 401).
- **Configurable Thinking Effort (`thinkingEffort`)**: Supports `disabled`, `default`, `low`, `medium`, `high`, and `max`—automatically mapping to DeepSeek `thinking` + `reasoning_effort` and Anthropic `thinking.budget_tokens`.
- **Vision-Aware Prompt Translation (`visionContext`)**: When screenshots/images are attached to a Chinese prompt, vision-capable translation models (such as DeepSeek Flash) receive the image(s) strictly as visual context to disambiguate UI labels and error screenshots, while preserving the original images for Claude. Automatically falls back to text-only if a non-vision model returns HTTP 400.
- **Engineered for Long Conversations & Long Replies**:
  - **Chunked Parallel Translation & Progressive Rendering**: Long Markdown replies are split into bounded chunks (up to 6 blocks / 1,600 chars) and translated concurrently (up to 4 workers) with live progress updates.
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

1. **Interactive In-Terminal Settings Pane (recommended)**: Run `/translate settings` inside Claude Code to pick a preset, switch API format (`auto` / `openai` / `anthropic`), set thinking effort, save your API key, and run a live connection test.
2. Run `/plugin configure cc-translate@cc-translate` inside Claude Code and follow the prompts to set **plugin options**.
3. **Environment Variables**: Set `CC_TRANSLATE_API_KEY`, or a preset-specific variable: `DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY` (or `CC_TRANSLATE_ANTHROPIC_API_KEY`), `ZHIPU_API_KEY`, `DASHSCOPE_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`.

In a terminal, `claude plugin configure cc-translate@cc-translate` only lists options and shows which ones are set. To save settings from a script, add `--values-stdin` and pipe in a JSON object with single-line string values, such as `{"mode":"bilingual"}`. If a Windows launcher drops standard input, use the in-session command in step 2.

### Slash Commands

| Command | Description |
| --- | --- |
| `/translate` or `/translate status` | Show current mode, protocol format, thinking effort, provider chain, and cache stats |
| `/translate on` / `/translate off` | Enable or pause translation |
| `/translate only` | Seamless single-language mode (default, with per-message original toggle) |
| `/translate bilingual` | Side-by-side bilingual display mode |
| `/translate translation-first` / `original-first` | Switch bilingual paragraph order |
| `/translate format auto\|openai\|anthropic` | Switch translation API protocol format |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Adjust translation model thinking effort |
| `/translate vision on\|off` | Toggle vision-aware context translation for image prompts |
| `/translate provider <preset\|default>` | Switch active provider preset |
| `/translate bar on\|off` | Show or hide the compact status bar above the prompt |
| `/translate settings` | Open the interactive settings modal inside Claude Code |
| `/translate test` | Run a live connectivity and latency check |

---

## Development & Testing / 本地校验与测试

```bash
claude plugin validate .
claude plugin test .
```

Includes 22 automated tests covering dual-protocol OpenAI/Anthropic support, thinking effort, vision context & fallback, long prompt code stripping, chunked parallel long-reply translation, streaming pre-translation, sliding context, scrollback protection, `AskUserQuestion`, `/btw`, provider fallback, and transient 503 retries.

## Acknowledgments / 致谢

Inspired by [xiaobaaaa/translate-bridge](https://github.com/xiaobaaaa/translate-bridge) and [againest1/bilingual-view](https://github.com/againest1/bilingual-view), extended with **dual OpenAI & Anthropic (Messages API) protocol support**, **thinking effort control**, **vision-aware prompt translation**, **chunked parallel & streaming pre-translation for long conversations**, and a **seamless single-language default UX**.

## License

[MIT](LICENSE)
