# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>ให้ Claude Code คิดวิเคราะห์เต็มศักยภาพด้วยภาษาอังกฤษ ขณะที่คุณสื่อสารด้วยภาษาไทยอย่างเป็นธรรมชาติ</strong><br />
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
  <strong>ไทย</strong> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate** คือปลั๊กอินแปลภาษาแบบเนทีฟสำหรับ **Claude Code**: พิมพ์คำสั่งและคำถามเป็นภาษาไทย (หรือภาษาหลักอื่น ๆ กว่า 16 ภาษา) ปลั๊กอินจะแปลเป็นภาษาอังกฤษส่งให้ Claude โดยอัตโนมัติเพื่อดึงศักยภาพการให้เหตุผลและการเขียนโค้ดสูงสุด แล้วแปลคำตอบของ Claude, **กระบวนการคิด (เปิด/ปิดได้)**, ป้ายขั้นตอนเครื่องมือ และคำถามโต้ตอบ `AskUserQuestion` กลับมาเป็นภาษาไทยให้คุณอ่านอย่างลื่นไหล

## ตัวอย่างหน้าจอ

| แผงตั้งค่าแบบโต้ตอบ (`/translate settings`) | รองรับภาษาหลักทั่วโลกกว่า 16 ภาษา |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## ฟีเจอร์เด่น

- **โหมดภาษาแม่แบบไร้รอยต่อ (ค่าเริ่มต้น `only`)**: พิมพ์ภาษาไทยและอ่านผลลัพธ์เป็นภาษาไทย ขณะที่เบื้องหลัง Claude ทำงานในบริบทภาษาอังกฤษทั้งหมด ทุกข้อความมีปุ่มกดดูข้อความภาษาอังกฤษที่ส่งหรือต้นฉบับได้ทันที และสลับเป็นโหมดสองภาษา (`bilingual`) ได้ตลอดเวลา
- **ตรวจจับภาษาของระบบอัตโนมัติ (`auto`) และเมนูแปลตามภาษา**: ค่าเริ่มต้นจะใช้ภาษาของระบบปฏิบัติการโดยอัตโนมัติ และปรับภาษาของเมนูการตั้งค่าตามภาษาที่คุณเลือก
- **สวิตช์แปลกระบวนการคิด (`translateThinking`)**: เปิด/ปิดได้ผ่าน `/translate thinking on|off` หรือในแผงตั้งค่า ปลั๊กอินจะอ่านบล็อก `thinking` แบบอ่านอย่างเดียว **โดยไม่แก้ไขบล็อกที่มีลายเซ็นดิจิทัล** แล้วแสดงคำแปลแบบพับเก็บได้ด้านบนคำตอบหรือการเรียกเครื่องมือ
- **รองรับสองโปรโตคอลในตัว (OpenAI และ Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): ใช้ได้ทันทีกับ DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, Ollama ในเครื่อง และ API ที่รองรับมาตรฐาน OpenAI
  - **Anthropic Messages** (`/v1/messages`): รองรับ API ทางการของ Anthropic (`x-api-key`) และรีเลย์ที่เข้ากันได้ พร้อมระบบสลับไปใช้ `Bearer` อัตโนมัติเมื่อพบ HTTP 401
