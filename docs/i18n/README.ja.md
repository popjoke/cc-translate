# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Claude Code には英語で最大限の推論力を発揮させ、あなたは日本語でそのまま対話</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="../../README.md#english">English</a> ·
  <strong>日本語</strong> ·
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
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate** は **Claude Code** 向けのネイティブ多言語シームレス翻訳プラグインです。日本語（または 16 以上の主要言語）で入力したプロンプトを自動で英語に翻訳して Claude へ送信し、Claude の英語による回答・**思考プロセス（任意トグル）**・ツール実行ラベル・`AskUserQuestion` ダイアログを自然な日本語に翻訳して表示します。

## プレビュー

| インタラクティブ設定パネル（`/translate settings`） | 16 以上の主要言語に対応 |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## 主な特徴

- **シームレス日本語モード（既定 `only`）**：日本語で入力し、日本語でそのまま読めます。各メッセージの下には `[送信した英語を表示]` / `[英語の原文を表示]` ボタンが付いており、いつでも原文を確認可能。日英併記モード（`bilingual`）にもワンクリックで切替できます。
- **システム言語自動追従（`auto`）＆ 完全ローカライズ設定メニュー**：既定で OS ロケールを自動検出（日本語環境なら最初から日本語 UI）。設定画面のボタンやラベルも選択言語に合わせて即座に切り替わります。
- **思考プロセス翻訳トグル（`translateThinking`）**：`/translate thinking on|off` または設定画面から切替可能。署名付き思考ブロックを一切改変せず安全に読み取り、折りたたみ可能な `∴ 思考プロセス（翻訳）` として表示します。
- **OpenAI & Anthropic デュアルプロトコル対応**：OpenAI 互換（`/chat/completions`：DeepSeek、Qwen、Zhipu GLM、OpenAI、OpenRouter、ローカル Ollama）と Anthropic Messages（`/v1/messages`：公式 `x-api-key` および互換リレーの `Bearer` 自動フォールバック）の両方にネイティブ対応。
- **思考レベル制御（`thinkingEffort`）**：`disabled` / `default` / `low` / `medium` / `high` / `max` に対応。
- **画像コンテキスト補助翻訳（`visionContext`）**：スクリーンショット付きプロンプトでは、画像を視覚コンテキストとしてマルチモーダル翻訳モデルに渡し、UI ラベルやエラー文言を正確に英訳（非対応モデルでは HTTP 400 時にテキスト翻訳へ自動フォールバック）。
- **長文・長会話の高速化設計**：長文回答のチャンク並列翻訳と段階的表示、ストリーミング中の先行段落プリ翻訳＋ブロックキャッシュ、コードブロック・ログのプレースホルダー保護、直近 4 ターンの用語コンテキスト維持、オフスクリーン履歴の API ストーム防止。
- **GitHub からのワンクリック更新**：`/translate update` および自動アップデート通知を搭載し、更新後は自動で `/reload-plugins` によるホットリロードを実行。
- **外部プロキシ不要**：Claude Code ネイティブ Mod API（`>= v2.1.287`）上で動作し、`ANTHROPIC_BASE_URL` を変更しません。

## クイックインストール

マーケットプレイスは自動で追加されます（事前削除は不要）。Claude Code `2.1.287〜2.1.291` をご利用の場合は、下のセッション内コマンドを使用してください。

**CLI からインストール（推奨・Claude Code 2.1.292 以降）：**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Claude Code セッション内でインストール：**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

インストール後、新しいセッションを開くか `/reload-plugins` を実行し、`/translate status` で読み込みを確認してください。

## 設定方法

1. **ターミナル内設定パネル（推奨）**：`/translate settings` を実行し、言語・プロバイダー・プロトコル・思考レベル・API キーを設定して **接続テスト** をクリック。
2. **セッション内対話設定**：`/plugin configure cc-translate@cc-translate` を実行。
3. **環境変数**：`CC_TRANSLATE_API_KEY` または各プロバイダーの環境変数（`DEEPSEEK_API_KEY`、`ANTHROPIC_API_KEY`、`OPENAI_API_KEY`、`DASHSCOPE_API_KEY` など）を設定。

> ターミナルでの `claude plugin configure cc-translate@cc-translate` は設定一覧を表示するのみです。スクリプトで保存する場合は `--values-stdin` を付けて文字列値の JSON（例：`{"language":"ja","mode":"only"}`）を標準入力から渡してください。

## スラッシュコマンド一覧

| コマンド | 説明 |
| --- | --- |
| `/translate` / `/translate status` | 現在の状態・言語・プロトコル・キャッシュ統計を表示 |
| `/translate on` / `/translate off` | 翻訳の有効化 / 一時停止 |
| `/translate only` / `/translate bilingual` | 日本語のみモード / 日英併記モードを切替 |
| `/translate lang <auto\|code\|name>` | 対象言語を切替（例：`auto`, `ja`, `zh-Hans`, `ko`, `es`） |
| `/translate thinking on\|off` | Claude の思考プロセス翻訳を ON / OFF |
| `/translate format auto\|openai\|anthropic` | API プロトコル形式を切替 |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | 翻訳モデルの思考レベルを設定 |
| `/translate vision on\|off` | 画像コンテキスト補助翻訳を ON / OFF |
| `/translate settings` | 設定パネルを開く |
| `/translate test` | 接続テストと応答時間を計測 |
| `/translate update` / `check-update` | GitHub から最新版へ更新 / 新バージョン確認 |

## ライセンス

[MIT](../../LICENSE)
