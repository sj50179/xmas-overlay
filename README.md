# XmasOverlay

겨울 픽셀아트 눈 마을(눈사람 만들기·눈싸움·썰매·강아지·트리·낮/밤)을 화면 위 원하는 곳에 띄워두는 경량 투명 데스크톱 위젯입니다.

원래는 **Antigravity** 채팅창 위 눈 효과에 맞춰 만들어 보았지만, 만들다 보니 특정 앱에 묶이지 않고 **macOS와 Windows의 어떤 창·에디터·브라우저·바탕화면 위에서도 쓸 수 있는 범용 위젯**이 되었습니다. (Antigravity 플러그인 위젯 모드도 함께 지원합니다.)

![XmasOverlay Preview](assets/preview.png)

---

## 다운로드 및 실행

[GitHub Releases](https://github.com/sj50179/xmas-overlay/releases)에서 OS에 맞는 파일을 내려받아 실행하세요.

| 플랫폼 | 파일 | 비고 |
| --- | --- | --- |
| **macOS** | `XmasOverlay-macOS.zip` | 압축 해제 후 `XmasOverlay.app` 실행 |
| **Windows** | `XmasOverlay-Windows-standalone.zip` | 별도 런타임 없이 `XmasOverlay.exe` 바로 실행 |
| **Windows (경량)** | `XmasOverlay-Windows.zip` | ~1.6 MB ([.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0) 필요) |

> 서명되지 않은 개인 배포 앱이므로 처음 실행 시 OS 보안 경고가 뜰 수 있습니다. (macOS: `우클릭 → 열기` / Windows: `추가 정보 → 실행`)

---

## 조작 방법

- **위치·크기 조절**: 좌측 상단 라벨 드래그로 이동, 우측 하단 모서리 드래그로 화면 전체 너비까지 조절 (`↔️ 화면 최대 너비로 맞추기` 지원)
- **잠금 / 해제 (클릭 투과)**:
  - **잠금**: `🔒 잠금`, 우클릭 메뉴, 또는 **`⌥⌘X`** (macOS) / **`Ctrl+Alt+X`** (Windows)
  - **해제**: 눈 마을 위 **우클릭**, 우측 하단 **`🔓`** 버튼, 또는 단축키
- **종료**: 편집 모드 좌측 상단 **`✕`** 버튼 또는 트레이/메뉴바 **종료**
- **트레이 / 메뉴바**: 눈 강도(`잔잔/보통/폭설`), **낮(`☀️`) / 밤(`🌙`)**, 트리 표시, 이벤트 실행
- **클릭 인터랙션 & 사운드** *(잠금 상태에서도 뒤쪽 창 클릭을 방해하지 않고 동작)*:
  - **눈사람**: 모자 변경 + 징글벨 한 음씩 연주
  - **트리**: 상단 별·전구 반짝임
  - **아이들 / 강아지 / 빈 공간**: 점프·질주·눈송이 투하 및 효과음
- **🎮 미니게임 모드** *(툴바의 `🎮 게임` 버튼, 시작 시 아이들은 잠시 바깥으로 대기)*:
  - **🎯 눈싸움 타깃**: 30초 3단계 웨이브(`FEVER x2` 포함) 동안 날아다니는 타깃을 맞히는 타임어택 (석탄 폭탄 주의)
  - **🛷 썰매 점프**: `3-2-1` 카운트다운 후 달리는 숲 배경을 따라 점프(이단 점프 가능)로 장애물을 넘는 러너
  - **🐾 보물찾기**: 강아지 힌트와 온도 레이더(`❄️`~`✨`)를 따라 40초 안에 보물 6개를 찾는 퀘스트 (`황금 별 +5s`, 오답 시 `-2s`)

---

## Antigravity 플러그인 (MCP App)

Antigravity 내부 패널/채팅에서도 실행할 수 있습니다.

1. 의존성 설치 및 UI 빌드:
   ```bash
   npm install && npm run build
   ```
2. Antigravity 플러그인 폴더에 연결 (재시작 없이 자동 인식):
   - **macOS / Linux**:
     ```bash
     ln -sfn "$(pwd)" ~/.gemini/config/plugins/agy-xmas
     ```
   - **Windows** (`cmd`):
     ```bat
     mklink /D "%USERPROFILE%\.gemini\config\plugins\agy-xmas" "%CD%"
     ```
3. **열기**: 우측 사이드 패널 `+` → **Snow Village**, 좌측 사이드바 **Snow Village**, 또는 채팅에 `"눈 마을 픽셀아트 위젯 열어줘"` 입력

---

## 개발 및 빌드

```bash
npm install
npm run typecheck
npm run build:all   # 아이콘 + UI + macOS XmasOverlay.app + Windows 리소스
npm run build:win   # Windows XmasOverlay.exe 크로스 컴파일
npm run test:mcp    # MCP 서버 스모크 테스트
```

---

## License

[MIT](LICENSE) © sj50179
