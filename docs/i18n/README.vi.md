# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Để Claude Code suy luận tối đa bằng tiếng Anh, còn bạn giao tiếp hoàn toàn tự nhiên bằng tiếng Việt</strong><br />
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
  <strong>Tiếng Việt</strong> ·
  <a href="README.th.md">ไทย</a> ·
  <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.hi.md">हिन्दी</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate** là plugin dịch đa ngôn ngữ gốc (native Mod) dành cho **Claude Code**: bạn nhập câu hỏi bằng tiếng Việt (hoặc hơn 16 ngôn ngữ phổ biến khác), plugin sẽ tự động dịch sang tiếng Anh gửi cho Claude để phát huy tối đa năng lực suy luận và viết mã, đồng thời dịch phản hồi của Claude, **quá trình suy nghĩ (tùy chọn)**, nhãn bước công cụ và hộp thoại `AskUserQuestion` về lại tiếng Việt.

## Xem trước

| Bảng cài đặt tương tác (`/translate settings`) | Hỗ trợ hơn 16 ngôn ngữ chính |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## Tính năng nổi bật

- **Chế độ tiếng mẹ đẻ liền mạch (mặc định `only`)**: bạn gõ tiếng Việt và đọc tiếng Việt, còn Claude xử lý hoàn toàn bằng tiếng Anh bên dưới. Mỗi tin nhắn đều có nút xem nhanh bản tiếng Anh đã gửi hoặc bản gốc, và bạn có thể chuyển sang chế độ song ngữ (`bilingual`) bất cứ lúc nào.
- **Tự động nhận diện ngôn ngữ hệ thống (`auto`) & giao diện bản địa hóa**: mặc định tự động theo ngôn ngữ hệ điều hành, menu và nút bấm trong bảng cài đặt tự động đổi theo ngôn ngữ bạn chọn.
- **Công tắc dịch quá trình suy nghĩ (`translateThinking`)**: bật/tắt bằng `/translate thinking on|off` hoặc trong bảng cài đặt. Plugin chỉ đọc khối `thinking` **mà không bao giờ chỉnh sửa khối đã ký**, hiển thị bản dịch gọn gàng có thể thu gọn phía trên câu trả lời hoặc lời gọi công cụ.
- **Hỗ trợ song song hai giao thức (OpenAI & Anthropic)**:
  - **OpenAI Chat Completions** (`/chat/completions`): dùng ngay với DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, Ollama nội bộ và mọi endpoint tương thích OpenAI.
  - **Anthropic Messages** (`/v1/messages`): hỗ trợ chuẩn API chính thức của Anthropic (`x-api-key`) cùng các relay tương thích với cơ chế tự động thử lại bằng `Bearer` khi gặp lỗi 401.
- **Điều chỉnh mức độ suy luận (`thinkingEffort`)**: hỗ trợ `disabled` / `default` / `low` / `medium` / `high` / `max`.
- **Dịch kèm ngữ cảnh hình ảnh (`visionContext`)**: khi bạn dán ảnh chụp màn hình kèm câu hỏi, ảnh được gửi kèm tới mô hình dịch đa phương thức để dịch chuẩn xác chữ trên giao diện và thông báo lỗi (tự động quay về dịch thuần văn bản nếu mô hình trả về HTTP 400).
- **Tối ưu cho hội thoại và văn bản dài**: chia khối dịch song song với hiển thị tăng dần, dịch trước các đoạn hoàn thành trong lúc stream kết hợp bộ nhớ đệm theo khối, bảo vệ khối mã và log bằng placeholder, duy trì ngữ cảnh thuật ngữ 4 lượt gần nhất và chống bão gọi API khi cuộn lịch sử.
- **Cập nhật một chạm từ GitHub**: hỗ trợ `/translate update`, tự kiểm tra phiên bản mới và tự động hot-reload qua `/reload-plugins`.
- **Không cần proxy ngoài**: chạy trực tiếp trên Claude Code Native Mod API (`>= v2.1.287`), không thay đổi `ANTHROPIC_BASE_URL`.

## Cài đặt nhanh

Lệnh cài đặt sẽ tự thêm marketplace khi cần. Nếu bạn đang dùng Claude Code `2.1.287`–`2.1.291`, hãy dùng lệnh trong phiên làm việc bên dưới.

**Cài qua CLI (khuyên dùng, yêu cầu Claude Code 2.1.292+):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Cài trực tiếp trong phiên Claude Code:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

Sau khi cài đặt, hãy mở phiên mới hoặc chạy `/reload-plugins`, rồi kiểm tra bằng `/translate status`.

## Cấu hình

1. **Bảng cài đặt tương tác trong terminal (khuyên dùng)**: chạy `/translate settings` để chọn ngôn ngữ, nhà cung cấp, giao thức, mức suy luận và API key, sau đó kiểm tra kết nối.
2. **Cấu hình tương tác trong phiên**: chạy `/plugin configure cc-translate@cc-translate`.
3. **Biến môi trường**: đặt `CC_TRANSLATE_API_KEY` hoặc biến key của nhà cung cấp (`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `DASHSCOPE_API_KEY`, v.v.).

> Lưu ý: chạy `claude plugin configure cc-translate@cc-translate` ở terminal chỉ liệt kê cấu hình hiện tại. Để lưu bằng script, hãy dùng `--values-stdin` với JSON chứa giá trị dạng chuỗi (ví dụ `{"language":"vi","mode":"only"}`).

## Danh sách lệnh Slash

| Lệnh | Mô tả |
| --- | --- |
| `/translate` / `/translate status` | Xem trạng thái, ngôn ngữ, giao thức và thống kê cache |
| `/translate on` / `/translate off` | Bật hoặc tạm dừng dịch |
| `/translate only` / `/translate bilingual` | Chuyển đổi chế độ chỉ tiếng Việt / song ngữ |
| `/translate lang <auto\|code\|name>` | Đổi ngôn ngữ mục tiêu (vd: `auto`, `vi`, `zh-Hans`, `ja`, `es`) |
| `/translate thinking on\|off` | Bật/tắt dịch quá trình suy nghĩ của Claude |
| `/translate format auto\|openai\|anthropic` | Chuyển đổi định dạng giao thức API |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | Đặt mức suy luận của mô hình dịch |
| `/translate vision on\|off` | Bật/tắt dịch kèm ngữ cảnh hình ảnh |
| `/translate settings` | Mở bảng cài đặt tương tác |
| `/translate test` | Kiểm tra kết nối và đo độ trễ |
| `/translate update` / `check-update` | Cập nhật từ GitHub hoặc kiểm tra bản mới |

## Giấy phép

[MIT](../../LICENSE)
