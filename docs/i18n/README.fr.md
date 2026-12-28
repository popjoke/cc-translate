# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Utilisez Claude Code en français pendant que Claude raisonne pleinement en anglais</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="../../README.md#english">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.es.md">Español</a> ·
  <strong>Français</strong> ·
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

**CC Translate** est un plugin natif de traduction multilingue pour **Claude Code**. Rédigez vos prompts en français (ou dans l'une des 16+ langues majeures) : le plugin les traduit automatiquement en anglais avant l'envoi à Claude, puis retraduit les réponses, les **blocs de réflexion (en option)**, les libellés d'outils et les questions interactives dans votre langue.

## Aperçu

| Panneau de paramètres (`/translate settings`) | 16+ langues prises en charge |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Fonctionnalités clés

- **Mode langue maternelle fluide (`only` par défaut)** : Écrivez et lisez en français naturel pendant que Claude réfléchit en anglais. Chaque message propose un bouton discret (`Voir l’anglais envoyé` / `Voir l’anglais original`), et vous pouvez basculer en mode `bilingual` à tout moment.
- **Langue du système automatique (`auto`) et menus traduits** : Détecte automatiquement la langue de votre système et affiche les menus de paramètres dans votre langue.
- **Traduction des blocs de réflexion (`translateThinking`)** : Activée via `/translate thinking on|off` ou `/translate settings`. Ne modifie jamais les blocs signés par Anthropic et affiche un encart pliable `∴ Réflexion (traduite)`.
- **Double protocole natif (OpenAI & Anthropic)** : Compatible OpenAI Chat Completions (`/chat/completions` : DeepSeek, OpenAI, OpenRouter, Qwen, Zhipu GLM, Ollama local) et Anthropic Messages (`/v1/messages` : `x-api-key` officiel et bascule automatique `Bearer` sur HTTP 401).
- **Contrôle de l'effort de réflexion (`thinkingEffort`)** : `disabled`, `default`, `low`, `medium`, `high`, `max`.
- **Contexte visuel (`visionContext`)** : Transmet les captures d'écran jointes comme contexte visuel aux modèles multimodaux (ex. DeepSeek Flash) avec repli texte automatique en cas d'erreur HTTP 400.
- **Optimisé pour les longues conversations** : Traduction parallèle par blocs avec rendu progressif, prétraduction en streaming + cache par bloc, protection intégrale des blocs de code et logs, fenêtre glissante de terminologie (4 tours) et protection contre les tempêtes de requêtes au défilement.
- **Mise à jour en un clic depuis GitHub** : `/translate update` télécharge la dernière version et recharge le plugin à chaud (`/reload-plugins`).
- **Sans proxy externe** : S'appuie sur l'API native Mods de Claude Code (`>= v2.1.287`) sans toucher à `ANTHROPIC_BASE_URL`.

## Installation rapide

La commande ajoute automatiquement le marketplace si nécessaire. Pour Claude Code `2.1.287–2.1.291`, utilisez la commande en session ci-dessous.

**Via CLI (recommandé, Claude Code 2.1.292+) :**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Dans une session Claude Code :**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Ouvrez une nouvelle session ou exécutez `/reload-plugins`, puis vérifiez avec `/translate status`.

## Configuration

1. **Panneau interactif (recommandé)** : Exécutez `/translate settings` pour choisir langue, fournisseur, protocole, niveau de réflexion et clé API, puis cliquez sur **Tester la connexion**.
2. **Configuration en session** : Exécutez `/plugin configure cc-translate@cc-translate`.
3. **Variables d'environnement** : Définissez `CC_TRANSLATE_API_KEY` ou la variable du fournisseur (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, etc.).

> En terminal, `claude plugin configure cc-translate@cc-translate` ne fait qu'afficher les options. Pour enregistrer via script, ajoutez `--values-stdin` avec un objet JSON de chaînes sur une ligne, ex. `{"language":"fr","mode":"only"}`.

## Commandes slash

| Commande | Description |
| --- | --- |
| `/translate` / `/translate status` | Afficher l'état, la langue, le protocole et le cache |
| `/translate on` / `/translate off` | Activer ou mettre en pause la traduction |
| `/translate only` / `/translate bilingual` | Mode français seul / mode bilingue |
| `/translate lang <auto\|code\|langue>` | Changer de langue (`auto`, `fr`, `zh-Hans`, `ja`, `de`...) |
| `/translate thinking on\|off` | Activer / désactiver la traduction de la réflexion |
| `/translate format auto\|openai\|anthropic` | Changer le protocole API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Régler le niveau de réflexion du traducteur |
| `/translate vision on\|off` | Activer / désactiver le contexte visuel |
| `/translate settings` | Ouvrir le panneau de paramètres |
| `/translate test` | Tester la connexion et la latence |
| `/translate update` / `check-update` | Mettre à jour depuis GitHub / vérifier les mises à jour |

## Licence

[MIT](../../LICENSE)
