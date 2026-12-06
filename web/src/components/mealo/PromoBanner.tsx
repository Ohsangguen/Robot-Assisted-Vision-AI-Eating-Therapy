import Link from "next/link";
import { ArrowRightIcon } from "./ui/icons";
import s from "./PromoBanner.module.css";

export type PromoContent = { text: string; chip?: string; href: string };

/** Lime promo bar above the nav. In normal flow: it scrolls away with the page. */
export function PromoBanner({ content }: { content: PromoContent }) {
  return (
    <Link href={content.href} className={s.banner}>
      <span className={s.text}>{content.text}</span>
      {content.chip ? (
        <span className={s.chip}>
          {content.chip}
          <ArrowRightIcon size={20} fill="currentColor" />
        </span>
      ) : null}
    </Link>
  );
}
