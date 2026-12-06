"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRightIcon } from "@/components/mealo/ui/icons";
import { CONTACT_EMAIL } from "@/content/media";
import type { ContactCopy, ContactMail, FacilityType } from "@/content/pages/types";
import { Field } from "./Field";
import s from "./form.module.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Values = { org: string; type: string; count: string; name: string; email: string; message: string };
type Errors = Partial<Record<"org" | "name" | "email", string>>;

type Props = { copy: ContactCopy["form"]; facilityTypes: readonly FacilityType[]; mail: ContactMail };

function buildMailto(v: Values, typeLabel: string | undefined, mail: ContactMail) {
  const subject = `${mail.subjectPrefix} ${v.org}`;
  const body = [
    mail.intro,
    "",
    `${mail.org}: ${v.org}`,
    `${mail.type}: ${typeLabel ?? mail.noType}`,
    `${mail.count}: ${v.count || mail.noCount}`,
    `${mail.name}: ${v.name}`,
    `${mail.replyTo}: ${v.email}`,
    "",
    `${mail.message}:`,
    v.message || mail.noMessage,
  ].join("\n");
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function ContactForm({ copy, facilityTypes, mail }: Props) {
  const params = useSearchParams();
  const [values, setValues] = useState<Values>(() => {
    const type = params.get("type") ?? "";
    return {
      org: "",
      type: facilityTypes.some((t) => t.slug === type) ? type : "",
      count: "",
      name: "",
      email: params.get("email") ?? "",
      message: "",
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [opened, setOpened] = useState(false);

  const set = (key: keyof Values) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const v = { ...values, org: values.org.trim(), name: values.name.trim(), email: values.email.trim() };
    const next: Errors = {};
    if (!v.org) next.org = copy.errors.org;
    if (!v.name) next.name = copy.errors.name;
    if (!EMAIL_RE.test(v.email)) next.email = copy.errors.email;
    setErrors(next);
    const first = (["org", "name", "email"] as const).find((key) => next[key]);
    if (first) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    window.location.href = buildMailto(v, facilityTypes.find((t) => t.slug === v.type)?.label, mail);
    setOpened(true);
  }

  return (
    <form className={s.form} onSubmit={handleSubmit} noValidate aria-labelledby="contact-form-title">
      <h2 id="contact-form-title" className={s.title}>
        {copy.title}
      </h2>
      <div className={s.grid}>
        <Field name="org" label={copy.org} required requiredLabel={copy.required} value={values.org} onChange={set("org")} error={errors.org} autoComplete="organization" />
        <Field
          name="type"
          label={copy.type}
          kind="select"
          value={values.type}
          onChange={set("type")}
          placeholder={copy.typePlaceholder}
          options={facilityTypes.map((t) => ({ value: t.slug, label: t.label }))}
        />
        <Field name="count" label={copy.count} hint={copy.countHint} value={values.count} onChange={set("count")} />
        <Field name="name" label={copy.name} required requiredLabel={copy.required} value={values.name} onChange={set("name")} error={errors.name} autoComplete="name" />
        <Field
          name="email"
          label={copy.email}
          type="email"
          required
          requiredLabel={copy.required}
          wide
          value={values.email}
          onChange={set("email")}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
        />
        <Field name="message" label={copy.message} kind="textarea" wide hint={copy.messageHint} value={values.message} onChange={set("message")} />
      </div>
      <button type="submit" className={s.submit}>
        {copy.submit}
        <ArrowRightIcon size={18} />
      </button>
      <p className={s.status} role="status" aria-live="polite">
        {opened ? copy.opened : ""}
      </p>
    </form>
  );
}
