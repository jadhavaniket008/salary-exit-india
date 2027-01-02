"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" className="min-h-11" onClick={copy}>
        Copy {label}
      </Button>
      <span role="status" aria-live="polite" className="text-xs text-foreground-secondary">
        {failed ? "Copy is blocked here. Select the text and copy it manually." : copied === value ? "Copied." : ""}
      </span>
    </div>
  );
}
