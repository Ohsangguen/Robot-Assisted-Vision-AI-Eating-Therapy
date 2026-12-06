import { IMG } from "./media";

/** A real image with its pixel size. `photo` = has its own background (frame it); otherwise a transparent cut-out. */
export type Shot = { src: string; w: number; h: number; photo?: boolean };

const cut = (name: string, w: number, h: number): Shot => ({ src: IMG.mealo(`${name}.png`), w, h });
const photo = (name: string, w: number, h: number): Shot => ({ src: IMG.mealo(`${name}.jpg`), w, h, photo: true });
const app = (name: string, w: number, h: number): Shot => ({ src: IMG.app(name), w, h, photo: true });
const scene = (key: string): Shot => ({ src: IMG.audScene(key), w: 1200, h: 900, photo: true });

/** Renders of the confirmed design. "faces right/left" = the way the phone screen points on the page. */
export const SHOT = {
  /* exterior, neutral face */
  hero: cut("hero-right", 2400, 1806), // three-quarter, faces right; the main image, use large
  heroLeft: cut("hero-left", 2400, 1806), // mirrored camera, faces left
  heroSm: cut("hero-sm", 900, 677), // hero at 900px for small slots
  front: cut("front", 1200, 803),
  side: cut("side", 842, 1000), // wheel disc towards us
  back: cut("back", 1200, 822), // phone back and mount spine
  backQuarter: cut("back-quarter", 1200, 965),
  top: cut("top", 1400, 946), // looking down on the lid and the phone
  /* phone and mount */
  docking: cut("docking", 1200, 996), // phone docked and clamped, three-quarter view
  base: cut("base", 1200, 1020), // no phone: mount plate with the clamp open
  baseFront: cut("base-front", 1400, 1021),
  phone: cut("phone", 1400, 700), // the phone alone, straight on, chewing face with 5/8 (screen rect: see PhoneClip)
  phoneAngle: cut("phone-angle", 1400, 844), // the phone alone at an angle, praise face "잘했어요"
  inside: cut("inside", 1200, 956), // shell see-through: servos, cells, boards (layout under review)
  insideFront: cut("inside-front", 1400, 961),
  /* close-ups on a dark studio background */
  faceCloseUp: photo("face-close", 1400, 1050), // the screen with the praise face, clamp and lip visible
  lightBar: photo("lightbar-close", 1400, 1050), // the blue-to-violet light bar on the body
  /* expressive variants: face state + neck pose */
  lookDown: cut("look-down", 1200, 906), // looking down at the tray, empty count dots
  turnLeft: cut("turn-left", 1200, 850), // head turned to its left, looking around
  turnRight: cut("turn-right", 1200, 854),
  praise: cut("praise", 1200, 884), // "잘했어요", head up
  chew: cut("chew", 1200, 897), // chewing, count 5/8
  kkok: cut("kkok", 1200, 847), // "꼭꼭!"
  slow: cut("slow", 1200, 989), // "천천히"
  wait: cut("wait", 1200, 984), // "기다려요"
  start: cut("start", 1200, 1003), // "맛있게 먹어요"
  sleepy: cut("sleepy", 1200, 900), // dozing, head down
  drink: cut("drink", 1200, 828), // "물 한 모금" with a glass
  spoon: cut("spoon", 1200, 928), // a spoon coming in from the side
  notYet: cut("not-yet", 1200, 860), // "아직이에요"
  /* real screenshots of the caregiver web (sample data) */
  appToday: app("today", 2560, 1320), // staff "오늘": today's menu, six clients, who to watch, this week's chart
  appClients: app("clients", 2560, 1080), // clients table with chewing and intake bars
  appReport: app("report", 2000, 1980), // report, top half: summary tiles, findings, chewing charts
  appReportFull: app("report-full", 2000, 3376), // the whole two-week report
  appTrends: app("trends", 860, 1684), // family view on a phone: chewing and intake trends
  appNutrition: app("nutrition", 860, 1880), // family view on a phone: energy and protein
  /* illustrative composites: a stock photograph of people at a meal + the rendered Mealo on the table (not a real deployment) */
  sceneAged: scene("aged"), // care-home table: a care worker helps a resident with a cup, Mealo small on the table, screen towards them
  sceneRehab: scene("rehab"), // a man with a bowl of soup at a round white table, Mealo beside the bowl with the chewing count
  sceneChildren: scene("children"), // three children at a school-lunch table, Mealo in the foreground seen from behind
  sceneDisability: scene("disability"), // a woman helps a girl (seen from behind) with breakfast, Mealo at the left edge of the table
  sceneSchool: scene("school"), // children's hands and lunch boxes, no faces; Mealo large in front with "잘했어요"
  sceneTable: scene("table"), // a person cropped at the chin behind a bowl and a glass, Mealo seen from behind
} satisfies Record<string, Shot>;
