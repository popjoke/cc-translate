# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Nutze Claude Code auf Deutsch, während Claude im Hintergrund vollständig auf Englisch denkt</strong><br />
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
  <strong>Deutsch</strong><br />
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

**CC Translate** ist ein natives mehrsprachiges Übersetzungs-Plugin für **Claude Code**. Schreibe deine Prompts auf Deutsch (oder einer von 16+ Hauptsprachen): Das Plugin übersetzt sie automatisch ins Englische für Claude und übersetzt Antworten, **optionale Gedankengänge**, Tool-Statuszeilen sowie `AskUserQuestion`-Dialoge nahtlos zurück.

## Vorschau

| Interaktives Einstellungsmenü (`/translate settings`) | 16+ unterstützte Sprachen |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Hauptfunktionen

- **Nahtloser Muttersprachen-Modus (Standard `only`)**: Du schreibst und liest auf Deutsch, während Claude durchgehend auf Englisch arbeitet. Unter jeder Nachricht lässt sich per Klick das englische Original einblenden; der zweisprachige Modus (`bilingual`) ist jederzeit umschaltbar.
- **Automatische Systemsprache (`auto`) & lokalisierte Menüs**: Erkennt die Systemsprache automatisch und zeigt Menüs und Schaltflächen direkt auf Deutsch (oder der gewählten Sprache).
- **Optionale Übersetzung der Gedankengänge (`translateThinking`)**: Per `/translate thinking on|off` oder im Einstellungsmenü aktivierbar. Signierte Thinking-Blöcke bleiben unverändert; die Übersetzung erscheint einklappbar als `∴ Gedankengang (übersetzt)`.
- **OpenAI & Anthropic Dual-Protokoll**: Unterstützt sowohl OpenAI Chat Completions (`/chat/completions`: DeepSeek, OpenAI, OpenRouter, Qwen, Zhipu GLM, lokales Ollama) als auch Anthropic Messages (`/v1/messages` mit `x-api-key` und automatischem `Bearer`-Fallback bei HTTP 401).
- **Konfigurierbare Denkstufe (`thinkingEffort`)**: `disabled`, `default`, `low`, `medium`, `high`, `max`.
- **Bildkontext-Übersetzung (`visionContext`)**: Angehängte Screenshots werden als visueller Kontext an multimodale Übersetzungsmodelle (z. B. DeepSeek Flash) übergeben, mit automatischem Text-Fallback bei HTTP 400.
- **Für lange Sitzungen optimiert**: Parallele Block-Übersetzung mit Fortschrittsanzeige, Streaming-Vorübersetzung mit Block-Cache, vollständiger Schutz von Codeblöcken und Logs, gleitendes Terminologie-Fenster (4 Runden) und Schutz vor Scrollback-Anfragestürmen.
- **Ein-Klick-Update von GitHub**: `/translate update` holt die neueste Version direkt von GitHub und lädt sie über `/reload-plugins` neu.
- **Kein externer Proxy**: Läuft nativ über die Claude Code Mods API (`>= v2.1.287`) ohne `ANTHROPIC_BASE_URL` zu verändern.

## Schnellinstallation

Der Befehl fügt den Marketplace automatisch hinzu. Für Claude Code `2.1.287–2.1.291` bitte den In-Session-Befehl nutzen.

**Per CLI (empfohlen, ab Claude Code 2.1.292):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Innerhalb einer Claude Code Sitzung:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Danach eine neue Sitzung öffnen oder `/reload-plugins` ausführen und mit `/translate status` prüfen.

## Konfiguration

1. **Interaktives Terminal-Menü (empfohlen)**: `/translate settings` ausführen, Sprache, Anbieter, Protokoll, Denkstufe und API-Schlüssel festlegen und **Verbindung testen** klicken.
2. **Interaktiv in der Sitzung**: `/plugin configure cc-translate@cc-translate`.
3. **Umgebungsvariablen**: `CC_TRANSLATE_API_KEY` oder anbieterspezifische Variablen (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` usw.).

> Im Terminal zeigt `claude plugin configure cc-translate@cc-translate` nur die Optionen an. Zum Speichern per Skript `--values-stdin` verwenden und ein JSON-Objekt mit einzeiligen Strings übergeben, z. B. `{"language":"de","mode":"only"}`.

## Slash-Befehle

| Befehl | Beschreibung |
| --- | --- |
| `/translate` / `/translate status` | Status, Sprache, Protokoll und Cache anzeigen |
| `/translate on` / `/translate off` | Übersetzung aktivieren / pausieren |
| `/translate only` / `/translate bilingual` | Nur Deutsch / Zweisprachig |
| `/translate lang <auto\|Code\|Sprache>` | Sprache wechseln (`auto`, `de`, `zh-Hans`, `ja`, `fr`...) |
| `/translate thinking on\|off` | Übersetzung der Gedankengänge ein-/ausschalten |
| `/translate format auto\|openai\|anthropic` | API-Protokoll wechseln |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Denkstufe des Übersetzers festlegen |
| `/translate vision on\|off` | Bildkontext ein-/ausschalten |
| `/translate settings` | Einstellungsmenü öffnen |
| `/translate test` | Verbindung und Latenz testen |
| `/translate update` / `check-update` | Von GitHub aktualisieren / auf Updates prüfen |

## Lizenz

[MIT](../../LICENSE)
