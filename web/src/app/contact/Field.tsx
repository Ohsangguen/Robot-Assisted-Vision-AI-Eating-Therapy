"use client";

import { useId, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import s from "./form.module.css";

type FieldProps = {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind?: "input" | "select" | "textarea";
  type?: "text" | "email";
  required?: boolean;
  /** word shown beside the label of a required field */
  requiredLabel?: string;
  wide?: boolean;
  hint?: string;
  error?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  autoComplete?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
};

export function Field({
  name,
  label,
  value,
  onChange,
  kind = "input",
  type = "text",
  required,
  requiredLabel,
  wide,
  hint,
  error,
  placeholder,
  options,
  autoComplete,
  inputMode,
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name,
    value,
    required,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": describedBy,
    className: cn(s.control, error && s.controlError),
  };

  return (
    <div className={cn(s.field, wide && s.wide)}>
      <label htmlFor={id} className={s.label}>
        {label}
        {required && requiredLabel ? <span className={s.required}>{requiredLabel}</span> : null}
      </label>
      {kind === "select" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          <option value="">{placeholder}</option>
          {options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : kind === "textarea" ? (
        <textarea {...common} rows={5} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} type={type} autoComplete={autoComplete} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} />
      )}
      {error ? (
        <p id={errorId} className={s.error} role="alert">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className={s.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
