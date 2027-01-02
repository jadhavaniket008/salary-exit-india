import Link from "next/link";
import { HeaderDisclosure } from "@/components/layout/HeaderDisclosure";
import { JOURNEYS, journeyPath } from "@/lib/journeys";

type NavLink = { href: string; label: string };

type Props = {
  navLinks: NavLink[];
  ctaHref: string;
  ctaLabel: string;
};

const itemClass =
  "flex min-h-11 items-center rounded-lg px-3 text-sm text-foreground-secondary transition-colors hover:bg-surface-subtle hover:text-foreground";

/** Menu below the lg breakpoint: goals first, then the browse links. */
export function MobileNavMenu({ navLinks, ctaHref, ctaLabel }: Props) {
  return (
    <HeaderDisclosure
      className="relative lg:hidden"
      summaryClassName="flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground"
      summary={
        <>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          Menu
        </>
      }
    >
      <nav
        aria-label="Mobile navigation"
        className="absolute right-0 mt-2 max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-2 shadow-lg"
      >
        <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
          What are you trying to do?
        </p>
        <ul>
          {JOURNEYS.map((journey) => (
            <li key={journey.id}>
              <Link href={journeyPath(journey.id)} className={`${itemClass} font-medium text-foreground`}>
                {journey.title}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mx-3 my-2 border-t border-border" />
        <ul className="grid grid-cols-2">
          {navLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={itemClass}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={ctaHref}
          className="mt-2 flex min-h-11 items-center justify-center rounded-lg bg-accent-solid px-3 text-sm font-medium text-white"
        >
          {ctaLabel}
        </Link>
      </nav>
    </HeaderDisclosure>
  );
}
