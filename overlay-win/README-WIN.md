# XmasOverlay (Windows 투명 오버레이)

원래 Antigravity 채팅창 위에 얹어 보려고 시작했지만, 어떤 창·에디터·바탕화면 위에서도 자유롭게 사용할 수 있는 범용 Windows 10 / 11용 경량 네이티브 **C# (WPF + WebView2)** 투명 오버레이입니다.

## 바로 실행하기

빌드된 실행 파일: `dist\win-x64\XmasOverlay.exe` (~1.6 MB)

- 대상 Windows PC에 [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0)과 Microsoft Edge WebView2 런타임(Windows 11 기본 내장)이 있으면 바로 실행됩니다.
- .NET 런타임 없는 PC용 단독 실행 파일이 필요하면 `build-win.bat standalone` 또는 macOS에서 `node scripts/build-win.mjs --standalone`을 실행하세요.

## Windows PC에서 직접 빌드하기

```bat
cd overlay-win
build-win.bat
```

## 조작 방법

- **위치 이동 / 크기 조절**: 좌측 상단 라벨 드래그로 이동, 우측 하단 모서리로 화면 전체 너비까지 크기 조절 (`↔️ 화면 최대 너비로 맞추기` 지원)
- **잠금 (클릭 투과)**: `🔒 잠금` 버튼, 우클릭 메뉴, 또는 **`Ctrl + Alt + X`**
- **잠금 해제**: 눈 마을 영역 위에서 **마우스 오른쪽 버튼 클릭**, 우측 하단 **`🔓` 버튼 클릭**, 또는 **`Ctrl + Alt + X`**
- **잠금 상태에서도 클릭 반응 & 사운드**: 잠겨 있어도 뒤쪽 창 클릭을 방해하지 않으면서 눈사람(징글벨)·트리(별빛)·강아지(멍멍)·주민(푝!)·눈송이 반응이 재생됩니다.
- **종료**: 편집 모드 왼쪽 위 **`✕`** 버튼 또는 트레이 메뉴 **종료**
- **시스템 트레이 아이콘**: 좌클릭으로 잠금 전환, 우클릭으로 이벤트(눈사람·눈싸움·썰매·강아지), 눈 강도, 낮/밤, 트리 표시, Antigravity 활성 시에만 표시(선택) 등 제어 가능
