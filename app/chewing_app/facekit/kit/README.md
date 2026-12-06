# Mealo 식사 로봇 얼굴 키트 (v2.4)

스마트폰 화면에 띄우는 식사 안내 로봇 얼굴. 지적장애인의 저작(씹기)을 안내하는 사회혁신 프로젝트(SBI)용.

- 상황 72개 = 기본 54개 + 많은 횟수 표시 18개
- 상황당 48프레임 (24fps 기준 2초)
- 상황 사이 전환 24프레임 (1초). 어떤 두 상황이든 자동 생성
- 얼굴 3종: 초안 2 `s2` (밥알 눈, 흰 바탕), 초안 4 `s4` (머리형 캐릭터), 검정 화면 `s5` (검정 바탕, 푸른 쌀알 눈, 입 없음)
- 횟수 표시 7종: 밥알(10개 이하) · 게이지 바 · 숟가락 게이지 · 밥알 1개 = 5번 · 리듬 왼→오 · 리듬 오→왼 · 숫자만
- 의존성 없음 (순수 JS). 브라우저와 Node 모두 동작

무엇이 어떻게 바뀌었나: `docs/history.md` · 업데이트 내역: `CHANGELOG.md` · Figma 탭: `docs/figma.md` · 엔진 설명: `docs/engine-api.md` · 상황 목록: `docs/states.md` · 전환 목록: `docs/transitions.md`

---

## 폴더

```
mealo-face-kit/
├─ README.md                 이 설명서
├─ CHANGELOG.md              업데이트 내역 (무엇을 왜 바꿨는지)
├─ CLAUDE.md                 Claude Code 작업 규칙
├─ src/
│  ├─ face-engine.js         얼굴 엔진: 상황 정의, 그리기, 전환, 실시간 횟수
│  └─ face-player.js         앱용 재생기: setState / setCount / setStyle
├─ examples/
│  ├─ index.html             브라우저 데모 (상황 버튼, 횟수 +1, 식사 흐름 자동 재생)
│  └─ react/FaceScreen.jsx   React 컴포넌트 예시
├─ tools/
│  ├─ render-frames.js       PNG 프레임 출력 (배율 1~2배, 여러 화면 격자)
│  ├─ encode.sh              PNG → 고화질 MP4 / GIF
│  ├─ preview-sheet.js       확인용 한 장 미리보기 (상황 샘플, 전환)
│  ├─ figma-console-builder.js  Figma 탭 다시 만들기 (편집 화면 콘솔용)
│  ├─ player-template.html   전환기 페이지 틀
│  └─ build-player.js        전환기 페이지 한 파일 HTML 만들기
├─ dist/식사_로봇_표정_전환기.html  모든 상황·전환을 골라 재생하는 페이지
├─ docs/  history.md · figma.md · engine-api.md · states.md · transitions.md
├─ previews/  고화질 미리보기 MP4 5개
├─ mockups/  로봇 목업 그림
└─ hardware/  3D 목업, 사이트용 3D 모듈, 설계서, CAD, 펌웨어 (hardware/README.md)
```

---

## 빠른 시작

**브라우저 데모**
- `examples/index.html`을 브라우저로 열기 (로컬 파일로 바로 열림)
- 상황 버튼을 누르면 1초 전환 후 그 상황 재생
- "한 번 씹음 (+1)"을 누르면 숫자가 자연스럽게 오름
- 횟수 목표를 44처럼 크게 넣으면 자동으로 게이지 바로 바뀜

**앱에 붙이기 (바닐라 JS)**
```html
<div id="face" style="width:100%;aspect-ratio:844/390"></div>
<script src="src/face-engine.js"></script>
<script src="src/face-player.js"></script>
<script>
  const face = new FacePlayer(document.getElementById('face'), { style: 's2', initial: '대기' });
  face.setState('씹기 양쪽');          // 1초 전환 후 재생
  face.setCount(3, 8);                 // 3/8, 밥알 표시
  face.setCount(23, 44, 'bar');        // 많은 횟수는 mode 지정 (생략 시 10 초과면 게이지 바)
  face.setStyle('s4');                 // 초안 4로. 's5'는 검정 화면
</script>
```

**React**: `examples/react/FaceScreen.jsx`
```jsx
<FaceScreen state="씹기 양쪽" count={{ n: 23, tot: 44, mode: 'bar' }} styleKey="s4" />
```

**Node에서 프레임만 뽑기**
```js
const MA = require('./src/face-engine.js');
const frames = MA.frames('s2', MA.BY['목표 도달 순간']);             // 48장
const tr = MA.transition('s4', MA.BY['3단계 말 단서'], MA.BY['4단계 시범 보이기']); // 24장
// 각 장 = { svg: '<svg …844×390…>', texts: [{s,x,y,size,color,anchor,rot,op}] }
```

---

## 앱 로직과 상황 연결 (제안)

저작 분석(얼굴 랜드마크)과 숟가락 감지 결과를 상황 이름으로 바꿔 `setState`에 넘기면 됨. 아래는 제안이고 시간 값은 사용자 연구로 조정.

