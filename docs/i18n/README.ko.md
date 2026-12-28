# CC Translate — Multilingual Bridge for Claude Code

<p align="center">
  <strong>Claude Code는 영어로 최상의 추론을 수행하고, 사용자는 한국어로 자연스럽게 대화하세요</strong><br />
  <sub>Write &amp; read in 16+ native languages while Claude reasons in pure English · OpenAI &amp; Anthropic Dual-Protocol Plugin</sub>
</p>

<p align="center">
  <a href="../../README.md#简体中文">简体中文</a> ·
  <a href="README.zh-Hant.md">繁體中文</a> ·
  <a href="../../README.md#english">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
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
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="../../assets/demo-seamless.png" alt="CC Translate Demo" width="960" />
</p>

---

**CC Translate**는 **Claude Code**용 네이티브 다국어 번역 플러그인입니다. 한국어(또는 16개 이상의 주요 언어)로 질문하면 내부적으로 영어로 번역해 Claude에 전달하고, Claude의 영어 답변·**사고 과정(선택 토글)**·도구 실행 라벨·`AskUserQuestion` 대화상자를 자연스러운 한국어로 다시 번역해 보여줍니다.

## 미리보기

| 대화형 설정 패널 (`/translate settings`) | 16개 이상 주요 언어 지원 |
| :---: | :---: |
| <img src="../../assets/demo-settings.png" alt="Settings Panel" width="470" /> | <img src="../../assets/demo-multilingual.png" alt="Multilingual Showcase" width="470" /> |

## 주요 기능

- **한국어 전용 심리스 모드 (기본 `only`)**: 평소처럼 한국어로 입력하고 한국어 답변을 읽으면서 Claude는 영어 컨텍스트로 추론합니다. 각 메시지 아래 `[전송된 영어 보기]` / `[영어 원문 보기]` 버튼으로 언제든 원문을 확인할 수 있으며, 이중 언어 모드(`bilingual`) 전환도 지원합니다.
- **시스템 언어 자동 감지 (`auto`) 및 메뉴 현지화**: 기본적으로 시스템 로캘을 따라가며, 선택한 언어에 맞춰 설정 메뉴와 버튼이 즉시 한국어로 표시됩니다.
- **사고 과정 번역 토글 (`translateThinking`)**: `/translate thinking on|off` 또는 설정 패널에서 켜고 끌 수 있습니다. 서명된 원본 사고 블록을 변경하지 않고 안전하게 관찰하여 접기/펼치기가 가능한 `∴ 사고 과정 번역`으로 표시합니다.
- **OpenAI & Anthropic 듀얼 프로토콜 지원**: OpenAI Chat Completions(`/chat/completions` — DeepSeek, Qwen, Zhipu GLM, OpenAI, OpenRouter, Ollama)과 Anthropic Messages(`/v1/messages` — 공식 `x-api-key` 및 서드파티 `Bearer` 자동 재시도)를 모두 지원합니다.
- **추론 강도 조절 (`thinkingEffort`)**: `disabled` / `default` / `low` / `medium` / `high` / `max` 설정 가능.
- **이미지 컨텍스트 보조 번역 (`visionContext`)**: 스크린샷이 첨부된 프롬프트에서 이미지를 번역 모델의 시각 컨텍스트로 함께 전달해 UI 텍스트와 오류를 정확히 영어로 번역합니다(비전 미지원 모델 400 응답 시 텍스트 전용으로 자동 폴백).
- **긴 대화 및 장문 응답 최적화**: 청크 병렬 번역과 점진적 렌더링, 스트리밍 선행 단락 사전 번역 및 블록 캐시, 코드 블록 플레이스홀더 보호, 최근 4턴 슬라이딩 용어 컨텍스트, 화면 밖 기록 API 폭주 방지.
- **GitHub 원클릭 업데이트**: `/translate update` 및 자동 업데이트 알림으로 GitHub에서 즉시 최신 버전을 받아 핫 리로드합니다.
- **외부 프록시 불필요**: Claude Code 네이티브 Mod API(`>= v2.1.287`) 기반이며 `ANTHROPIC_BASE_URL`을 건드리지 않습니다.

## 빠른 설치

설치 명령은 필요 시 마켓플레이스를 자동 추가합니다. Claude Code `2.1.287–2.1.291` 사용자는 아래 세션 내 명령을 사용해 주세요.

**CLI 설치 (권장, Claude Code 2.1.292 이상):**

```bash
claude plugin install cc-translate --marketplace popjoke/cc-translate
```

**Claude Code 세션 내 설치:**

```text
/plugin install cc-translate --marketplace popjoke/cc-translate
```

설치 후 새 Claude Code 세션을 열거나 `/reload-plugins`를 실행한 뒤 `/translate status`로 정상 로드를 확인하세요.

## 설정 방법

1. **터미널 설정 패널 (권장)**: `/translate settings`를 실행해 언어, 프리셋, 프로토콜, 추론 강도, API 키를 설정하고 **연결 테스트**를 클릭하세요.
2. **세션 내 대화형 설정**: `/plugin configure cc-translate@cc-translate` 실행.
3. **환경 변수**: `CC_TRANSLATE_API_KEY` 또는 프로바이더별 환경 변수(`DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` 등) 설정.

> 터미널에서 `claude plugin configure cc-translate@cc-translate`를 실행하면 옵션 목록만 출력됩니다. 스크립트로 저장하려면 `--values-stdin`을 붙이고 문자열 값 JSON(예: `{"language":"ko","mode":"only"}`)을 파이프하세요.

## 슬래시 명령어

| 명령어 | 설명 |
| --- | --- |
| `/translate` / `/translate status` | 현재 모드, 언어, 프로토콜, 캐시 통계 확인 |
| `/translate on` / `/translate off` | 번역 켜기 / 끄기 |
| `/translate only` / `/translate bilingual` | 한국어만 모드 / 이중 언어 모드 |
| `/translate lang <auto\|code\|name>` | 대상 언어 변경 (`auto`, `ko`, `zh-Hans`, `ja`, `es` 등) |
| `/translate thinking on\|off` | Claude 사고 과정 번역 켜기 / 끄기 |
| `/translate format auto\|openai\|anthropic` | API 프로토콜 전환 |
| `/translate effort disabled\|default\|low\|medium\|high\|max` | 번역 모델 추론 강도 설정 |
| `/translate vision on\|off` | 이미지 컨텍스트 보조 번역 켜기 / 끄기 |
| `/translate settings` | 설정 패널 열기 |
| `/translate test` | 번역 API 연결 및 지연 시간 테스트 |
| `/translate update` / `check-update` | GitHub에서 업데이트 및 리로드 / 새 버전 확인 |

## 라이선스

[MIT](../../LICENSE)