- **ควบคุมระดับการคิด (`thinkingEffort`)**: รองรับ `disabled` / `default` / `low` / `medium` / `high` / `max`
- **แปลโดยใช้บริบทจากภาพ (`visionContext`)**: เมื่อแนบภาพหน้าจอพร้อมคำถาม ระบบจะส่งภาพเป็นบริบทให้โมเดลแปลแบบมัลติโมดอลช่วยให้แปลข้อความบนหน้าจอและข้อความ Error ได้แม่นยำ (และสลับกลับเป็นแปลข้อความล้วนอัตโนมัติหากโมเดลตอบ HTTP 400)
- **ปรับแต่งพิเศษสำหรับบทสนทนาและข้อความยาว**: แบ่งแปลคำตอบยาวแบบขนานพร้อมอัปเดตผลทีละส่วน, แปลล่วงหน้าระหว่างสตรีมพร้อมแคชระดับบล็อก, ปกป้องบล็อกโค้ดและล็อกด้วยตัวยึดตำแหน่ง, รักษาบริบทคำศัพท์ 4 รอบล่าสุด และป้องกันการยิง API ซ้ำขณะเลื่อนดูประวัติ
- **อัปเดตจาก GitHub ในคำสั่งเดียว**: รองรับ `/translate update`, ตรวจสอบเวอร์ชันใหม่อัตโนมัติ และรีโหลดปลั๊กอินทันทีผ่าน `/reload-plugins`
- **ไม่ต้องตั้งพร็อกซีภายนอก**: ทำงานบน Claude Code Native Mod API (`>= v2.1.287`) โดยไม่แตะต้อง `ANTHROPIC_BASE_URL`

## การติดตั้งอย่างรวดเร็ว

คำสั่งติดตั้งจะเพิ่ม marketplace ให้อัตโนมัติหากยังไม่มี หากคุณใช้ Claude Code เวอร์ชัน `2.1.287`–`2.1.291` ให้ใช้คำสั่งภายในเซสชันด้านล่าง

**ติดตั้งผ่าน CLI (แนะนำ, ต้องใช้ Claude Code 2.1.292 ขึ้นไป):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**ติดตั้งภายในเซสชัน Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

หลังติดตั้ง ให้เปิดเซสชันใหม่หรือรัน `/reload-plugins` แล้วตรวจสอบด้วย `/translate status`

## การตั้งค่า

1. **แผงตั้งค่าในเทอร์มินัล (แนะนำ)**: รัน `/translate settings` เพื่อตั้งค่าภาษา ผู้ให้บริการ โปรโตคอล ระดับการคิด และ API key แล้วกดทดสอบการเชื่อมต่อ
2. **ตั้งค่าแบบโต้ตอบในเซสชัน**: รัน `/plugin configure cc-translate@cc-translate`
3. **ตัวแปรสภาพแวดล้อม**: ตั้งค่า `CC_TRANSLATE_API_KEY` หรือคีย์ของผู้ให้บริการ (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY` ฯลฯ)

> หมายเหตุ: การรัน `claude plugin configure cc-translate@cc-translate` บนเทอร์มินัลจะแสดงเฉพาะค่าปัจจุบัน หากต้องการบันทึกผ่านสคริปต์ ให้ส่ง JSON ที่มีค่าเป็นสตริงผ่าน `--values-stdin` (เช่น `{"language":"th","mode":"only"}`)

## คำสั่ง Slash ทั้งหมด

| คำสั่ง | คำอธิบาย |
| --- | --- |
| `/translate` / `/translate status` | แสดงสถานะ ภาษา โปรโตคอล และสถิติแคช |
| `/translate on` / `/translate off` | เปิดใช้งานหรือหยุดแปลชั่วคราว |
| `/translate only` / `/translate bilingual` | สลับระหว่างโหมดภาษาไทยล้วนกับโหมดสองภาษา |
| `/translate lang <auto\|code\|name>` | เปลี่ยนภาษาเป้าหมาย (เช่น `auto`, `th`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | เปิด/ปิดการแปลกระบวนการคิดของ Claude |
| `/translate format auto\|openai\|anthropic` | สลับรูปแบบโปรโตคอล API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | ตั้งค่าระดับการคิดของโมเดลแปลภาษา |
| `/translate vision on\|off` | เปิด/ปิดบริบทภาพประกอบการแปล |
| `/translate settings` | เปิดแผงตั้งค่าแบบโต้ตอบ |
| `/translate test` | ทดสอบการเชื่อมต่อและวัดเวลาตอบสนอง |
| `/translate update` / `check-update` | อัปเดตจาก GitHub หรือตรวจสอบเวอร์ชันใหม่ |

## สัญญาอนุญาต

[MIT](../../LICENSE)
