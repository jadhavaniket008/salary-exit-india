import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto my-auto w-full max-w-lg px-6 py-16">
      <Link href="/" className="font-semibold">SalaryExit India</Link>
      <h1 className="mt-8 text-3xl font-bold">We couldn’t find that page</h1>
      <p className="mt-3">The link may be incomplete. Try one of these tools.</p>
      <nav aria-label="Calculator shortcuts" className="mt-6 grid gap-3">
        {[
          ["/offer-comparison-calculator", "Compare job offers"],
          ["/salary-hike-calculator", "Calculate a salary hike"],
          ["/ctc-to-in-hand-calculator", "Estimate monthly take-home"],
          ["/calculators", "All calculators"],
        ].map(([href, label]) => (
          <Link className="rounded-xl border p-4 font-medium hover:underline" key={href} href={href}>{label}</Link>
        ))}
      </nav>
    </main>
  );
}
