"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  summary: ReactNode;
  summaryClassName: string;
  className: string;
  /** Server-rendered links; following one closes the panel. */
  children: ReactNode;
};

/** Native <details>/<summary> disclosure — no JS needed for open/close, hiding
 * closed content, or keyboard activation of the trigger. This wrapper only
 * adds what native <details> doesn't cover: closing on Escape (returning focus
 * to the trigger), on an outside press, and after a link is followed. */
export function HeaderDisclosure({ summary, summaryClassName, className, children }: Props) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = detailsRef.current;
    if (!details) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || !details?.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    }
    function handlePointerDown(e: PointerEvent) {
      if (details?.open && !details.contains(e.target as Node)) details.open = false;
    }
    function handleClick(e: MouseEvent) {
      if (details && (e.target as Element).closest("a")) details.open = false;
    }

    details.addEventListener("keydown", handleKeyDown);
    details.addEventListener("click", handleClick);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      details.removeEventListener("keydown", handleKeyDown);
      details.removeEventListener("click", handleClick);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <details ref={detailsRef} className={className}>
      <summary className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden ${summaryClassName}`}>
        {summary}
      </summary>
      {children}
    </details>
  );
}
