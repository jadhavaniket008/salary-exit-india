import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { JOURNEYS, journeyPath } from "@/lib/journeys";
import { HeaderDisclosure } from "@/components/layout/HeaderDisclosure";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";

const navLinks = [
  { href: ROUTES.calculators, label: "Calculators" },
  { href: ROUTES.salaryGuides, label: "Salary guides" },
  { href: ROUTES.taxGuides, label: "Tax guides" },
  { href: ROUTES.jobSwitchGuides, label: "Job switch" },
  { href: ROUTES.methodology, label: "Methodology" },
];

const mobileLinks = [...navLinks, { href: ROUTES.salaryUpdates, label: "Salary updates" }];

const desktopLinkClass =
  "flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm text-foreground-secondary transition-colors hover:bg-surface-subtle hover:text-foreground";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href={ROUTES.home}
          className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground tracking-tight hover:text-accent transition-colors"
          aria-label="SalaryExit India — home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-solid text-white text-xs font-bold">
            ₹
          </span>
          <span>SalaryExit</span>
          <span className="hidden text-foreground-muted font-normal sm:inline">India</span>
        </Link>

        {/* Desktop nav */}
        <nav
          className="hidden items-center lg:flex"
          aria-label="Primary navigation"
        >
          <HeaderDisclosure
            className="relative"
            summaryClassName={`${desktopLinkClass} gap-1`}
            summary={
              <>
                By goal
                <span aria-hidden="true">▾</span>
              </>
            }
          >
            <ul className="absolute left-0 mt-2 w-72 rounded-xl border border-border bg-surface p-2 shadow-lg">
              {JOURNEYS.map((journey) => (
                <li key={journey.id}>
                  <Link
                    href={journeyPath(journey.id)}
                    className="flex min-h-11 flex-col justify-center rounded-lg px-3 py-1.5 hover:bg-surface-subtle"
                  >
                    <span className="text-sm font-medium text-foreground">{journey.title}</span>
                    <span className="text-xs text-foreground-secondary">{journey.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </HeaderDisclosure>
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className={desktopLinkClass}>
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Desktop CTA + mobile menu */}
        <div className="flex items-center gap-3">
          <Link
            href={ROUTES.ctcToInHandCalculator}
            className="hidden min-h-11 items-center whitespace-nowrap rounded-lg bg-accent-solid px-4 text-sm font-medium text-white transition-colors hover:bg-accent-solid-hover sm:inline-flex"
          >
            Calculate in-hand
          </Link>

          <MobileNavMenu navLinks={mobileLinks} ctaHref={ROUTES.ctcToInHandCalculator} ctaLabel="Calculate in-hand" />
        </div>
      </div>
    </header>
  );
}
