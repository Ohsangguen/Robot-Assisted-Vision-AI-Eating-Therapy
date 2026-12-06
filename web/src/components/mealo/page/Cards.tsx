import type { ReactNode } from "react";
import b from "./blocks.module.css";

export type CardItem = { label?: string; title: string; text: string; art?: ReactNode };

type CardGridProps = {
  items: CardItem[];
  cols?: 2 | 3 | 4;
  /** tint = cream card on white, white = on the cream band, glass = on a dark band */
  variant?: "tint" | "white" | "glass";
  numbered?: boolean;
};

export function CardGrid({ items, cols = 3, variant = "tint", numbered }: CardGridProps) {
  return (
    <ul className={b.grid} data-cols={cols}>
      {items.map((item, i) => (
        <li key={item.title} data-reveal data-reveal-delay={String((i % cols) * 80)}>
          <article className={b.card} data-variant={variant}>
            {item.art ? <div className={b.cardArt}>{item.art}</div> : null}
            {numbered ? <span className={b.cardNum}>{i + 1}</span> : null}
            {item.label ? <p className={b.cardLabel}>{item.label}</p> : null}
            <h3 className={b.cardTitle}>{item.title}</h3>
            <p className={b.cardText}>{item.text}</p>
          </article>
        </li>
      ))}
    </ul>
  );
}

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <p className={b.notice} role="note" data-reveal="fade">
      <strong>{title}</strong>
      {children}
    </p>
  );
}
