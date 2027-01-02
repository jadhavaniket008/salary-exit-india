import Link from "next/link";
import { JOURNEYS, journeyPath } from "@/lib/journeys";

/** Eight goals, one link each. The tools for a goal are listed on the directory. */
export function JourneyChooser() {
  return (
    <section aria-labelledby="journeys-heading">
      <h2 id="journeys-heading" className="text-xl font-bold text-foreground sm:text-2xl">
        What are you trying to do?
      </h2>
      <p className="mt-1 text-sm text-foreground-secondary">Pick a goal to see the tools for it.</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {JOURNEYS.map((journey) => (
          <li key={journey.id}>
            <Link
              href={journeyPath(journey.id)}
              className="group flex h-full min-h-11 flex-col rounded-xl border border-border bg-surface p-3 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-light sm:p-4"
            >
              <span className="text-sm font-semibold text-foreground group-hover:text-accent">{journey.title}</span>
              <span className="mt-1 text-xs leading-relaxed text-foreground-secondary">{journey.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
