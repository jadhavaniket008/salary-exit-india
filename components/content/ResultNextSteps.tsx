import { NextStepLinks } from "@/components/content/NextStepLinks";
import { journeyPath, nextStepsFor } from "@/lib/journeys";

/** The journey-driven "what next" block shown after a result or a guide body. */
export function ResultNextSteps({ path, className }: { path: string; className?: string }) {
  const next = nextStepsFor(path);
  if (!next) return null;
  return (
    <NextStepLinks
      className={className}
      title={`Next step: ${next.journey.title.toLowerCase()}`}
      links={[...next.links, { href: journeyPath(next.journey.id), label: "All tools for this goal" }]}
    />
  );
}
