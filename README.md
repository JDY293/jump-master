# Jump Master (v0.3)

안드로이드 모바일 환경(Android Chrome)과 무료 배포(GitHub Pages)에 맞춰 새로 제작한 2D 수직 점프 아케이드 게임입니다.

## 폴더 구조

```
Jump_Master/
├── index.html
├── game.js
├── style.css
├── manifest.json
├── assets/
│   ├── jelly_character.svg
│   ├── platform_pastel.svg
│   └── background_sky.svg
└── README.md
```

> 참고: 실제 게임 렌더링은 외부 이미지 로딩 실패를 방지하기 위해 Phaser 3 내장 절차적 텍스처(Canvas)로 즉시 생성합니다. Phaser 3 엔진은 무료 CDN을 사용하므로 최초 실행 시 인터넷 연결이 필요합니다.

## Acode(안드로이드)에서 실행하는 방법

1. `Jump_Master_MVP_v03.zip` 압축을 풉니다.
2. **Acode** 앱을 실행하고 `Jump_Master` 폴더를 엽니다.
3. `index.html`을 연 뒤 우측 상단의 재생(▶) 버튼으로 미리보기를 실행합니다.

## 모바일 Chrome 테스트 방법

1. 게임 시작 버튼을 눌렀을 때 젤리 캐릭터와 파스텔 발판이 바로 보이는지 확인합니다.
2. 화면 왼쪽/오른쪽을 길게 터치해 이동하고, 손을 떼면 멈추는지 확인합니다.
3. 화면 좌우 끝을 벗어나면 반대편으로 자연스럽게 등장하는지 확인합니다.
4. 아래로 떨어졌을 때 게임 오버 화면과 최종 점수·최고 기록이 표시되고, `다시 시작` 버튼으로 정상 초기화되는지 확인합니다.

## GitHub 저장 및 GitHub Pages 배포 방법 (무료)

1. GitHub 앱 또는 모바일 브라우저에서 새 저장소(Repository)를 생성합니다. (예: `jump-master`)
2. 저장소 안에 `Jump_Master` 폴더 내부의 모든 파일(`index.html`, `game.js`, `style.css`, `manifest.json`, `assets/`, `README.md`)을 업로드합니다.
3. 저장소의 **Settings → Pages** 메뉴로 이동합니다.
4. **Source**를 `Deploy from a branch`, **Branch**를 `main` / `(root)`로 선택하고 **Save**를 누릅니다.
5. 1~2분 후 표시되는 `https://<아이디>.github.io/jump-master/` 주소로 접속해 Android Chrome에서 플레이합니다.
