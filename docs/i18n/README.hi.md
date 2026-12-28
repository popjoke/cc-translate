# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Claude Code को अंग्रेज़ी में पूरी क्षमता से सोचने दें, और आप सहजता से हिंदी में संवाद करें</strong><br />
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
  <a href="README.it.md">Italiano</a> ·
  <a href="README.vi.md">Tiếng Việt</a> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <strong>हिन्दी</strong> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate**, **Claude Code** के लिए एक नेटिव बहुभाषी अनुवाद प्लगइन है: आप अपने प्रॉम्प्ट हिंदी (या 16+ प्रमुख भाषाओं में से किसी भी भाषा) में लिखें, प्लगइन उन्हें स्वतः अंग्रेज़ी में अनुवाद कर Claude को भेजता है ताकि उसकी सर्वश्रेष्ठ तर्क और कोडिंग क्षमता का लाभ मिले, और फिर Claude के उत्तर, **सोचने की प्रक्रिया (वैकल्पिक टॉगल)**, टूल चरण लेबल और इंटरैक्टिव `AskUserQuestion` प्रश्नों को वापस हिंदी में दिखाता है।

## पूर्वावलोकन

| इंटरैक्टिव सेटिंग्स पैनल (`/translate settings`) | 16+ प्रमुख भाषाओं का समर्थन |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## मुख्य विशेषताएँ

