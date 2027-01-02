"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

/** Hidden on screen; on paper it replaces everything else on the page. */
const PRINT_CSS = `
.worksheet-print { display: none; }
@media print {
  @page { margin: 14mm; }
  html, body { background: #fff !important; color: #000 !important; }
  body > *:not(.worksheet-print) { display: none !important; }
  body > .worksheet-print { display: block; }
  .worksheet-print pre { white-space: pre-wrap; overflow-wrap: anywhere; font: 11pt/1.5 system-ui, sans-serif; color: #000; }
}
`;

const subscribe = () => () => {};

export function PrintableText({ text }: { text: string }) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  if (!isClient) return null;
  return createPortal(
    <div className="worksheet-print">
      <style>{PRINT_CSS}</style>
      <pre>{text}</pre>
    </div>,
    document.body,
  );
}
