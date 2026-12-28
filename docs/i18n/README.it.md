# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Fai ragionare Claude Code in inglese al massimo potenziale mentre conversi naturalmente in italiano</strong><br />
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
  <a href="README.ru.md">Русский</a> ·
  <a href="README.ar.md">العربية</a> ·
  <strong>Italiano</strong> ·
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

**CC Translate** è un plugin nativo di traduzione multilingue per **Claude Code**: scrivi i tuoi prompt in italiano (o in una delle oltre 16 lingue supportate), il plugin li traduce automaticamente in inglese per sfruttare al massimo le capacità di ragionamento e coding di Claude, e traduce le risposte, il **processo di ragionamento (opzionale)**, le etichette degli strumenti e le finestre interattive `AskUserQuestion` in italiano.

## Anteprima

| Pannello impostazioni interattivo (`/translate settings`) | Supporto per oltre 16 lingue principali |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Funzionalità principali

- **Modalità lingua madre fluida (predefinita `only`)**: scrivi in italiano e leggi in italiano, mentre Claude opera interamente in inglese sotto il cofano. Ogni messaggio include un pulsante rapido per controllare l'inglese inviato o originale, con passaggio istantaneo alla modalità bilingue (`bilingual`).
- **Lingua di sistema automatica (`auto`) e menu localizzato**: rileva automaticamente la lingua del sistema operativo e adatta dinamicamente la lingua dell'interfaccia e del pannello impostazioni.
- **Traduzione del ragionamento (`translateThinking`)**: attivabile tramite `/translate thinking on|off` o dal pannello impostazioni. Legge i blocchi `thinking` in sola lettura **senza mai alterare le firme crittografiche**, mostrando la traduzione in un pannello comprimibile sopra la risposta o la chiamata allo strumento.
- **Doppio protocollo nativo (OpenAI e Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): compatibile con DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, Ollama locale e qualsiasi endpoint compatibile OpenAI.
  - **Anthropic Messages** (`/v1/messages`): supporto nativo per l'API ufficiale Anthropic (`x-api-key`) e relay compatibili con fallback automatico a `Bearer` in caso di HTTP 401.
- **Controllo del livello di ragionamento (`thinkingEffort`)**: supporta `disabled` / `default` / `low` / `medium` / `high` / `max`.
- **Traduzione assistita da immagini (`visionContext`)**: quando alleghi uno screenshot, le immagini vengono passate come contesto visivo ai modelli multimodali per tradurre fedelmente testi dell'interfaccia ed errori (con fallback automatico a solo testo su HTTP 400).
- **Ottimizzato per conversazioni e risposte lunghe**: traduzione parallela a blocchi con aggiornamento progressivo, pre-traduzione in streaming con cache a livello di blocco, protezione dei blocchi di codice e log tramite segnaposto, finestra terminologica degli ultimi 4 turni e protezione contro tempeste di richieste durante lo scorrimento.
- **Aggiornamento in un clic da GitHub**: comando `/translate update` e controllo automatico aggiornamenti con hot-reload tramite `/reload-plugins`.
- **Zero proxy esterno**: basato sulla Claude Code Native Mod API (`>= v2.1.287`), senza modificare `ANTHROPIC_BASE_URL`.

## Installazione rapida

Il comando aggiunge automaticamente il marketplace se necessario. Se usi Claude Code `2.1.287`–`2.1.291`, utilizza il comando in-sessione qui sotto.

**Da CLI (consigliato, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Dentro una sessione Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Dopo l'installazione, apri una nuova sessione o esegui `/reload-plugins`, quindi verifica con `/translate status`.

## Configurazione

1. **Pannello interattivo nel terminale (consigliato)**: esegui `/translate settings` per configurare lingua, provider, protocollo, livello di ragionamento e chiave API, poi testa la connessione.
2. **Configurazione interattiva in sessione**: esegui `/plugin configure cc-translate@cc-translate`.
3. **Variabili d'ambiente**: imposta `CC_TRANSLATE_API_KEY` o la chiave del provider (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY`, ecc.).

> Nota: `claude plugin configure cc-translate@cc-translate` da terminale mostra solo le opzioni correnti. Per salvare valori da script, passa un JSON con valori stringa via `--values-stdin` (es. `{"language":"it","mode":"only"}`).

## Comandi Slash

| Comando | Descrizione |
| --- | --- |
| `/translate` / `/translate status` | Mostra stato, lingua, protocollo e statistiche della cache |
| `/translate on` / `/translate off` | Attiva o sospende la traduzione |
| `/translate only` / `/translate bilingual` | Alterna tra modalità solo italiano e modalità bilingue |
| `/translate lang <auto\|code\|name>` | Cambia lingua (es. `auto`, `it`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | Attiva/disattiva la traduzione del pensiero di Claude |
| `/translate format auto\|openai\|anthropic` | Cambia protocollo API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Imposta lo sforzo di ragionamento del traduttore |
| `/translate vision on\|off` | Attiva/disattiva il contesto visivo per le immagini |
| `/translate settings` | Apri il pannello impostazioni |
| `/translate test` | Testa la connessione e misura la latenza |
| `/translate update` / `check-update` | Aggiorna da GitHub o verifica nuove versioni |

## Licenza

[MIT](../../LICENSE)
