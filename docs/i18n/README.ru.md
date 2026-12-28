# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Общайтесь с Claude Code на русском языке, пока Claude рассуждает полностью на английском</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="../../README.md#english">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a><br />
  <a href="README.pt.md">Português</a> ·
  <strong>Русский</strong> ·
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

**CC Translate** — нативный многоязычный плагин перевода для **Claude Code**. Пишите запросы на русском (или любом из 16+ основных языков): плагин автоматически переводит их на английский перед отправкой Claude и переводит ответы, **блоки размышлений (опционально)**, подписи инструментов и диалоги `AskUserQuestion` обратно на ваш язык.

## Превью

| Интерактивная панель настроек (`/translate settings`) | Поддержка 16+ мировых языков |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Основные возможности

- **Бесшовный режим родного языка (по умолчанию `only`)**: Пишите и читайте на русском, пока Claude рассуждает на английском. Под каждым сообщением доступна кнопка просмотра английского оригинала, а также переключение в двуязычный режим (`bilingual`).
- **Автоопределение языка системы (`auto`)**: По умолчанию следует системной локали и поддерживает мгновенное переключение между 16+ языками.
- **Опциональный перевод размышлений (`translateThinking`)**: Включается через `/translate thinking on|off` или настройки. Подписанные блоки мышления Anthropic не изменяются — перевод отображается в сворачиваемом блоке `∴ Thinking (translated)`.
- **Два протокола API (OpenAI и Anthropic)**: Поддержка OpenAI Chat Completions (`/chat/completions`: DeepSeek, OpenAI, OpenRouter, Qwen, Zhipu GLM, локальная Ollama) и Anthropic Messages (`/v1/messages` с `x-api-key` и автопереключением на `Bearer` при HTTP 401).
- **Управление глубиной рассуждения (`thinkingEffort`)**: `disabled`, `default`, `low`, `medium`, `high`, `max`.
- **Перевод с визуальным контекстом (`visionContext`)**: Прикреплённые скриншоты передаются мультимодальным моделям перевода (например, DeepSeek Flash) для точного перевода терминов интерфейса и ошибок, с автооткатом на текстовый режим при HTTP 400.
- **Оптимизация длинных диалогов**: Параллельный перевод длинных ответов по блокам с отображением прогресса, предперевод при стриминге + кэш блоков, защита блоков кода и логов, скользящее окно терминологии (4 хода) и защита от лишних запросов при прокрутке истории.
- **Обновление с GitHub в один клик**: `/translate update` загружает последнюю версию с GitHub и перезагружает плагин (`/reload-plugins`).
- **Без внешнего прокси**: Работает через нативный Claude Code Mods API (`>= v2.1.287`) и не трогает `ANTHROPIC_BASE_URL`.

## Быстрая установка

Команда автоматически добавит marketplace при необходимости. Для Claude Code `2.1.287–2.1.291` используйте команду внутри сессии.

**Через CLI (рекомендуется, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Внутри сессии Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Откройте новую сессию или выполните `/reload-plugins`, затем проверьте загрузку командой `/translate status`.

## Настройка

1. **Панель в терминале (рекомендуется)**: Выполните `/translate settings`, выберите язык, провайдера, протокол, уровень рассуждения, введите API-ключ и нажмите **Test Connection**.
2. **Интерактивная настройка в сессии**: Выполните `/plugin configure cc-translate@cc-translate`.
3. **Переменные окружения**: Задайте `CC_TRANSLATE_API_KEY` или переменную провайдера (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` и др.).

> В терминале `claude plugin configure cc-translate@cc-translate` только выводит список параметров. Для сохранения из скрипта добавьте `--values-stdin` и передайте JSON с однострочными строковыми значениями, например `{"language":"ru","mode":"only"}`.

## Основные команды

| Команда | Описание |
| --- | --- |
| `/translate` / `/translate status` | Показать режим, язык, протокол и статистику кэша |
| `/translate on` / `/translate off` | Включить или приостановить перевод |
| `/translate only` / `/translate bilingual` | Только родной язык / двуязычный режим |
| `/translate lang <auto\|код\|язык>` | Сменить язык (`auto`, `ru`, `zh-Hans`, `ja`, `de`...) |
| `/translate thinking on\|off` | Включить / выключить перевод размышлений |
| `/translate format auto\|openai\|anthropic` | Переключить протокол API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Настроить уровень рассуждения переводчика |
| `/translate vision on\|off` | Включить / выключить визуальный контекст |
| `/translate settings` | Открыть панель настроек |
| `/translate test` | Проверить соединение и задержку |
| `/translate update` / `check-update` | Обновить с GitHub / проверить обновления |

## Лицензия

[MIT](../../LICENSE)
