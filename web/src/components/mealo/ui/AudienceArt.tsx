import { useId, type ReactNode, type SVGProps } from "react";
import { Arm, Bowl, Face, Frame, INK, MiniRobot, Sparkle, Spoon, Table, tint } from "./AudienceArtParts";
import { BEHAVIOUR_SCENES, type BehaviourArtName } from "./BehaviourArt";

export type AudienceArtName = "aged" | "rehab" | "children" | "disability" | BehaviourArtName;

type Scene = (props: { hover?: boolean }) => ReactNode;

const SILVER = "#cdd1d6";

/** An older adult with a bun and glasses, a bowl of porridge, a spoon on its way up. */
const Aged: Scene = ({ hover }) => {
  const skin = "#f1c8a6";
  const hand: [number, number] = hover ? [66, 72] : [72, 80];
  const tip: [number, number] = hover ? [56.5, 60] : [64, 68];
  return (
    <>
      <path d="M20 100 C20 81 32 70 50 70 C68 70 80 81 80 100 Z" fill="currentColor" />
      <path d="M43 70 L50 80 L57 70 Q50 73 43 70 Z" fill="#fff" />
      <rect x="44.5" y="55" width="11" height="18" rx="5.5" fill={skin} />
      <circle cx="50" cy="24" r="6.6" fill={SILVER} />
      <Face
        cx={50}
        cy={44}
        r={16}
        skin={skin}
        happy={hover}
        mouth={hover ? "open" : "smile"}
        hair={<path d="M33.4 46 C32 31 41 26.6 50 26.6 C59 26.6 68 31 66.6 46 C63.5 38.5 58 35 50 35 C42 35 36.5 38.5 33.4 46 Z" fill={SILVER} />}
      />
      <g fill="#fff" fillOpacity="0.28" stroke={INK} strokeWidth="1.3">
        <circle cx="43.3" cy="45.9" r="5.3" />
        <circle cx="56.7" cy="45.9" r="5.3" />
        <path d="M48.6 45.4 Q50 44.4 51.4 45.4" fill="none" strokeLinecap="round" />
      </g>
      <Table />
      <Bowl x={40} y={82} w={28} />
      <Arm from={[78, 98]} to={hand} sleeve="currentColor" skin={skin} />
      <Spoon from={hand} to={tip} food />
      <circle cx={hand[0]} cy={hand[1]} r="4.7" fill={skin} />
    </>
  );
};

