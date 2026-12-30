# Photo Guide

사진을 찍을 때 구도를 실시간으로 알려 주는 아이폰 카메라 앱. 인물, 실내, 카페, 자연, 도시와 이들이 섞인 장면을 스스로 알아보고 폰을 어디로 얼마나 움직이면 좋을지 화살표로 보여 준다.
영상과 사진은 폰 밖으로 나가지 않는다. 앱에는 인터넷에 접속하는 코드가 없다.

- 개발 규칙과 구조: [CLAUDE.md](CLAUDE.md)
- 진행 상황과 남은 일: [HANDOVER.md](HANDOVER.md)
- 조언의 출처: [docs/advice-sources.md](docs/advice-sources.md)

## 개발 환경

맥은 없어도 된다. 앱 빌드는 GitHub의 클라우드 맥이 한다.

| 필요한 것 | 쓰는 곳 | 필수 |
| --- | --- | --- |
| [Git](https://git-scm.com/downloads/win) | 코드 받기와 올리기 | 예 |
| [Node.js](https://nodejs.org) 22 이상 | 구도 판단 코드 묶기와 검사 | 예 |
| [GitHub CLI](https://cli.github.com) | 빌드 결과 보기, 설치 파일 받기 | 권장 |
| iTunes와 iCloud (애플 웹사이트에서 받은 것), [Sideloadly](https://sideloadly.io) | 아이폰에 설치 | 설치할 때 |
| Python 3, Playwright | 예시 그림과 아이콘 다시 만들기 | 필요할 때 |
| 맥, Xcode 26 이상, XcodeGen | 맥에서 직접 빌드 | 아니요 |

```bash
git clone https://github.com/kkjh9813-png/Photo-Guide.git
cd Photo-Guide
```

앱에 넣는 외부 라이브러리는 없다. `npm install`도 필요 없다.

## 환경변수

**없다.** API 키, 비밀번호, 서버 주소를 쓰지 않는다. GitHub Actions에 등록할 비밀값도 없다.

## 테스트

```bash
npx --yes esbuild@0.25.0 brain/main.js --bundle --format=iife --charset=utf8 --target=es2020 --outfile=App/Resources/brain.js
node --test tests/*.mjs
```

GitHub에 올리면 다음을 자동으로 확인한다.

1. 구도 판단 검사 133개
2. 아이폰용 빌드와 설치 파일(IPA) 만들기
3. 가상 아이폰 17에서 앱을 켜 화면 배치, 안내 돌리기, 비율, 배경 흐림, 사진 보관, 여러 장 고르기, 인식 점검
4. 맥에서 사람 관절과 얼굴 인식 결과 출력

카메라 촬영, 초점, 줌, 카메라 컨트롤 버튼, 기울기는 실제 아이폰에서만 확인할 수 있다.

## 빌드

코드를 올려도 자동으로 빌드하지 않는다. 필요할 때 저장소의 **Actions > Build iPhone app > Run workflow**에서 브랜치와 맥을 고르고 초록 버튼을 누른다. 새로 누르면 앞서 돌거나 기다리던 빌드는 취소된다.

| 맥 | Xcode | 언제 고르나 |
| --- | --- | --- |
| `macos-26` | 26(기본) | 평소. 애플 칩이라 약 6분 |
| `macos-15` | 26.3 | `macos-26`에 자리가 없을 때. 애플 칩 |
| `macos-26-intel` | 26(기본) | 애플 칩에 모두 자리가 없을 때. 느리다 |
| `macos-15-intel` | 26.3 | 위의 셋이 모두 안 될 때. 느리다 |

공개 저장소에서는 이 표준 러너가 무료다. 이름에 `large`나 `xlarge`가 붙은 러너는 유료라 쓰지 않는다. 저장소를 비공개로 되돌리면 무료 한도가 다시 적용된다.

설치 파일은 **Actions > 원하는 빌드 > Artifacts > PhotoGuide-ipa**에서 받아 압축을 푼다. **1일 뒤 사라지므로** 빌드한 날 받는다. 사라졌으면 다시 빌드한다. GitHub CLI로는 `gh run download -n PhotoGuide-ipa`로 받는다.

맥에서 직접 빌드하려면 위 테스트의 첫 줄로 코드를 묶은 뒤 `xcodegen generate`를 실행하고 `PhotoGuide.xcodeproj`를 연다. 이 방법은 아직 해보지 않았다(미확인).

## 앱 실행과 설치 (윈도우)

1. 애플 웹사이트에서 iTunes와 iCloud를 설치한다. Microsoft Store에서 받은 것은 먼저 지운다.
2. [sideloadly.io](https://sideloadly.io)에서 Sideloadly를 설치한다.
3. 아이폰을 케이블로 연결하고 "이 컴퓨터를 신뢰"를 누른다.
4. Sideloadly에 `PhotoGuide.ipa`를 넣고 Apple 계정을 입력한다. 자동 갱신을 켜고 Start를 누른다.
5. 아이폰 설정 > 개인정보 보호 및 보안 > 개발자 모드를 켜고 다시 시작한다.
6. 설정 > 일반 > VPN 및 기기 관리에서 내 Apple 계정을 신뢰한다.

무료 Apple 계정으로 설치한 앱은 7일마다 다시 서명해야 한다. PC가 켜져 있고 아이폰이 케이블이나 같은 와이파이로 연결되면 Sideloadly가 자동으로 갱신한다.

## 업데이트와 배포

1. 브랜치에서 고치고 GitHub에 올려 빌드가 성공하는지 본다.
2. `main`에 합친다.
3. 새 `PhotoGuide.ipa`를 받아 Sideloadly로 **같은 Apple 계정**에 덮어 설치한다. 앱을 지우지 않으면 사진이 남는다.
4. 폰에서 확인되면 버전 태그를 붙인다. 방법은 [HANDOVER.md](HANDOVER.md)의 "버전 관리"에 있다.

웹 앱(`web/`)은 별도다. 폴더를 Netlify의 Deploys 화면에 끌어다 놓아 올린다. 자세한 것은 [web/README.md](web/README.md)에 있다.

## 고칠 때 보는 표

| 바꾸고 싶은 것 | 파일 |
| --- | --- |
| 줌 버튼, 최대 배율, 살펴보는 간격 | `App/Config.swift` |
| 카메라, 초점, 밝기, 촬영, 카메라 컨트롤 버튼의 줌 | `App/Camera/Camera.swift` |
| 인물사진 배경 흐림, 비율대로 자르기 | `App/Camera/Develop.swift`, 비율은 `Ratio.swift` |
| 왼쪽 위 설정 메뉴 (격자, 구도 안내, 인물사진, 플래시, 비율) | `App/Screen/QuickMenu.swift` |
| 연속 촬영 간격과 최대 장수 | `App/Config.swift`의 `burst…` |
| 화면 배치, 폰을 돌릴 때 안내 돌리기, 손동작, 버튼으로 촬영 | `App/Screen/CameraController.swift` |
| 줌 줄, 안내 문구 모양, 초점 네모, 셔터, 예시 카드 | `App/Screen/` 의 각 파일 |
| 사진 보관, 사진 앱에 저장 | `App/Album/AlbumStore.swift` |
| 갤러리와 함께 지우기, 사진 권한 | `App/Album/Gallery.swift`, 권한 문구는 `project.yml` |
| 찍은 사진 화면(바둑판, 한 장 보기, 구도 제안) | `App/Album/AlbumController.swift`, 바둑판은 `PhotoGrid.swift` |
| 사진 보기 화면, 삭제, Claude에 묻기 | `App/Album/AlbumController.swift` |
| 사람과 물건 찾기 | `App/Guide/Eyes.swift` |
| 인물·카페·풍경·건물·일반 안내 규칙과 문구 | `brain/guide/` 의 각 파일 |
| 역광, 어두움, 흔들림, 얼굴 그늘, 눈 감음 기준과 문구 | `brain/guide/light.js` |
| 흔하지 않은 구도 76가지 (이름, 설명, 조언, 자리) | `brain/guide/stories.js` |
| 더 다양한 구도 66가지 (필요한 것도 함께) | `brain/guide/extra.js`, 그림은 `tools/art/extra.py` |
| 왼쪽 위 예시 카드의 설명과 제안 | 내용은 `brain/guide/ideas.js`, 모양은 `App/Screen/ExampleView.swift`, `ExampleCard.swift` |
| 즉석 구도 (선, 여백, 대칭 등으로 만들기) | 만드는 규칙과 문구는 `brain/guide/compose.js`, 화면에서 찾기는 `brain/detect/scan.js` |
| 건물, 나무, 문 등 무엇이 보이는지 | 이름과 무게는 `brain/detect/kinds.js`, 믿는 기준값은 `sure.js`, 그에 따른 구도 점수는 `brain/guide/auto.js`의 `TELLS` |
| 대상에 맞추는 상자 | `brain/detect/snug.js`, `star.js` |
| 눈에 띄는 주제 찾기 | `brain/detect/star.js`, 길 끝·문틀·건물은 `find.js` |
| 좋은 사진에서 배운 자리 | `brain/guide/taste.js`, 숫자는 `learned.js`(손으로 고치지 않음), 방법은 `docs/learning.md` |
| 셀카 구도 21가지 | `brain/guide/selfie.js` |
| 스냅 구도 7가지 | `brain/guide/snap.js` |
| 사진가 조언의 기준과 문구 | `brain/guide/coach.js` |
| 포즈의 이름과 설명 | `brain/guide/poses.js`. 고르는 규칙은 `pose.js`, 앉을 자리 표시와 자세 고치기는 `posing.js` |
| 살펴보는 시간(5초), 안내 순서, 다시 살펴보는 기준 | `brain/guide/steady.js` 맨 위의 숫자 |
| 화면에 겹쳐 그리는 자세 | `brain/guide/figures.json` (설명 그림도 같은 값을 쓴다) |
| 예시 그림 제목과 설명 | `brain/guide/examples.js` |
| 위쪽 장면·구도 메뉴와 지금 구도 이름 | `App/Screen/SceneMenu.swift`, 이름은 `brain/guide/index.js`와 각 장면 파일의 `modes` |
| 자동에서 가장 어울리는 구도 고르기 | 후보는 각 장면 파일의 `autoList`, 점수와 바꾸는 기준은 `brain/guide/auto.js` |
| 실내 구도 | `brain/guide/room.js` |
| 실내와 바깥 구분 | `brain/detect/place.js`, `decide.js` |
| 장면 자동 인식 | `brain/detect/decide.js`, `scene.js` |
| 화살표, 구도선, 테두리 모양 | `brain/draw.js` |
| 앱 이름, 버전, 권한 문구 | `project.yml` |
| 예시 그림 | `tools/art/make.py`, `tools/art/stories.py`, `tools/art/selfie.py`, `tools/art/pose.py`(포즈) |
| 아이콘 | `tools/icon/icon.svg`, `tools/icon/make.py` |
| 물건 인식 모델 | 테이블 위 물건은 `tools/model/to_ml.py`, 건물·나무 등은 `tools/kinds/`(방법은 `docs/learning.md`) |

## 쓰인 모델

`App/Models/Things.mlpackage`는 EfficientDet-Lite0(COCO, Apache-2.0)을, `Kinds.mlpackage`는 구글의 SSD MobileNetV2(Open Images V4, Apache-2.0)를 61가지로 줄이고 더 학습시켜 Core ML로 옮긴 것이다. 사람 관절과 얼굴은 iOS의 Vision 기능을 쓴다.
