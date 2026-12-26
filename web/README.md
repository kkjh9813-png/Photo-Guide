# Photo Guide

사진 찍을 때 구도를 알려주는 아이폰 홈 화면 앱입니다. 서버 없이 폰 안에서만 동작합니다.

## 무엇을 고치려면 어느 파일인가요

| 고치고 싶은 것 | 파일 |
|---|---|
| 줌 범위, 사진 화질, 반응 속도 | `js/config.js` |
| 줌 동작과 버튼 | `js/ui/zoom.js`, `js/ui/touch.js` |
| 인물 구도와 문구 | `js/guide/person.js` |
| 카페 구도, 찾는 물건과 이름 | `js/guide/cafe.js` |
| 풍경 구도 | `js/guide/landscape.js` |
| 건물 구도 | `js/guide/building.js` |
| 그 밖의 장면 | `js/guide/free.js` |
| 장면을 알아보는 기준 | `js/detect/decide.js` |
| 수평선, 건물 윤곽 찾기 | `js/detect/lines.js` |
| 사람, 물건 인식 모델 | `js/detect/models.js` |
| 셔터, 앞뒤 전환 | `js/camera/live.js` |
| 폰을 돌렸을 때 | `js/camera/rotate.js` |
| 사진 보기, 삭제 | `js/album/album.js` |
| 저장, 공유, Claude에 묻기 | `js/album/share.js` |
| 사진 보관 | `js/album/storage.js` |
| 방향 화살표 | `js/ui/arrow.js` |
| 밝기 맞춤, 고정, 조절 | `js/camera/exposure.js` |
| 톡, 꾹, 밀기 손동작 | `js/ui/touch.js` |
| 구도선, 물건 옮길 자리 | `js/ui/overlay.js` |
| 안내 문구가 바뀌는 방식 | `js/ui/message.js` |
| 화면 모양 | `css/camera.css`, 가로 화면은 `css/landscape.css` |
| 버튼과 글자 | `index.html` |
| 앱 이름, 아이콘 | `manifest.webmanifest`, `index.html`, `icons/` |

`vendor/`와 `models/`는 인식 엔진입니다. 고칠 일이 없습니다.

## 고친 뒤 올리기

1. Netlify 프로젝트의 **Deploys** 화면에 이 폴더 전체를 끌어다 놓습니다.
2. 아이폰에서 앱을 완전히 닫았다가 엽니다. 새 파일을 자동으로 받습니다.

파일을 새로 만들었다면 `sw.js`의 `SHELL` 목록에도 넣어야 인터넷 없이 열립니다.

## 사진 보안

- 찍은 사진은 그 폰의 브라우저 저장소에만 있습니다. 서버도 계정도 없어서, 앱을 만든 사람도 다른 사용자의 사진을 볼 수 없습니다.
- 앱 주소가 아닌 곳으로는 접속하지 못하게 막았습니다(`index.html`과 `_headers`의 보안 규칙).
- 인식 엔진이 구글로 보내던 사용 통계도 껐습니다(`vendor/vision.js`).
- 사진에는 촬영 위치(GPS)가 들어가지 않습니다. 앨범에서 고른 사진도 숨은 정보를 지운 뒤 다룹니다.
- 사진이 나가는 경우는 **저장**이나 **Claude에 묻기**를 누르고 공유 창에서 보낼 곳을 고를 때뿐입니다.

주의할 점

- 같은 폰을 같이 쓰면 앱 안의 사진도 같이 보입니다. 폰을 빌려줄 때는 **모두 삭제**를 먼저 누르세요.
- 앱을 지우거나 사파리 방문 기록과 데이터를 지우면 저장하지 않은 사진도 사라집니다.
- 외부 분석 도구나 광고 코드를 넣으면 위 약속이 깨집니다. 보안 규칙을 풀지 마세요.

## 초점과 밝기

- 화면을 누르면 그곳에 밝기를 맞추고, 꾹 누르면 고정하고, 위아래로 밀면 조절합니다. 조절한 밝기는 저장되는 사진에도 들어갑니다.
- 아이폰은 웹 앱에 초점 조절을 허용하지 않습니다. 초점은 카메라가 자동으로 맞춥니다. 직접 맞추려면 앱스토어용 앱으로 만들어야 합니다.
