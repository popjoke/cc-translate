# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Claude Code tam performansla İngilizce düşünsün, siz Türkçe ile doğal şekilde iletişim kurun</strong><br />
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
  <a href="README.hi.md">हिन्दी</a> ·
  <strong>Türkçe</strong>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate**, **Claude Code** için yerel (native Mod) çok dilli çeviri eklentisidir: istemlerinizi Türkçe (veya desteklenen 16+ ana dilden biriyle) yazın; eklenti, Claude'un en yüksek akıl yürütme ve kodlama doğruluğundan yararlanmak için istemi otomatik olarak İngilizceye çevirir ve Claude'un yanıtlarını, **düşünme sürecini (isteğe bağlı)**, araç adım etiketlerini ve etkileşimli `AskUserQuestion` sorularını Türkçeye çevirerek gösterir.

## Önizleme

| Etkileşimli Ayarlar Paneli (`/translate settings`) | 16+ Ana Dil Desteği |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Temel Özellikler

- **Kesintisiz Ana Dil Modu (varsayılan `only`)**: Türkçe yazıp Türkçe okuyun; arka planda Claude tamamen İngilizce bağlam içinde çalışır. Her mesajın altında gönderilen veya orijinal İngilizce metni tek tıkla inceleme düğmesi bulunur ve istediğiniz zaman çift dilli moda (`bilingual`) geçebilirsiniz.
- **Otomatik Sistem Dili (`auto`) ve Yerelleştirilmiş Menü**: varsayılan olarak işletim sistemi dilini otomatik algılar ve ayarlar panelindeki menü dilini seçtiğiniz dile göre uyarlar.
- **Düşünme Süreci Çevirisi (`translateThinking`)**: `/translate thinking on|off` veya ayarlar panelinden açıp kapatabilirsiniz. Eklenti, imzalı `thinking` bloklarını **asla değiştirmeden** salt okunur biçimde çevirir ve yanıtın ya da araç çağrısının üzerinde daraltılabilir bir bölümde gösterir.
- **Çift Protokol Yerel Desteği (OpenAI ve Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, yerel Ollama ve tüm OpenAI uyumlu uç noktalarla kutudan çıktığı gibi çalışır.
  - **Anthropic Messages** (`/v1/messages`): resmi Anthropic API (`x-api-key`) ve uyumlu aktarıcılar için yerel destek; HTTP 401 durumunda otomatik `Bearer` kimlik doğrulaması ile yeniden dener.
- **Düşünme Seviyesi Kontrolü (`thinkingEffort`)**: `disabled` / `default` / `low` / `medium` / `high` / `max` seçeneklerini destekler.
- **Görsel Bağlamlı Çeviri (`visionContext`)**: ekran görüntüsü eklediğinizde, görseller arayüz metinlerinin ve hata mesajlarının doğru çevrilmesi için çok modlu çeviri modeline görsel bağlam olarak iletilir (HTTP 400 durumunda otomatik salt metin geri dönüşü).
- **Uzun Sohbet ve Uzun Metin Optimizasyonu**: uzun yanıtlar için paralel parça çevirisi ve aşamalı görüntüleme, akış sırasında ön çeviri ve blok önbellekleme, kod blokları ile günlükler için yer tutucu koruması, son 4 tur terminoloji belleği ve kaydırma sırasında istek fırtınası koruması.
- **GitHub'dan Tek Tıkla Güncelleme**: `/translate update`, otomatik sürüm kontrolü ve güncelleme sonrası `/reload-plugins` ile anında yeniden yükleme.
- **Harici Proxy Gerektirmez**: Claude Code Native Mod API (`>= v2.1.287`) üzerinde çalışır, `ANTHROPIC_BASE_URL` değişkenine dokunmaz.

## Hızlı Kurulum

Kurulum komutu gerektiğinde marketplace kaynağını otomatik olarak ekler. Claude Code `2.1.287`–`2.1.291` kullanıyorsanız aşağıdaki oturum içi komutu çalıştırın.

**CLI ile kurulum (önerilen, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Claude Code oturumu içinde kurulum:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Kurulumdan sonra yeni bir oturum açın veya `/reload-plugins` çalıştırın ve `/translate status` ile doğrulayın.

## Yapılandırma

1. **Terminal Ayarlar Paneli (önerilen)**: `/translate settings` komutunu çalıştırarak dil, sağlayıcı, protokol, düşünme seviyesi ve API anahtarını ayarlayın ve bağlantıyı test edin.
2. **Oturum İçi Etkileşimli Yapılandırma**: `/plugin configure cc-translate@cc-translate` komutunu çalıştırın.
3. **Ortam Değişkenleri**: `CC_TRANSLATE_API_KEY` veya sağlayıcı anahtarını (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY` vb.) tanımlayın.

> Not: Terminalde `claude plugin configure cc-translate@cc-translate` yalnızca mevcut ayarları listeler. Betik üzerinden değer kaydetmek için `--values-stdin` ile metin değerleri içeren JSON geçin (örn. `{"language":"tr","mode":"only"}`).

## Slash Komutları

| Komut | Açıklama |
| --- | --- |
| `/translate` / `/translate status` | Durum, dil, protokol ve önbellek istatistiklerini göster |
| `/translate on` / `/translate off` | Çeviriyi etkinleştir veya geçici olarak duraklat |
| `/translate only` / `/translate bilingual` | Yalnızca Türkçe ve çift dilli mod arasında geçiş yap |
| `/translate lang <auto\|code\|name>` | Hedef dili değiştir (örn. `auto`, `tr`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | Claude'un düşünme süreci çevirisini aç/kapat |
| `/translate format auto\|openai\|anthropic` | API protokol biçimini değiştir |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Çeviri modelinin düşünme seviyesini ayarla |
| `/translate vision on\|off` | Görsel bağlamlı çeviriyi aç/kapat |
| `/translate settings` | Etkileşimli ayarlar panelini aç |
| `/translate test` | Bağlantıyı ve gecikmeyi test et |
| `/translate update` / `check-update` | GitHub'dan güncelle veya yeni sürümü kontrol et |

## Lisans

[MIT](../../LICENSE)
