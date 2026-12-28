# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Biarkan Claude Code berpikir optimal dalam bahasa Inggris sementara Anda berkomunikasi alami dalam Bahasa Indonesia</strong><br />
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
  <strong>Bahasa Indonesia</strong> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate** adalah plugin penerjemah multibahasa asli (native Mod) untuk **Claude Code**: ketik prompt Anda dalam Bahasa Indonesia (atau 16+ bahasa utama lainnya), plugin secara otomatis menerjemahkannya ke bahasa Inggris agar Claude memberikan penalaran dan akurasi kode terbaik, lalu menerjemahkan balasan Claude, **proses berpikir (opsional)**, label langkah alat, dan pertanyaan interaktif `AskUserQuestion` kembali ke Bahasa Indonesia.

## Pratinjau

| Panel Pengaturan Interaktif (`/translate settings`) | Dukungan 16+ Bahasa Utama |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Fitur Utama

- **Mode Bahasa Ibu Mulus (bawaan `only`)**: Anda mengetik dan membaca dalam Bahasa Indonesia, sementara di balik layar Claude bekerja sepenuhnya dalam konteks bahasa Inggris. Setiap pesan dilengkapi tombol cepat untuk melihat teks Inggris yang dikirim atau aslinya, dan dapat beralih ke mode dwibahasa (`bilingual`) kapan saja.
- **Deteksi Bahasa Sistem Otomatis (`auto`) & Menu Terlokalisasi**: secara bawaan mengikuti bahasa OS Anda, dan antarmuka panel pengaturan langsung menyesuaikan dengan bahasa yang dipilih.
- **Sakelar Terjemahan Proses Berpikir (`translateThinking`)**: aktifkan atau matikan melalui `/translate thinking on|off` atau panel pengaturan. Plugin membaca blok `thinking` secara baca-saja **tanpa pernah mengubah tanda tangan kriptografi**, lalu menampilkannya sebagai bagian yang dapat dilipat di atas balasan atau pemanggilan alat.
- **Kompatibel Protokol Ganda (OpenAI & Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): langsung mendukung DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, Ollama lokal, dan endpoint kompatibel OpenAI lainnya.
  - **Anthropic Messages** (`/v1/messages`): mendukung API resmi Anthropic (`x-api-key`) serta relay kompatibel dengan fallback otomatis ke autentikasi `Bearer` saat HTTP 401.
- **Kontrol Tingkat Penalaran (`thinkingEffort`)**: mendukung `disabled` / `default` / `low` / `medium` / `high` / `max`.
- **Terjemahan Berkonteks Gambar (`visionContext`)**: saat melampirkan tangkapan layar bersama pertanyaan, gambar dikirim sebagai konteks visual ke model penerjemah multimodal agar teks UI dan pesan error diterjemahkan akurat (otomatis kembali ke teks saja pada HTTP 400).
- **Optimasi Percakapan & Teks Panjang**: terjemahan paralel per bagian dengan pembaruan progresif, pra-terjemahan saat streaming dengan cache tingkat blok, perlindungan blok kode & log menggunakan placeholder, jendela konteks istilah 4 giliran terakhir, dan perlindungan badai permintaan saat menggulir riwayat.
- **Pembaruan Satu Klik dari GitHub**: mendukung `/translate update`, pemeriksaan pembaruan otomatis, serta hot-reload otomatis lewat `/reload-plugins`.
- **Tanpa Proxy Eksternal**: berjalan di atas Claude Code Native Mod API (`>= v2.1.287`) tanpa mengubah `ANTHROPIC_BASE_URL`.

## Instalasi Cepat

Perintah instalasi akan menambahkan marketplace secara otomatis bila diperlukan. Jika Anda memakai Claude Code `2.1.287`–`2.1.291`, gunakan perintah di dalam sesi di bawah ini.

**Instalasi via CLI (disarankan, Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Instalasi di dalam sesi Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Setelah terpasang, buka sesi baru atau jalankan `/reload-plugins`, lalu verifikasi dengan `/translate status`.

## Konfigurasi

1. **Panel Pengaturan Terminal (disarankan)**: jalankan `/translate settings` untuk mengatur bahasa, penyedia, protokol, tingkat penalaran, dan kunci API, lalu uji koneksi.
2. **Konfigurasi Interaktif dalam Sesi**: jalankan `/plugin configure cc-translate@cc-translate`.
3. **Variabel Lingkungan**: atur `CC_TRANSLATE_API_KEY` atau variabel kunci penyedia (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY`, dll.).

> Catatan: `claude plugin configure cc-translate@cc-translate` di terminal hanya menampilkan pengaturan saat ini. Untuk menyimpan nilai melalui skrip, gunakan `--values-stdin` dengan JSON bernilai string (mis. `{"language":"id","mode":"only"}`).

## Daftar Perintah Slash

| Perintah | Deskripsi |
| --- | --- |
| `/translate` / `/translate status` | Menampilkan status, bahasa, protokol, dan statistik cache |
| `/translate on` / `/translate off` | Mengaktifkan atau menjeda terjemahan |
| `/translate only` / `/translate bilingual` | Beralih antara mode Bahasa Indonesia saja dan dwibahasa |
| `/translate lang <auto\|code\|name>` | Mengganti bahasa target (mis. `auto`, `id`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | Mengaktifkan/mematikan terjemahan proses berpikir Claude |
| `/translate format auto\|openai\|anthropic` | Mengganti format protokol API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Mengatur tingkat penalaran model penerjemah |
| `/translate vision on\|off` | Mengaktifkan/mematikan konteks visual gambar |
| `/translate settings` | Membuka panel pengaturan interaktif |
| `/translate test` | Menguji konektivitas dan latensi |
| `/translate update` / `check-update` | Memperbarui dari GitHub atau memeriksa versi baru |

## Lisensi

[MIT](../../LICENSE)
