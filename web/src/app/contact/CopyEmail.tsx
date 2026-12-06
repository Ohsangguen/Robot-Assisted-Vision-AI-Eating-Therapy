"use client";

import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/mealo/ui/icons";
import { CONTACT_EMAIL } from "@/content/media";
import s from "./contact.module.css";

export function CopyEmail({ label, copiedLabel }: { label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
    } catch {
      // Clipboard can be blocked; the address stays selectable as plain text.
      setCopied(false);
    }
  }

  return (
    <div className={s.mailRow}>
      <span className={s.mailAddr}>{CONTACT_EMAIL}</span>
      <button type="button" className={s.copyBtn} onClick={copy}>
        {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
        <span aria-live="polite">{copied ? copiedLabel : label}</span>
      </button>
    </div>
  );
}
