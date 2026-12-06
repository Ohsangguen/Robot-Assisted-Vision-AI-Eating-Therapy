# Mealo 웹 — 소개 사이트 + 보호자 웹 앱

Next.js로 만든 Mealo 소개 사이트와 보호자용 웹 앱이다. 화면에 나오는 이용자·식단·기록은 모두 **가상 데이터**다.

| 경로 | 내용 |
|---|---|
| `/` | 소개 사이트 (제품, 대상, 작동 방식, 연구) |
| `/app` | 보호자 웹 앱: 오늘, 이용자, 식단, 기록, 리포트, 보호자용 화면 |
| `/contact` | 측정 앱 실시간 화면 연결 (로컬 측정 앱이 있을 때) |
| `/api/*` | 이 컴퓨터의 측정 앱(`../app/chewing_app`)을 켜고 끄는 로컬 API |

```bash
npm install
npm run dev          # http://localhost:3000
npm run check        # lint + typecheck + build
```

- 측정 앱 위치는 기본 `../app/chewing_app`이고, 다른 곳이면 `MEALO_APP_DIR`로 바꾼다.
- 사이트 영상(`public/media/video/`)은 용량과 출처 문제로 넣지 않았다. 영상 자리는 비어 보인다.
- 기반 템플릿: [JCodesMore/ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) (MIT License)
