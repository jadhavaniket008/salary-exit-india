import Link from "next/link";

/** A short "what next" list that sends a reader to the tool answering their next question. */
type Props = {
  links: { href: string; label: string }[];
  title?: string;
  className?: string;
};

export function NextStepLinks({ links, title, className = "" }: Props) {
  return (
    <nav aria-label={title ?? "Next questions"} className={`rounded-xl border border-border bg-surface-subtle px-4 py-2 ${className}`}>
      {title ? <p className="pt-2 text-sm font-semibold text-foreground">{title}</p> : null}
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-11 items-center text-sm font-medium text-accent underline-offset-2 hover:underline"
            >
              {link.label} →
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
