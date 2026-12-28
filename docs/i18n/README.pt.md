# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Use o Claude Code em português enquanto o Claude raciocina 100% em inglês</strong><br />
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
  <strong>Português</strong> ·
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

**CC Translate** é um plugin nativo de tradução multilíngue para o **Claude Code**. Escreva seus prompts em português (ou em qualquer um dos 16+ idiomas suportados): o plugin traduz automaticamente para o inglês antes de enviar ao Claude e traduz respostas, **blocos de raciocínio (opcional)**, rótulos de ferramentas e perguntas interativas de volta para o seu idioma.

## Prévia

| Painel interativo (`/translate settings`) | Suporte a 16+ idiomas principais |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Principais recursos

- **Modo nativo contínuo (`only` por padrão)**: Digite e leia em português enquanto o Claude trabalha em inglês. Cada mensagem traz um botão discreto para ver o inglês original, além de suporte ao modo bilíngue (`bilingual`).
- **Idioma automático do sistema (`auto`)**: Detecta o idioma do sistema por padrão e permite alternar entre 16+ idiomas a qualquer momento.
- **Tradução opcional do raciocínio (`translateThinking`)**: Ative com `/translate thinking on|off` ou nas configurações. Nunca altera blocos de pensamento assinados pela Anthropic.
- **Duplo protocolo nativo (OpenAI e Anthropic)**: Compatível com OpenAI Chat Completions (`/chat/completions`: DeepSeek, OpenAI, OpenRouter, Qwen, Zhipu GLM, Ollama) e Anthropic Messages (`/v1/messages` com `x-api-key` e fallback automático para `Bearer` em HTTP 401).
- **Nível de raciocínio (`thinkingEffort`)**: `disabled`, `default`, `low`, `medium`, `high`, `max`.
- **Tradução com contexto visual (`visionContext`)**: Envia capturas de tela anexadas como contexto visual para modelos multimodais (ex.: DeepSeek Flash), com fallback automático para texto em HTTP 400.
- **Otimizado para conversas longas**: Tradução paralela por blocos com progresso ao vivo, pré-tradução em streaming + cache por bloco, proteção integral de blocos de código e logs, janela deslizante de terminologia (4 turnos) e proteção contra tempestades de requisições no histórico.
- **Atualização direta do GitHub**: `/translate update` baixa a versão mais recente e recarrega o plugin automaticamente (`/reload-plugins`).
- **Sem proxy externo**: Usa a API nativa de Mods do Claude Code (`>= v2.1.287`) sem alterar `ANTHROPIC_BASE_URL`.

## Instalação rápida

O comando adiciona o marketplace automaticamente se necessário. Para Claude Code `2.1.287–2.1.291`, use o comando dentro da sessão.

**Via CLI (recomendado, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Dentro de uma sessão do Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Abra uma nova sessão ou execute `/reload-plugins`, e confirme com `/translate status`.

## Configuração

1. **Painel no terminal (recomendado)**: Execute `/translate settings` para escolher idioma, provedor, protocolo, esforço e chave API, e clique em **Test Connection**.
2. **Configuração interativa na sessão**: Execute `/plugin configure cc-translate@cc-translate`.
3. **Variáveis de ambiente**: Defina `CC_TRANSLATE_API_KEY` ou a variável do provedor (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, etc.).

> No terminal, `claude plugin configure cc-translate@cc-translate` apenas lista as opções. Para salvar via script, adicione `--values-stdin` com um JSON de strings em linha única, ex.: `{"language":"pt","mode":"only"}`.

## Comandos slash

| Comando | Descrição |
| --- | --- |
| `/translate` / `/translate status` | Ver modo, idioma, protocolo e estatísticas de cache |
| `/translate on` / `/translate off` | Ativar ou pausar tradução |
| `/translate only` / `/translate bilingual` | Modo apenas idioma nativo / modo bilíngue |
| `/translate lang <auto\|código\|idioma>` | Alternar idioma (`auto`, `pt`, `zh-Hans`, `ja`, `es`...) |
| `/translate thinking on\|off` | Ativar / desativar tradução do raciocínio |
| `/translate format auto\|openai\|anthropic` | Alternar protocolo da API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Ajustar nível de raciocínio do tradutor |
| `/translate vision on\|off` | Ativar / desativar contexto visual |
| `/translate settings` | Abrir painel de configurações |
| `/translate test` | Testar conexão e latência |
| `/translate update` / `check-update` | Atualizar do GitHub / verificar atualizações |

## Licença

[MIT](../../LICENSE)
