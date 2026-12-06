import type { ReactNode } from "react";
import { Bowl, Face, MiniRobot, Sparkle, Spoon, Table } from "./AudienceArtParts";

export type BehaviourArtName = "fast" | "early" | "cram" | "leftover";

type Scene = (props: { hover?: boolean }) => ReactNode;

const SKIN = "#eec19b";
const HAIR = "#3d302a";

function Bust({ hover, mouth, bulge }: { hover?: boolean; mouth?: "smile" | "open" | "chew"; bulge?: "l" | "r" | "both" }) {
  return (
    <>
      <path d="M22 100 C22 86 34 77 50 77 C66 77 78 86 78 100 Z" fill="currentColor" />
      <Face
        cx={50}
        cy={52}
        r={20}
        skin={SKIN}
        happy={hover}
        mouth={mouth}
        bulge={bulge}
        hair={<path d="M29.4 54 C27.5 36 39 31 50 31 C61 31 72.5 36 70.6 54 C68.5 46.5 64 42.5 57 43 C48 43.8 35.5 43.5 29.4 54 Z" fill={HAIR} />}
      />
    </>
  );
}

/** Eating fast: a spoon rushing at the bowl with speed lines; on hover it settles and the robot smiles. */
const Fast: Scene = ({ hover }) => (
  <>
    <Table y={72} />
    <Bowl x={44} y={56} w={46} />
    {hover ? (
      <>
        <Spoon from={[86, 46]} to={[68, 52]} />
        <MiniRobot x={80} y={92} s={0.95} happy />
        <Sparkle x={24} y={34} s={4.4} />
      </>
    ) : (
      <>
        <Spoon from={[82, 22]} to={[58, 44]} food />
        <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M70 18 H88" />
          <path d="M76 27 H94" opacity="0.7" />
          <path d="M72 36 H86" opacity="0.45" />
        </g>
      </>
    )}
  </>
);

/** Swallowing after too few chews: a row of chew marks, only two filled; all five on hover. */
const Early: Scene = ({ hover }) => (
  <>
    <Bust hover={hover} mouth="chew" bulge={hover ? "r" : undefined} />
    {[0, 1, 2, 3, 4].map((i) => {
      const t = ((-140 + i * 25) * Math.PI) / 180;
      const on = hover || i < 2;
      return <circle key={i} cx={50 + 37 * Math.cos(t)} cy={52 + 37 * Math.sin(t)} r="4" fill={on ? "currentColor" : "#fff"} stroke="currentColor" strokeWidth="1.6" />;
    })}
  </>
);

/** Another spoonful while both cheeks are still full; on hover the spoon waits and one cheek has emptied. */
const Cram: Scene = ({ hover }) => (
  <>
    <Bust hover={hover} mouth="chew" bulge={hover ? "l" : "both"} />
    {hover ? <Spoon from={[92, 86]} to={[80, 72]} food /> : <Spoon from={[92, 70]} to={[69, 64]} food />}
    {hover ? <Sparkle x={84} y={38} s={4.2} /> : null}
  </>
);

/** How much is left: a bowl still mostly full, the spoon set down; nearly empty on hover. */
const Leftover: Scene = ({ hover }) => (
  <>
    <Table y={74} />
    <Bowl x={46} y={58} w={54} fill={hover ? 0.25 : 1} />
    <Spoon from={[92, 80]} to={[72, 86]} />
    {hover ? <Sparkle x={76} y={36} s={4.6} /> : null}
  </>
);

export const BEHAVIOUR_SCENES: Record<BehaviourArtName, Scene> = { fast: Fast, early: Early, cram: Cram, leftover: Leftover };
