/**
 * Single manifest of every media file the site uses. Replace files or repoint paths here
 * before deploying (the analysis recordings contain third-party footage and are placeholders).
 * Videos have a same-named .jpg poster next to them. Rebuild with `node scripts/build-media.mjs`.
 */
const v = (name: string) => ({ src: `/media/video/${name}.mp4`, poster: `/media/video/${name}.jpg` });
const i = (name: string) => `/media/img/${name}`;

export const VIDEO = {
  /** 60s full analysis screen, 1440x864: face mesh + food boxes, jaw model, body pose, chewing graph */
  analysisFull: v("analysis-full"),
  /** 20s cut of the same screen, 1280x768 */
  analysisShort: v("analysis-short"),
  /** crop: camera view with face mesh and food detection boxes, 960x540 (16:9) */
  analysisFace: v("analysis-face"),
  /** crop: jaw outline + 3D teeth model + jawOpen bars, 480x310, dark background */
  analysisJaw: v("analysis-jaw"),
  /** crop: upper-body pose skeleton, 480x230, dark background */
  analysisBody: v("analysis-body"),
  /** crop: numbers + chewing/force graph dashboard strip, 1440x324, light grey background */
  analysisDash: v("analysis-dash"),
  /* ---- the confirmed face (black screen, blue oval eyes), captured from the owner's 3D mock-up by scripts/render/capture-loops.mjs ---- */
  /** 16s loop, 844x390 (the phone screen alone): waiting "기다려요" → spoon comes in → chewing with the count 0/8…8/8 → praise "잘했어요" */
  faceMeal: v("face-meal"),
  /** 10s loop, 844x390: chewing with the count ticking to 8/8, then praise */
  faceChew: v("face-chew"),
  /** 16s loop, 1280x720, dark studio background (#0c1018): the whole robot playing the same meal flow, neck moving with the face */
  robotMeal: v("robot-meal"),
  /* ---- owner's screen-design drafts (white-background drafts 2 and 4; NOT the confirmed black face). Trimmed before the closing prompt. ---- */
  /** 18s, 1688x390: guidance when chewing stops, drafts 2 and 4 side by side (small "초안 2 / 초안 4" tags in the corners) */
  draftGuideFlow: v("draft-guide-flow"),
  /** 9.5s, 1900x586: six ways of showing a large chew count (3x2 grid), draft 2 */
  draftCount2: v("draft-count-2"),
  /** same six displays in draft 4 */
  draftCount4: v("draft-count-4"),
} as const;

export const IMG = {
  /* ---- renders of the CONFIRMED design (low wide body 150x96x74, wheels Ø84, phone in a magnet + lip + clamp mount, black screen with
     blue oval eyes), made from the owner's 3D mock-up by scripts/render/render-stills.mjs. Transparent PNG cut-outs with a soft contact
     shadow baked in; they sit on light and dark backgrounds. Sizes and one-line descriptions are in src/content/shots.ts (use SHOT). ---- */
  mealo: (name: string) => i(`mealo-${name}`),
  /* ---- real screenshots of the caregiver web in this repo (sample data, "가상 데이터" label visible), 2x, by scripts/render/capture-app.mjs ---- */
  app: (name: string) => i(`app-${name}.png`),

  /** photo of an EARLIER prototype (not the confirmed shape) on white, 604x700. Not used on the site. */
  productBase: i("product-base.png"),
  /** photo strip of an earlier bench prototype, 890x209. Not used on the site. */
  prototype: i("prototype.jpg"),
  /* ---- illustrative use scenes, 1200x900 JPEG. Each is a COMPOSITE: a stock photograph of real people at a meal (Pexels; sources and
     licence in docs/preview/photo-sources.md) + the rendered Mealo placed on the table (scripts/render/render-scenes.mjs and
     composite-scenes.py, parameters in scenes.json). They are not photographs of a real deployment: wherever they are shown the page
     carries the "연출 이미지 / illustrative composites" line. Keys: aged (care-home table, a care worker helping a resident), rehab (a man
     eating soup at a round table), children (three children at a school-lunch table, robot seen from behind), disability (a woman helping
     a girl with her breakfast), school (children's hands and lunch boxes, no faces), table (a person cropped at the chin with a bowl,
     robot seen from behind). ---- */
  audScene: (key: string) => i(`aud-scene-${key}.jpg`),
  /* The two scenes below are AI-made and show the PREVIOUS robot shape. Neither is used on the site any more. */
  /** scene: elderly woman eating in a care-home dining hall with the Mealo robot on the table and a care worker with a tablet behind, 496x333 */
  sceneCafeteria: i("scene-cafeteria.jpg"),
  /** scene: student seen from behind eating a school lunch tray, Mealo robot facing them, a teacher beside, 590x390 */
  sceneSchool: i("scene-school.jpg"),
  /** mascot (cream round creature, pink cheeks) cut-outs on off-white background */
  characterFront: i("character-front.png"),
  characterSide: i("character-side.png"),
  characterHead: i("character-head.png"),
  characterPeek: i("character-peek.png"),
  /** mascot design sheets (expressions, eating poses), 1800x1200 */
  characterSheets: [
    i("character-sheet-1.jpg"),
    i("character-sheet-2.jpg"),
    i("character-sheet-3.jpg"),
    i("character-sheet-4.jpg"),
  ],
  /** research figures (white background) */
  figPipeline: i("fig-pipeline.png"), // 6-block system diagram, 1515x800
  figPinn: i("fig-pinn.png"), // video -> jaw opening -> physics-informed NN -> bite force, 2163x440
  figSignal: i("fig-signal.png"), // jaw-opening signal with chew and intake markers, 1430x520
  figForce: i("fig-force.png"), // measured vs estimated bite force, 1879x365
  figBite: i("fig-bite.png"), // one bite annotated: waiting / intake / chewing / target reached, 2238x460
  paper: i("paper.png"), // first page thumbnail of the paper, 400x566
  logoSatlab: i("logo-satlab.png"), // KAIST 재활인공지능연구실 logo, white background
  teamCeo: i("team-ceo.png"), // portrait, transparent background
  pressFair: i("press-fair.jpg"),
  pressForum: i("press-forum.jpg"),
  bgNetwork: i("bg-network.jpg"), // deep blue gradient with a faint network mesh
  logoMarkWhite: i("logo-mark-white.png"),
} as const;

export const CONTACT_EMAIL = "osg2313@kaist.ac.kr";
