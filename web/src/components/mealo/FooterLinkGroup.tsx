"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";
import type { SiteLinkGroup } from "@/content/site";
import { ChevronDownIcon } from "./ui/icons";
import s from "./SiteFooter.module.css";

/** Static heading + list on desktop; a collapsible accordion row below 740px. */
export function FooterLinkGroup({ title, links, size = "lg" }: SiteLinkGroup) {
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const listId = useId();

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 739px)");
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div className={cn(s.group, size === "md" && s.groupMd)} data-open={mobile && open ? "true" : undefined}>
      {mobile ? (
        <button type="button" className={s.heading} aria-expanded={open} aria-controls={listId} onClick={() => setOpen((v) => !v)}>
          <span>{title}</span>
          <span className={s.chev}>
            <ChevronDownIcon size={20} />
          </span>
        </button>
      ) : (
        <p className={s.heading}>{title}</p>
      )}
      <ul id={listId} className={s.links}>
        {links.map((link) => (
          <li key={link.href + link.label}>
            {link.href.startsWith("mailto:") ? (
              <a href={link.href} className={s.link}>
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className={s.link}>
                {link.label}
                {link.sub ? <span className={s.sub}>{link.sub}</span> : null}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
