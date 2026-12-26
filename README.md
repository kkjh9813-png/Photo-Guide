# Photo Guide (아이폰 앱)

구도를 실시간으로 알려 주는 카메라. 영상과 사진은 폰 밖으로 나가지 않는다. 인터넷에 접속하는 코드가 없다.

## 고칠 때 보는 표

| 바꾸고 싶은 것 | 파일 |
| --- | --- |
| 줌 버튼, 최대 배율, 살펴보는 간격 | `App/Config.swift` |
| 카메라, 초점, 밝기, 촬영, 카메라 컨트롤 버튼의 줌 | `App/Camera/Camera.swift` |
| 화면 배치, 손동작, 버튼으로 촬영 | `App/Screen/CameraController.swift` |
| 줌 줄, 구도 줄, 안내 문구 모양, 초점 네모, 셔터 | `App/Screen/` 의 각 파일 |
| 사진 보관, 사진 앱에 저장 | `App/Album/AlbumStore.swift` |
| 사진 보기 화면, 삭제, Claude에 묻기 | `App/Album/AlbumController.swift` |
| 사람과 물건 찾기 | `App/Guide/Eyes.swift` |
| 인물·카페·풍경·건물·일반 안내 규칙과 문구 | `brain/guide/` 의 각 파일 |
| 역광, 어두움, 흔들림, 얼굴 그늘, 눈 감음 기준과 문구 | `brain/guide/light.js` |
| 스냅 구도(시선 여백, 액자, 길 따라, 로우앵글, 소품, 실루엣, 기울이기) | `brain/guide/snap.js` |
| 사진가 조언의 기준과 문구 | `brain/guide/coach.js` (출처는 `docs/advice-sources.md`) |
| 예시 그림 제목과 설명 | `brain/guide/examples.js` (그림은 `App/Assets.xcassets/Examples`) |
| 장면 자동 인식 | `brain/detect/decide.js`, `scene.js` |
| 화살표, 구도선, 테두리 모양 | `brain/draw.js` |
| 앱 이름, 권한 문구 | `project.yml` |
| 아이콘 | `App/Assets.xcassets/AppIcon.appiconset/icon.png` |

## 설치 파일 만들기

GitHub의 비공개 저장소에 올리면 클라우드 맥이 자동으로 `PhotoGuide.ipa`를 만든다.
저장소의 **Actions** > 맨 위 항목 > **Artifacts** > `PhotoGuide-ipa`를 내려받아 압축을 푼다.

## 아이폰에 설치하기 (윈도우)

1. 애플 웹사이트에서 iTunes와 iCloud를 설치한다. Microsoft Store에서 받은 것은 지우고 새로 설치한다.
2. sideloadly.io에서 Sideloadly를 설치한다.
3. 아이폰을 케이블로 연결하고 "이 컴퓨터를 신뢰"를 누른다.
4. Sideloadly에 `PhotoGuide.ipa`를 넣고 Apple 계정으로 로그인한 뒤, 자동 갱신을 켜고 Start를 누른다.
5. 아이폰 설정 > 개인정보 보호 및 보안 > 개발자 모드를 켜고 다시 시작한다.
6. 설정 > 일반 > VPN 및 기기 관리에서 내 Apple 계정을 신뢰한다.

새 버전은 지우지 말고 같은 Apple 계정으로 4번만 다시 한다. 앱 안의 사진이 그대로 남는다.

## 쓰인 모델

`App/Models/Things.mlpackage`는 EfficientDet-Lite0(COCO, Apache-2.0)을 Core ML로 옮긴 것이다. 사람 관절은 iOS의 Vision 기능을 쓴다.
