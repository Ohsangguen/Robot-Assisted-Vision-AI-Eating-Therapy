"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ToastFn = (text: string) => void;

const ToastContext = createContext<ToastFn>(() => {});

/** 화면 아래에 잠깐(2.6초) 뜨는 알림. `const toast = useToast(); toast("메모를 저장했어요")`. */
export const useToast = (): ToastFn => useContext(ToastContext);

/** AppShell 이 한 번 감싼다. 화면에서는 `useToast()` 만 쓴다. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback<ToastFn>((t) => {
    setText(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setText(null), 2600);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" aria-live="polite">
        {text ? <div className="app-toast">{text}</div> : null}
      </div>
    </ToastContext.Provider>
  );
}
