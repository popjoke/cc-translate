# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>讓 Claude Code 始終以英文滿血思考，用你的母語無感交流</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="../../README.md#english">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a><br />
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.it.md">Italiano</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate 演示" width="960" />
</p>

---

**CC Translate** 是面向 **Claude Code** 的原生多語言無感翻譯外掛：你用母語自然提問，外掛會在底層自動將提示詞翻譯成英文送給 Claude（充分釋放 Claude 的英文理解與推理能力），再將 Claude 回傳的英文回覆、**思考過程（可選開關）**、工具步驟標籤與互動提問自動翻譯回你的母語顯示。

## 效果預覽

| 互動式設定面板（`/translate settings`） | 全球 16+ 主流語言支援 |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="設定面板" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="多語言展示" width="470" /> |

## 核心特性

- **純母語無感模式（預設 `only`）**：你輸入繁體中文、看到的也是繁體中文；Claude 在底層收到英文並全程在英文語境中推理。每則訊息下方附帶 `[查看傳送的英文]` / `[查看英文原文]` 切換按鈕，也可隨時切換雙語對照模式（`bilingual`）。
- **預設跟隨系統語言 + 菜單全量在地化**：`language` 預設為 `auto`（自動偵測系統語系），支援 16+ 種主流語言，且設定面板與按鈕語言會隨所選語言即時切換。
- **思考過程翻譯開關（`translateThinking`）**：可透過 `/translate thinking on|off` 或設定面板開啟。外掛僅唯讀觀察思考區塊、**絕不修改帶簽章的原始思考區塊**，並在回覆上方顯示可摺疊的 `∴ 思考過程譯文`。
- **雙協定原生相容（OpenAI & Anthropic）**：同時支援 OpenAI Chat Completions（`/chat/completions`，預設 DeepSeek，內建智譜 GLM、通義 Qwen、OpenAI、OpenRouter、Ollama）與 Anthropic Messages（`/v1/messages`，含官方 `x-api-key` 與第三方 `Bearer` 自動切換）。
- **思考等級控制（`thinkingEffort`）**：支援 `disabled` / `default` / `low` / `medium` / `high` / `max`，自動適配 DeepSeek `thinking` + `reasoning_effort` 與 Anthropic `thinking.budget_tokens`。
- **識圖上下文輔助翻譯（`visionContext`）**：貼上截圖提問時，將圖片作為視覺上下文傳給具識圖能力的翻譯模型，同時原圖完整保留給 Claude；非識圖模型遇 400 自動回退純文字翻譯。
- **長對話與長文本最佳化**：長回覆分塊並發與漸進式渲染、串流預翻譯與區塊級快取、長提示詞程式碼區塊剝離保護、滑動上下文視窗、滾屏防風暴與有界 LRU 快取。
- **直接從 GitHub 一鍵熱更新**：內建 `/translate update` 與背景版本檢查，支援市場安裝、本機 `git clone` 與離線包無縫遷移。
- **零外部代理進程**：基於 Claude Code 原生 Mod API（需 Claude Code `>= v2.1.287`），不改動 `ANTHROPIC_BASE_URL`。

## 快速安裝

安裝指令會按需新增外掛市場，無需先移除。若使用 Claude Code `2.1.287–2.1.291`，請改用下方會話內指令。

**命令列安裝（推薦，需 Claude Code 2.1.292 以上）：**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**在 Claude Code 會話內安裝：**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

安裝後請新開 Claude Code 會話或執行 `/reload-plugins`，再執行 `/translate status` 確認已載入。

## 設定翻譯介面

1. **終端內視覺化面板（推薦）**：輸入 `/translate settings` 即可切換語言、預設、協定、思考等級、思考翻譯開關、填入 API Key 並一鍵測試連線。
2. **會話內互動設定**：在 Claude Code 中執行 `/plugin configure cc-translate@cc-translate`。
3. **環境變數**：設定 `CC_TRANSLATE_API_KEY`，或對應預設環境變數（`DEEPSEEK_API_KEY`、`ANTHROPIC_API_KEY`、`ZHIPU_API_KEY`、`DASHSCOPE_API_KEY`、`OPENAI_API_KEY`、`OPENROUTER_API_KEY`）。

> 終端直接執行 `claude plugin configure cc-translate@cc-translate` 僅會列出設定項；腳本寫入請加 `--values-stdin` 並傳入單行字串值的 JSON（例如 `{"language":"zh-Hant","translateThinking":"true"}`）。

## 常用斜線指令

| 指令 | 說明 |
| --- | --- |
| `/translate` 或 `/translate status` | 查看目前狀態、語言、協定、版本與快取統計 |
| `/translate on` / `/translate off` | 開啟 / 暫停翻譯 |
| `/translate only` / `/translate bilingual` | 純母語無感模式 / 雙語對照模式 |
| `/translate lang <auto\|代碼\|語言名>` | 切換語言（如 `auto`、`zh-Hant`、`zh-Hans`、`ja`、`ko`） |
| `/translate thinking on\|off` | 開啟 / 關閉 Claude 思考過程翻譯 |
| `/translate format auto\|openai\|anthropic` | 切換翻譯協定格式 |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | 調整翻譯模型思考等級 |
| `/translate vision on\|off` | 開啟 / 關閉識圖上下文輔助翻譯 |
| `/translate settings` | 開啟終端內互動設定面板 |
| `/translate test` | 測試翻譯介面連線與延遲 |
| `/translate update` / `check-update` | 從 GitHub 一鍵更新並熱重載 / 檢查新版本 |

## 授權條款

[MIT](../../LICENSE)
