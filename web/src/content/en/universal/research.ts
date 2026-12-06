import type { ResearchContent, TrustCard } from "@/components/mealo/sections/ResearchSection";
import { IMG } from "@/content/media";

export const TRUST_CARDS = {
  lab: {
    visual: { kind: "logo", src: IMG.logoSatlab, alt: "KAIST Rehabilitation AI Lab logo" },
    role: "Where the research began",
    points: ["KAIST School of Transdisciplinary Studies", "Advisor: Prof. Hyun Wook Ka"],
    name: "KAIST Rehabilitation AI Lab",
    bio: "The research on reading chewing with a camera during meals began in this lab.",
  },
  award: {
    visual: { kind: "badge", icon: "award" },
    role: "2026 rehabilitation engineering society paper competition, Korea",
    points: ["Grand Prize"],
    name: "2026 Grand Prize",
    bio: "Mealo's research won the top prize at the paper competition.",
  },
  facility: {
    visual: { kind: "scene", src: IMG.audScene("table"), alt: "A table with a bowl and a glass, and Mealo seen from behind, facing the person eating" },
    role: "Field partner",
    points: ["Residential facility for people with severe disabilities", "Rollout in progress"],
    name: "Pyeonggang House (평강의집)",
    bio: "Together with the facility, we select participants and are introducing Mealo at real mealtimes.",
  },
} satisfies Record<string, TrustCard>;

export const research: ResearchContent = {
  title: ["Built on", "KAIST research"],
  lede: "Technology refined in the lab is now entering real mealtimes.",
  ariaLabel: "Mealo's path so far",
  cards: [TRUST_CARDS.lab, TRUST_CARDS.award, TRUST_CARDS.facility],
};