- **सहज मातृभाषा मोड (डिफ़ॉल्ट `only`)**: आप हिंदी में टाइप करते हैं और हिंदी में पढ़ते हैं, जबकि पर्दे के पीछे Claude पूरी तरह अंग्रेज़ी संदर्भ में काम करता है। हर संदेश के नीचे भेजी गई या मूल अंग्रेज़ी देखने का त्वरित बटन रहता है, और आप कभी भी द्विभाषी मोड (`bilingual`) पर स्विच कर सकते हैं।
- **स्वतः सिस्टम भाषा पहचान (`auto`) और स्थानीयकृत मेनू**: डिफ़ॉल्ट रूप से ऑपरेटिंग सिस्टम की भाषा का अनुसरण करता है, और चुनी गई भाषा के अनुसार सेटिंग्स मेनू तुरंत बदल जाता है।
- **थॉट प्रोसेस अनुवाद टॉगल (`translateThinking`)**: `/translate thinking on|off` या सेटिंग्स पैनल से चालू/बंद करें। प्लगइन केवल पढ़ने के लिए `thinking` ब्लॉक पढ़ता है और **हस्ताक्षरित थिंकिंग ब्लॉक में कभी कोई बदलाव नहीं करता**, तथा अनुवाद को उत्तर या टूल कॉल के ऊपर फोल्ड किए जा सकने वाले हिस्से में दिखाता है।
- **डुअल-प्रोटोकॉल नेटिव समर्थन (OpenAI और Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, लोकल Ollama और किसी भी OpenAI-संगत एंडपॉइंट के लिए तुरंत तैयार।
  - **Anthropic Messages** (`/v1/messages`): आधिकारिक Anthropic API (`x-api-key`) और संगत रिले के लिए पूर्ण समर्थन, HTTP 401 पर स्वतः `Bearer` प्रमाणीकरण के साथ पुनः प्रयास।
- **थिंकिंग लेवल नियंत्रण (`thinkingEffort`)**: `disabled` / `default` / `low` / `medium` / `high` / `max` का समर्थन।
- **इमेज कॉन्टेक्स्ट सहायता (`visionContext`)**: स्क्रीनशॉट के साथ सवाल पूछने पर, चित्र को मल्टीमॉडल अनुवाद मॉडल को दृश्य संदर्भ के रूप में भेजा जाता है ताकि UI टेक्स्ट और त्रुटि संदेश सटीक रूप से अनुवादित हों (HTTP 400 पर स्वतः टेक्स्ट-ओनली फ़ॉलबैक)।
- **लंबे संवादों और लंबे टेक्स्ट के लिए अनुकूलित**: लंबे उत्तरों का समानांतर ब्लॉक अनुवाद व क्रमिक रेंडरिंग, स्ट्रीमिंग के दौरान पूर्व-अनुवाद और ब्लॉक कैशिंग, कोड ब्लॉक व लॉग का प्लेसहोल्डर संरक्षण, पिछले 4 टर्न की शब्दावली मेमोरी, और स्क्रॉल करते समय API स्टॉर्म से सुरक्षा।
- **GitHub से वन-क्लिक अपडेट**: `/translate update` और स्वतः अपडेट जांच, अपडेट के बाद `/reload-plugins` द्वारा तुरंत हॉट-रीलोड।
- **कोई बाहरी प्रॉक्सी नहीं**: Claude Code Native Mod API (`>= v2.1.287`) पर चलता है और `ANTHROPIC_BASE_URL` को नहीं बदलता।

## त्वरित इंस्टॉलेशन

इंस्टॉल कमांड आवश्यकता पड़ने पर मार्केटप्लेस स्वतः जोड़ देता है। यदि आप Claude Code `2.1.287`–`2.1.291` उपयोग कर रहे हैं, तो नीचे दिए गए इन-सेशन कमांड का उपयोग करें।

**CLI से इंस्टॉल करें (अनुशंसित, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Claude Code सेशन के अंदर इंस्टॉल करें:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

इंस्टॉलेशन के बाद नया सेशन खोलें या `/reload-plugins` चलाएँ, फिर `/translate status` से जाँच करें।

## कॉन्फ़िगरेशन

1. **टर्मिनल सेटिंग्स पैनल (अनुशंसित)**: `/translate settings` चलाएँ और भाषा, प्रदाता, प्रोटोकॉल, थिंकिंग स्तर व API कुंजी सेट करके कनेक्शन जाँचें।
2. **इन-सेशन इंटरैक्टिव कॉन्फ़िगरेशन**: `/plugin configure cc-translate@cc-translate` चलाएँ।
3. **पर्यावरण चर (Environment Variables)**: `CC_TRANSLATE_API_KEY` या प्रदाता की कुंजी (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY`, आदि) सेट करें।

> नोट: टर्मिनल में `claude plugin configure cc-translate@cc-translate` केवल वर्तमान सेटिंग्स सूचीबद्ध करता है। स्क्रिप्ट से मान सहेजने के लिए `--values-stdin` के साथ स्ट्रिंग मानों वाला JSON पास करें (जैसे `{"language":"hi","mode":"only"}`)।

## स्लैश कमांड्स

| कमांड | विवरण |
| --- | --- |
| `/translate` / `/translate status` | स्थिति, भाषा, प्रोटोकॉल और कैश आँकड़े देखें |
| `/translate on` / `/translate off` | अनुवाद चालू या अस्थायी रूप से बंद करें |
| `/translate only` / `/translate bilingual` | केवल हिंदी और द्विभाषी मोड के बीच स्विच करें |
| `/translate lang <auto\|code\|name>` | लक्ष्य भाषा बदलें (उदा. `auto`, `hi`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | Claude की सोचने की प्रक्रिया का अनुवाद चालू/बंद करें |
| `/translate format auto\|openai\|anthropic` | API प्रोटोकॉल प्रारूप बदलें |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | अनुवाद मॉडल का थिंकिंग स्तर सेट करें |
| `/translate vision on\|off` | इमेज कॉन्टेक्स्ट अनुवाद चालू/बंद करें |
| `/translate settings` | इंटरैक्टिव सेटिंग्स पैनल खोलें |
| `/translate test` | कनेक्शन और विलंबता (latency) की जाँच करें |
| `/translate update` / `check-update` | GitHub से अपडेट करें या नया संस्करण जाँचें |

## लाइसेंस

[MIT](../../LICENSE)
