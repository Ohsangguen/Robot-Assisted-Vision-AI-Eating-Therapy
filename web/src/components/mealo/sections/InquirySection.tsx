"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { localizeHref, type Locale } from "@/content/locale";
import { PillButton } from "../ui/PillButton";
import { Robot, type RobotLook } from "./kit";
import styles from "./InquirySection.module.css";

export type InquiryContent = {
  title: string;
  lede: string;
  fieldLabel: string;
  submitLabel: string;
  errorText: string;
  /** small print under the button */
  note: string;
  /** preselects the facility type on /contact: care-home | rehab | special-school | disability-facility | other */
  contactType?: string;
  robot?: RobotLook;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Closing card with an email capture that continues on /contact. */
export function InquirySection({ content, locale = "ko" }: { content: InquiryContent; locale?: Locale }) {
  const router = useRouter();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [email, setEmail] = useState("");
  const [error, setError] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError(true);
      return;
    }
    const params = new URLSearchParams({ email: value });
    if (content.contactType) params.set("type", content.contactType);
    router.push(localizeHref(`/contact?${params.toString()}`, locale));
  }

  return (
    <section id="inquiry" className={styles.section} aria-labelledby="inquiry-title">
      <div className={styles.card} data-reveal="scale">
        <div className={styles.bg} aria-hidden="true">
          <Robot look={content.robot} className={styles.bgRobot} />
        </div>
        <div className={styles.overlay} aria-hidden="true" />

        <div className={styles.content}>
          <h2 id="inquiry-title" className={styles.title} data-reveal>
            {content.title}
          </h2>
          <p className={styles.lede} data-reveal data-reveal-delay="80">
            {content.lede}
          </p>

          <form className={styles.form} onSubmit={handleSubmit} noValidate data-reveal data-reveal-delay="160">
            <div className={styles.field}>
              <input
                id={inputId}
                className={styles.input}
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                placeholder=" "
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(false);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
              <label htmlFor={inputId} className={styles.label}>
                {content.fieldLabel}
              </label>
            </div>
            {error ? (
              <p id={errorId} className={styles.error} role="alert">
                {content.errorText}
              </p>
            ) : null}
            <PillButton type="submit" bg="var(--t-inq-submit-bg, #000)" fg="var(--t-inq-submit-fg, #fff)" className={styles.submit}>
              {content.submitLabel}
            </PillButton>
            <p className={styles.legal}>{content.note}</p>
          </form>
        </div>
      </div>
    </section>
  );
}
