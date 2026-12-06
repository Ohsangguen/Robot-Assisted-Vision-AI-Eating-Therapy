# Figma 탭 목록

파일 "대학교 자료들". 기존 탭은 지우지 않는다. 새 버전은 새 탭으로 만든다.

| 탭 | 내용 | 프레임 수 | 구분 |
|---|---|---|---|
| [사혁신 목차 (탭 안내)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=314-93261) | 탭 안내 표 | — | 안내 |
| [사혁신 애니메이션 v2 · 초안 2 상태 (48프레임)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=288-2) | 흰 바탕. 상황 54개 × 48장 | 2,592 | 최신 |
| [사혁신 애니메이션 v2 · 초안 4 상태 (48프레임)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=288-3) | 머리형. 상황 54개 × 48장 | 2,592 | 최신 |
| [사혁신 애니메이션 v2 · 초안 2 전환](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=288-4) | 전환 113개 × 24장 + 앞뒤 1장 | 2,938 | 최신 |
| [사혁신 애니메이션 v2 · 초안 4 전환](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=288-5) | 전환 113개 × 24장 + 앞뒤 1장 | 2,938 | 최신 |
| [사혁신 횟수 표시 버전 (많은 횟수)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=292-228970) | 6종 × 3장면 × 얼굴 2종 × 48장 | 1,728 | 최신 |
| [사혁신 애니메이션 v2 · 검정 화면 상태 (48프레임)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=314-2) | 검정 + 푸른 눈. 상황 72개 × 48장 (횟수 표시 18개 포함) | 3,456 | 최신 (2026-11-24 추가) |
| [사혁신 애니메이션 v2 · 검정 화면 전환](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=314-53180) | 검정 + 푸른 눈. 전환 113개 × 24장 + 앞뒤 1장 | 2,938 | 최신 (2026-11-24 추가) |
| [사혁신 애니메이션 프레임 (교정 유도 강화)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=256-44070) | 교정 유도 15장면 × 24장, 초안 2·4 | 720 | 보관. v2 상태 탭에 48장으로 들어감 |
| [사혁신 애니메이션 프레임 (24프레임)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=243-15179) | 첫 24프레임 버전 | — | 보관 |
| [사혁신 애니메이션 프레임 (이전 12프레임)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=237-1744) | 12프레임 버전 | — | 보관 |
| [사혁신 숫자형 화면 (캐릭터 없음)](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=258-59427) | 캐릭터 없는 비교안 | — | 비교안 |
| [사혁신 스마트폰 버전 2&4](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=234-2) | 초안 2·4 화면 | — | 보관 |
| [사혁신 스마트폰 화면 수정](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=159-2) | 화면 수정안 | — | 보관 |
| [사혁신 첫날](https://www.figma.com/design/gVScgeAM3dkbnrxCfIgrZw/?node-id=0-1) | 첫 스케치 | — | 보관 |

## 확인한 것 (2026-11-24)
- 초안 2·4 상태 탭: 상황 54개가 모두 48장
- 초안 2·4 전환 탭: 전환 113개가 모두 26장 (앞 끝 1 + 전환 24 + 뒤 시작 1)
- 횟수 표시 탭: 36줄이 모두 48장
- 초안 2 상태 탭의 세 상황(씹기 양쪽, 박자 맞춰 씹기, 목표 도달 순간)을 지금 엔진 출력과 비교: 글자와 위치 일치
- 검정 화면 탭 2개는 지금 엔진(`s5`)으로 새로 만듦

## 다시 만들기
- 프레임 이름 규칙: `상황/번호`, `앞 상황 → 뒤 상황/전환 번호`
- `tools/figma-console-builder.js`: Figma 편집 화면 콘솔에 엔진과 함께 붙여 넣고 `await FB.statePage('새 탭 이름','s5')`를 `72/72`가 될 때까지 반복. 전환은 `FB.transPage`
- `tools/figma-builder-page.html`: 엔진과 생성기를 한 덩어리로 묶어 복사 단추를 단 페이지
- 초안 2·4 상태 탭은 54개(횟수 표시 18개는 따로 탭), 검정 화면 상태 탭은 72개를 한 탭에 넣었다