| 시스템이 알아낸 것 | 상황 |
|---|---|
| 얼굴이 화면에서 사라짐 | 얼굴 놓침 |
| 식사 시작 버튼 | 식사 시작 → 식판 보기 |
| 앞 한 입을 삼킨 뒤 기다리는 중 | 다음 한 입 기다림 → 다음 한 입 거의 → 한 입 먹어요 |
| 숟가락이 왼쪽/오른쪽에서 다가옴 | 숟가락 다가옴 (왼쪽) / (오른쪽) |
| 한 입 양이 많음 | 한 입이 커요 |
| 음식이 입에 들어감 | 숟가락 입 안으로 |
| 씹는 중 (좌우 비대칭으로 판단) | 씹기 왼쪽 / 씹기 오른쪽 / 씹기 양쪽 + `setCount` |
| 목표의 절반 | 중간 칭찬 (절반) |
| 씹기가 멈춤 (예: 3초) | 1단계 몸짓 단서 |
| 계속 멈춤 (예: 3초마다 한 단계) | 2단계 화면 단서 → 3단계 말 단서 → 4단계 시범 보이기 → 5단계 선생님 부르기 |
| 시범 뒤 다시 씹기 시작 | 박자 맞춰 씹기 → 씹기 양쪽 |
| 목표 도달 | 목표 도달 순간 → 삼켜도 돼요 → 꿀꺽 |
| 목표 전에 삼킴 | 덜 씹고 삼켰을 때 → 다음 목표 다시 |
| 씹는 속도가 너무 빠름 / 삼키려 함 | 천천히 / 아직이에요 |
| 씹는 중 다음 숟가락이 옴 | 다 씹고 다음 한 입 |
| 끼니가 쌓여 익숙해짐 | 안내 줄이기 1 처음 → 2 익숙해지면 → 3 스스로 |
| 식사 끝 | 식사 끝 → 오늘의 꼭꼭 기록 |

**횟수 표시 고르는 기준**
- 목표 10번 이하: 밥알 (기본 `grains`)
- 목표 11번 이상: 게이지 바 `bar` (기본값) 또는 아래 중 사용자 연구로 선택
  - `spoon` 숟가락 게이지: 식사와 바로 연결되는 모양
  - `five` 밥알 1개 = 5번: 기존 밥알 모양 유지
  - `lr` / `rl` 리듬: 남은 횟수가 줄어드는 느낌, 게임처럼 몰입
  - `num` 숫자만: 숫자를 읽을 수 있는 사람용, 화면이 가장 조용함

---

## 화면 규격

- 844 × 390 (가로 스마트폰 기준), SVG라서 어떤 크기로 늘려도 선명
- 글자는 SVG 안이 아니라 `texts` 배열로 따로 나옴: Figma에서 글자를 편집 가능하게 두려고 분리. 화면에 그릴 때는 `FacePlayer.toSvg()`가 합쳐 줌
- 글꼴: Noto Sans KR Bold (없으면 시스템 고딕으로 대체)
- 색: 초안 2 파랑 `#1540B4` / 종이색 `#FBF8EE`, 완료 화면은 반전, 경고는 노랑 `#FFC83D`

## 성능

- `renderAt`은 한 장에 SVG 문자열 하나를 만들고 `innerHTML`로 교체. 최근 폰에서 24fps 무리 없음
- 더 아끼려면 상황마다 `MA.frames()`로 48장을 미리 만들어 두고 실시간 횟수가 없는 상황만 캐시 사용

## Figma

파일 "대학교 자료들" 안의 탭 (기존 탭은 지우지 않음)

| 탭 | 내용 |
|---|---|
| 사혁신 애니메이션 v2 · 초안 2 상태 (48프레임) | 상황 54개 × 48장 |
| 사혁신 애니메이션 v2 · 초안 4 상태 (48프레임) | 상황 54개 × 48장 |
| 사혁신 애니메이션 v2 · 초안 2 전환 | 전환 113개 × 24장 (+ 앞 끝, 뒤 시작) |
| 사혁신 애니메이션 v2 · 초안 4 전환 | 같음 |
| 사혁신 횟수 표시 버전 (많은 횟수) | 6종 × 3장면 × 48장, 초안 2·4 |
| 사혁신 애니메이션 v2 · 검정 화면 상태 (48프레임) | 상황 72개 × 48장 |
| 사혁신 애니메이션 v2 · 검정 화면 전환 | 전환 113개 × 24장 |
| 사혁신 목차 (탭 안내) | 탭 안내 표 |

링크와 확인 결과는 `docs/figma.md`.

프레임 이름 규칙: `상황/번호`, `앞 상황 → 뒤 상황/전환 번호`. 다시 만들 때는 `tools/figma-console-builder.js`.

## 미리보기 만들기

```bash
# 1) 프레임 (2배 화질)
node tools/render-frames.js out/esc 2 spec.json
# 2) 영상
tools/encode.sh out/esc 미리보기_교정유도
# 3) 확인용 한 장
node tools/preview-sheet.js s4 check.png trans "3단계 말 단서>4단계 시범 보이기"
```
필요: Node 18+, `playwright`(Chromium), `ffmpeg`, Noto Sans CJK 글꼴
