# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Habla con Claude Code en español mientras Claude razona al 100% en inglés</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="../../README.md#english">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <strong>Español</strong> ·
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

**CC Translate** es un plugin nativo de traducción multilingüe para **Claude Code**. Escribe tus prompts en español (o en cualquiera de los 16+ idiomas principales): el plugin los traduce automáticamente al inglés antes de enviarlos a Claude, y traduce sus respuestas, **bloques de razonamiento (opcional)**, etiquetas de herramientas y preguntas interactivas de vuelta a tu idioma.

## Vista previa

| Panel interactivo (`/translate settings`) | Soporte para 16+ idiomas principales |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Características principales

- **Modo nativo fluido (`only` por defecto)**: Escribe y lee en español limpio mientras Claude trabaja íntegramente en inglés. Cada mensaje incluye un botón discreto (`Ver inglés enviado` / `Ver inglés original`) y puedes cambiar a modo `bilingual` en cualquier momento.
- **Detección automática del idioma del sistema (`auto`) y menús localizados**: Detecta automáticamente la configuración regional del sistema y adapta los menús de ajustes a tu idioma, incluyendo detección precisa incluso en español sin tildes.
- **Traducción opcional del razonamiento (`translateThinking`)**: Actívala con `/translate thinking on|off` o desde `/translate settings`. Nunca modifica los bloques de pensamiento firmados por Anthropic y muestra un bloque plegable `∴ Razonamiento (traducido)`.
- **Doble protocolo nativo (OpenAI y Anthropic)**: Compatible con OpenAI Chat Completions (`/chat/completions`: DeepSeek, OpenAI, OpenRouter, Qwen, Zhipu GLM, Ollama local) y Anthropic Messages (`/v1/messages`: `x-api-key` oficial y reintento automático con `Bearer` en relays).
- **Control de esfuerzo de razonamiento (`thinkingEffort`)**: `disabled`, `default`, `low`, `medium`, `high` y `max`.
- **Traducción asistida por visión (`visionContext`)**: Al adjuntar capturas de pantalla, envía la imagen como contexto visual a modelos multimodales (como DeepSeek Flash) para traducir con precisión etiquetas de UI y errores, con respaldo automático a solo texto ante HTTP 400.
- **Optimizado para conversaciones largas**: Traducción paralela por bloques con progreso en vivo, pretraducción durante el streaming con caché por bloque, protección total de bloques de código y logs, ventana deslizante de terminología (4 turnos) y protección contra tormentas de scroll.
- **Actualización directa desde GitHub**: Ejecuta `/translate update` o haz clic en el botón de actualización para descargar la última versión y recargar en caliente (`/reload-plugins`).
- **Sin proxy externo**: Usa la API nativa de Mods de Claude Code (`>= v2.1.287`) sin tocar `ANTHROPIC_BASE_URL`.

## Instalación rápida

El comando añade el marketplace automáticamente si falta. Si usas Claude Code `2.1.287–2.1.291`, utiliza el comando dentro de la sesión.

**Desde CLI (recomendado, requiere Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Dentro de una sesión de Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Abre una nueva sesión o ejecuta `/reload-plugins`, y verifica con `/translate status`.

## Configuración

1. **Panel visual en terminal (recomendado)**: Ejecuta `/translate settings` para elegir idioma, proveedor, protocolo, esfuerzo de razonamiento y clave API, y pulsa **Probar conexión**.
2. **Configuración interactiva en sesión**: Ejecuta `/plugin configure cc-translate@cc-translate`.
3. **Variables de entorno**: Define `CC_TRANSLATE_API_KEY` o la variable de tu proveedor (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, etc.).

> En terminal, `claude plugin configure cc-translate@cc-translate` solo lista las opciones. Para guardar por script usa `--values-stdin` con valores JSON en cadena de una sola línea, p. ej. `{"language":"es","mode":"only"}`.

## Comandos principales

| Comando | Descripción |
| --- | --- |
| `/translate` / `/translate status` | Ver estado actual, idioma, protocolo y caché |
| `/translate on` / `/translate off` | Activar o pausar la traducción |
| `/translate only` / `/translate bilingual` | Modo solo español / modo bilingüe |
| `/translate lang <auto\|código\|idioma>` | Cambiar idioma (`auto`, `es`, `zh-Hans`, `ja`, `fr`, `de`...) |
| `/translate thinking on\|off` | Activar o desactivar traducción del razonamiento |
| `/translate format auto\|openai\|anthropic` | Cambiar protocolo API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Ajustar nivel de razonamiento del traductor |
| `/translate vision on\|off` | Activar o desactivar contexto visual |
| `/translate settings` | Abrir panel interactivo de ajustes |
| `/translate test` | Probar conectividad y latencia |
| `/translate update` / `check-update` | Actualizar desde GitHub / comprobar nuevas versiones |

## Licencia

[MIT](../../LICENSE)
