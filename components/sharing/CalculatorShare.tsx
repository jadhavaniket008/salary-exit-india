"use client";

import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import type { CardPair } from "@/lib/sharing/calculator-cards";

/** Share panel for a calculator result; renders nothing when there is no card to show. */
export function CalculatorShare({ tool, path, cards }: { tool: string; path: string; cards: CardPair | null }) {
  if (!cards) return null;
  return <ShareResultPanel tool={tool} path={path} card={cards.card} cardWithAmounts={cards.cardWithAmounts} />;
}
