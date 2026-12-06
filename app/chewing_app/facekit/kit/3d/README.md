# Mealo 3D 목업 (납작 경첩형) — 사이트에 넣기

## 파일
- `mealo-3d.js` 3D 목업 모듈
- `face-engine.js`, `face-player.js` 얼굴 화면 (목업의 휴대폰 화면에 그려짐)
- `index.html` 넣는 방법 예시
- `Mealo3D.jsx` React 예시

## 넣는 법
1. 3D가 들어갈 자리를 만들고 크기를 CSS로 정한다: `<div id="robot" style="width:100%;aspect-ratio:4/3"></div>`
2. 스크립트 6개를 이 순서로 불러온다: three.js r128 → OrbitControls → RoomEnvironment → face-engine.js → face-player.js → mealo-3d.js
3. `const robot = Mealo3D.create(document.getElementById('robot'), 옵션)`

## 옵션 (모두 생략 가능)
| 이름 | 기본값 | 뜻 |
|---|---|---|
| phone | 'ip14' | 'ip14', 'ip15', 'ip16', 's24' |
| state | '대기' | 처음 표정 |
| style | 's5' | 's5' 검정+푸른 눈, 's2', 's4' |
| body | true | false면 휴대폰만 |
| motion | true | 표정에 맞춰 목이 움직임 |
| view | '예시 각도' | 처음 보는 각도 |
| background | 'dark' | 'dark', 'gray', 'light' 또는 0x112233 |
| spin | false | 천천히 돌기 |

## 기능
| 호출 | 하는 일 |
|---|---|
| `setState('칭찬')` | 표정 바꾸기. 이름 목록은 `robot.states` |
| `setCount(3, 8)` / `clearCount()` | 씹은 횟수 표시 |
| `setNeck(20, -10)` | 목을 좌우 20°, 위아래 -10°로 (좌우 ±60, 위아래 ±25 제한) |
| `setAutoNeck(true)` | 표정에 맞춰 목이 저절로 움직이게 |
| `getNeck()` | 지금 목 각도 `{pan, tilt}` |
| `setPhone('s24')` | 휴대폰 종류 |
| `detachPhone()` / `attachPhone()` | 휴대폰 떼기 / 붙이기 (집게 움직임 포함) |
| `showInside(true)` | 겉을 반투명하게 해서 내부 부품 보기 |
| `showBody(false)` | 휴대폰만 보기 |
| `setView('뒷면')` 또는 `setView([45, 10])` | 보는 각도 |
| `setSpin(true)`, `setBackground('light')`, `setBrightness(1.2)` | 돌기, 배경, 화면 밝기 |
| `playMealFlow()` / `stop()` | 식사 한 사이클 자동 재생 / 멈춤 |
| `snapshot()` | 지금 화면을 PNG 주소로 |
| `dispose()` | 페이지를 떠날 때 정리 |

`robot.three`에 scene, camera, renderer, controls가 들어 있어서 직접 고칠 수도 있다.

## 알아 둘 것
- `index.html`은 파일을 더블클릭해서 열어도 된다. 인터넷이 있어야 three.js를 받아 온다. 인터넷 없이 쓰려면 three.js 파일 3개를 내려받아 경로를 바꾼다.
- three.js는 r128에 맞춰져 있다. 다른 버전에서는 색과 재질 설정 이름이 달라서 손봐야 한다.
- 목업의 치수는 설계서 v0.4와 같다 (몸통 150 × 96 × 74, 바퀴 Ø84, 휴대폰은 몸통 윗면에서 27.5 위). 실제 출력 모양은 STL 파일을 기준으로 한다.
