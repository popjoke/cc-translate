# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>دع Claude Code يفكّر بالإنجليزية بكامل قدراته، وتواصل معه بالعربية بسلاسة تامة</strong><br />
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
  <strong>العربية</strong> ·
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

**CC Translate** هي إضافة ترجمة متعددة اللغات أصلية (Native Mod) لـ **Claude Code**: اكتب أوامرك وأسئلتك بالعربية (أو بأي لغة من بين أكثر من 16 لغة مدعومة)، وستقوم الإضافة تلقائيًا بترجمتها إلى الإنجليزية وإرسالها إلى Claude للحصول على أفضل دقة في الاستدلال والبرمجة، ثم ترجمة ردود Claude، و**خطوات التفكير (اختياري)**، وتسميات الأدوات، وأسئلة `AskUserQuestion` التفاعلية إلى العربية.

## معاينة

| لوحة الإعدادات التفاعلية (`/translate settings`) | دعم أكثر من 16 لغة رئيسية |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## الميزات الرئيسية

- **وضع اللغة الأم السلس (الافتراضي `only`)**: اكتب بالعربية واقرأ بالعربية، بينما يعمل Claude بالكامل ضمن سياق إنجليزي. يتوفر أسفل كل رسالة زر سريع لعرض النص الإنجليزي الأصلي أو المرسل، كما يمكنك التبديل إلى الوضع ثنائي اللغة (`bilingual`) في أي وقت.
- **اكتشاف تلقائي للغة النظام (`auto`) وقائمة إعدادات مترجمة**: يعتمد الإعداد الافتراضي لغة نظام التشغيل تلقائيًا، وتتغير لغة الواجهة ولوحة الإعدادات فورًا حسب اللغة المختارة.
- **مفتاح ترجمة خطوات التفكير (`translateThinking`)**: فعّله أو أوقفه عبر `/translate thinking on|off` أو من لوحة الإعدادات. تقرأ الإضافة كتل التفكير للقراءة فقط **دون أي تعديل على كتل التفكير الموقّعة**، وتعرض الترجمة في شريط قابل للطي أعلى الرد أو استدعاء الأداة.
- **دعم ثنائي البروتوكول (OpenAI و Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): يدعم DeepSeek و Qwen و Zhipu GLM و OpenAI و OpenRouter و Ollama المحلي وأي واجهة متوافقة مع OpenAI.
  - **Anthropic Messages** (`/v1/messages`): يدعم واجهة Anthropic الرسمية (`x-api-key`) وخدمات التوافق مع التحويل التلقائي إلى مصادقة `Bearer` عند خطأ 401.
- **التحكم في مستوى التفكير (`thinkingEffort`)**: يدعم `disabled` / `default` / `low` / `medium` / `high` / `max`.
- **الترجمة المدعومة بالرؤية (`visionContext`)**: عند إرفاق لقطات شاشة مع سؤالك، تُمرّر الصور كسياق بصري لنماذج الترجمة متعددة الوسائط لترجمة عناصر الواجهة ورسائل الخطأ بدقة (مع تراجع تلقائي للنص فقط عند خطأ HTTP 400).
- **تحسينات للمحادثات والنصوص الطويلة**: ترجمة متوازية مقسّمة للردود الطويلة مع عرض تدريجي، وترجمة مسبقة للفقرات أثناء البث مع تخزين مؤقت على مستوى الكتل، وحماية كتل الأكواد والسجلات البرمجية، وذاكرة سياقية لآخر 4 أدوار، ومنع عواصف الطلبات عند التمرير.
- **تحديث بنقرة واحدة من GitHub**: يدعم `/translate update` والتحقق التلقائي من الإصدارات الجديدة مع إعادة تحميل فورية عبر `/reload-plugins`.
- **بدون خادم وكيل خارجي (Zero Proxy)**: يعمل مباشرة عبر Claude Code Native Mod API (`>= v2.1.287`) ولا يغيّر `ANTHROPIC_BASE_URL`.

## التثبيت السريع

يقوم أمر التثبيت بإضافة المتجر تلقائيًا عند الحاجة. إذا كنت تستخدم Claude Code بين الإصدارين `2.1.287` و `2.1.291`، فاستخدم الأمر داخل الجلسة أدناه.

**عبر سطر الأوامر (موصى به، يتطلب Claude Code 2.1.292 أو أحدث):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**داخل جلسة Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

بعد التثبيت، افتح جلسة جديدة أو نفّذ `/reload-plugins`، ثم تحقق عبر `/translate status`.

## الإعدادات

1. **لوحة الإعدادات التفاعلية (موصى به)**: نفّذ `/translate settings` لضبط اللغة والمزوّد والبروتوكول ومستوى التفكير ومفتاح API، ثم اختبر الاتصال.
2. **الإعداد التفاعلي داخل الجلسة**: نفّذ `/plugin configure cc-translate@cc-translate`.
3. **متغيرات البيئة**: عيّن `CC_TRANSLATE_API_KEY` أو مفتاح المزوّد المناسب (`DEEPSEEK_API_KEY` أو `ANTHROPIC_API_KEY` أو `OPENAI_API_KEY` أو `DASHSCOPE_API_KEY` إلخ).

> ملاحظة: الأمر `claude plugin configure cc-translate@cc-translate` في الطرفية يعرض الإعدادات الحالية فقط. لحفظ الإعدادات برمجيًا، مرّر كائن JSON بقيم نصية عبر `--values-stdin` (مثل `{"language":"ar","mode":"only"}`).

## أوامر الشرطة المائلة (Slash Commands)

| الأمر | الوصف |
| --- | --- |
| `/translate` / `/translate status` | عرض الحالة واللغة والبروتوكول وإحصائيات الذاكرة المؤقتة |
| `/translate on` / `/translate off` | تفعيل الترجمة أو إيقافها مؤقتًا |
| `/translate only` / `/translate bilingual` | التبديل بين وضع اللغة الأم والوضع ثنائي اللغة |
| `/translate lang <auto\|code\|name>` | تغيير لغة العرض (مثال: `auto`, `ar`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | تفعيل/إيقاف ترجمة خطوات تفكير Claude |
| `/translate format auto\|openai\|anthropic` | تبديل تنسيق بروتوكول API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | ضبط مستوى تفكير نموذج الترجمة |
| `/translate vision on\|off` | تفعيل/إيقاف السياق البصري للصور |
| `/translate settings` | فتح لوحة الإعدادات التفاعلية |
| `/translate test` | اختبار الاتصال وقياس زمن الاستجابة |
| `/translate update` / `check-update` | التحديث من GitHub أو التحقق من وجود إصدار أحدث |

## الترخيص

[MIT](../../LICENSE)
