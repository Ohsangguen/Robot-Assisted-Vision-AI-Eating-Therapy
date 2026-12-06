"use client";

import { useId, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type FieldProps = { label: ReactNode; hint?: ReactNode; className?: string; children: ReactNode };

/** 이름표가 붙은 입력 한 칸. 안에 TextInput · Select · TextArea 하나를 넣는다(label 로 감싸므로 id 연결이 필요 없다). */
export function Field({ label, hint, className, children }: FieldProps) {
  return (
    <label className={cn("app-field", className)}>
      <span>{label}</span>
      {children}
      {hint ? <span className="app-field__hint">{hint}</span> : null}
    </label>
  );
}

type Auto = { /** true 면 내용 폭만큼만 */ auto?: boolean };

export function TextInput({ className, auto, ...rest }: InputHTMLAttributes<HTMLInputElement> & Auto) {
  return <input className={cn("app-input", auto && "app-input--auto", className)} {...rest} />;
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("app-input", className)} {...rest} />;
}

export type SelectOption = { value: string; label: string };
export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & Auto & { options: SelectOption[] };

export function Select({ className, auto, options, ...rest }: SelectProps) {
  return (
    <select className={cn("app-input", auto && "app-input--auto", className)} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  className?: string;
  disabled?: boolean;
};

/** 켜기·끄기(role="switch"). */
export function Switch({ checked, onChange, label, className, disabled }: SwitchProps) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} className={cn("app-switch", className)} onClick={() => onChange(!checked)}>
      <span className="app-switch__track" aria-hidden="true" />
      <span className="app-switch__label">{label}</span>
    </button>
  );
}

export type SegmentedProps<T extends string> = {
  /** 읽어 줄 묶음 이름 */
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/** 둘~넷 가운데 하나 고르기(기간 2주·4주 등). 화살표 키로 옮긴다. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  const id = useId();
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + step + options.length) % options.length];
    onChange(next.value);
    document.getElementById(`${id}-${next.value}`)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cn("app-seg", className)} onKeyDown={onKey}>
      {options.map((o) => (
        <button
          key={o.value}
          id={`${id}-${o.value}`}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="app-seg__item"
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