/** Practising with a built-up spoon: a raised forearm, a dotted arc for the path from bowl to mouth. */
const Rehab: Scene = ({ hover }) => {
  const skin = "#d9a379";
  const hair = "#3a2d28";
  const hand: [number, number] = hover ? [66, 64] : [76, 73];
  const tip: [number, number] = hover ? [51, 55.5] : [64, 62];
  return (
    <>
      <path d="M12 100 C12 81 24 70 42 70 C60 70 72 81 72 100 Z" fill="currentColor" />
      <rect x="36.5" y="55" width="11" height="17" rx="5.5" fill={skin} />
      <ellipse cx="42" cy="71" rx="6.6" ry="3.6" fill={skin} />
      <Face
        cx={42}
        cy={44}
        r={15.5}
        skin={skin}
        happy={hover}
        mouth={hover ? "open" : "smile"}
        hair={<path d="M25.8 45 C24.5 30 33 26 42 26 C51 26 59.5 30 58.2 45 C57 39 53.5 35.5 48 36 C41 37 31 36.5 25.8 45 Z" fill={hair} />}
      />
      <path d="M92 80 A27 27 0 0 0 76 49" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="0.1 5.2" opacity={hover ? 1 : 0.75} />
      {hover ? <Sparkle x={70} y={41} s={4.4} /> : null}
      <Table />
      <Bowl x={32} y={82} w={26} />
      <path d="M64 86 L80 91" stroke="currentColor" strokeWidth="9.5" strokeLinecap="round" />
      <Arm from={[81, 91]} to={hand} sleeve={skin} skin={skin} w={7.6} />
      <Spoon from={hand} to={tip} grip food />
      <circle cx={hand[0]} cy={hand[1]} r="4.9" fill={skin} />
      <path d={`M${hand[0] - 3.4} ${hand[1] + 2.6} L${hand[0] + 3.6} ${hand[1] - 2.2}`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
};

/** A small child with a sprout of hair and a bib, one cheek full, spoon held upright in a fist. */
const Children: Scene = ({ hover }) => {
  const skin = "#f8d4b4";
  const hair = "#5b3f30";
  return (
    <>
      <path d="M27 100 C27 84 37 75 50 75 C63 75 73 84 73 100 Z" fill="currentColor" />
      <path d="M50 27 C43.5 23 43.5 14.5 46.6 12 C50 16 50 22 50 27 C50 22 50 16 53.4 12 C56.5 14.5 56.5 23 50 27 Z" fill={hair} />
      <Face
        cx={50}
        cy={45}
        r={19}
        skin={skin}
        happy={hover}
        mouth="chew"
        bulge={hover ? "l" : "r"}
        hair={<path d="M30.5 47 C28.5 29.5 39.5 25 50 25 C60.5 25 71.5 29.5 69.5 47 C66.5 39.5 60 35.5 50 35.5 C40 35.5 33.5 39.5 30.5 47 Z" fill={hair} />}
      />
      <circle cx="50" cy="26.4" r="2.3" fill="currentColor" />
      <path d="M39 68 Q50 75 61 68 L62 79 C62 86 56 90 50 90 C44 90 38 86 38 79 Z" fill="#fff" />
      <circle cx="50" cy="80.5" r="2.2" fill="currentColor" opacity="0.55" />
      <Table y={89} />
      <Arm from={[29, 96]} to={[23, 82]} sleeve="currentColor" skin={skin} w={8.4} />
      <Arm from={[71, 96]} to={[77, 82]} sleeve="currentColor" skin={skin} w={8.4} />
      <Spoon from={[77, 83]} to={[77, hover ? 62 : 65]} food={!hover} />
      <circle cx="77" cy="82" r="4.7" fill={skin} />
      {hover ? (
        <>
          <Sparkle x={87} y={47} s={4.6} />
          <Sparkle x={15} y={40} s={3.4} />
        </>
      ) : null}
    </>
  );
};

/** Two people at one table, the same size: one eats at their own pace, the other keeps them company. */
const Disability: Scene = ({ hover }) => {
  const skinA = "#ebbd95";
  const skinB = "#c68c64";
  const hairA = "#2b2523";
  const hairB = "#6b4833";
  const hand: [number, number] = hover ? [45, 70] : [50, 79];
  const tip: [number, number] = hover ? [36.5, 60.5] : [44, 67];
  return (
    <>
      <path d="M48 100 C48 84 57 75 69 75 C81 75 90 84 90 100 Z" style={{ fill: tint(52) }} />
      <path d="M54.6 47 C54.6 36 60.5 31.6 69 31.6 C77.5 31.6 83.4 36 83.4 47 V63 C83.4 66.5 78.6 66.5 78.6 63 V47 H59.4 V63 C59.4 66.5 54.6 66.5 54.6 63 Z" fill={hairB} />
      <rect x="65" y="56" width="8" height="14" rx="4" fill={skinB} />
      <ellipse cx="69" cy="75.6" rx="5.2" ry="2.8" fill={skinB} />
      <Face
        cx={69}
        cy={47}
        r={12.5}
        skin={skinB}
        happy={hover}
        hair={<path d="M56.2 47.5 C55.2 35.5 62 32.4 69 32.4 C76 32.4 82.8 35.5 81.8 47.5 C79.5 42 75 40 71 40.6 C65.5 41.4 59.5 42 56.2 47.5 Z" fill={hairB} />}
      />
      <path d="M10 100 C10 84 19 75 31 75 C43 75 52 84 52 100 Z" fill="currentColor" />
      <rect x="27" y="56" width="8" height="14" rx="4" fill={skinA} />
      <ellipse cx="31" cy="75.6" rx="5.2" ry="2.8" fill={skinA} />
      <Face
        cx={31}
        cy={47}
        r={12.5}
        skin={skinA}
        happy={hover}
        mouth={hover ? "open" : "smile"}
        hair={<path d="M18.2 48 C17 35.5 24 32 31 32 C38 32 45 35.5 43.8 48 C42.5 43 40 40.4 36 40.8 C30 41.4 22.5 41.5 18.2 48 Z" fill={hairA} />}
      />
      <Table />
      <Bowl x={28} y={83} w={22} />
      <MiniRobot x={72} y={95} s={0.9} happy={hover} />
      <Arm from={[41, 93]} to={hand} sleeve="currentColor" skin={skinA} w={8} />
      <Spoon from={hand} to={tip} food />
      <circle cx={hand[0]} cy={hand[1]} r="4.5" fill={skinA} />
    </>
  );
};

const SCENES: Record<AudienceArtName, Scene> = { aged: Aged, rehab: Rehab, children: Children, disability: Disability, ...BEHAVIOUR_SCENES };

type Props = Omit<SVGProps<SVGSVGElement>, "name"> & {
  name: AudienceArtName;
  /** the livelier pose shown while the tile is hovered or focused */
  hover?: boolean;
};

/**
 * Flat illustrations for the hero's small tiles, drawn for an 80–100px slot. The accent is `currentColor`,
 * so set `color` on the element (or a parent) to the tile's accent; skin, hair and food tones are fixed.
 */
export function AudienceArt({ name, hover, ...rest }: Props) {
  const id = useId().replace(/:/g, "");
  const Scene = SCENES[name];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...rest}>
      <Frame id={`${id}c`} hover={hover}>
        <Scene hover={hover} />
      </Frame>
    </svg>
  );
}
