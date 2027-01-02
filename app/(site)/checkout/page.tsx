import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { CheckoutProducts, type CheckoutProduct } from "@/components/checkout/CheckoutProducts";
import { Container, Section } from "@/components/ui";
import { paymentsDeps } from "@/lib/payments/deps";
import { getCheckoutAvailability } from "@/lib/payments/http";
import { PRODUCTS } from "@/lib/payments/products";
import { REPORT_CATALOGUE } from "@/lib/reports/catalogue";
import { ROUTES } from "@/lib/routes";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({ title: "Paid report checkout", description: "Checkout for SalaryExit paid reports." }),
  robots: { index: false, follow: false },
};

const linkClass = "inline-flex min-h-11 items-center text-sm font-medium text-accent underline";

export default async function CheckoutPage() {
  // Reading the host makes this page render per request, so it reflects the running configuration.
  const requestHeaders = await headers();
  const hosts = [requestHeaders.get("host"), requestHeaders.get("x-forwarded-host")].filter(
    (host): host is string => Boolean(host)
  );
  const availability = getCheckoutAvailability(await paymentsDeps(), hosts);

  const products: CheckoutProduct[] = Object.values(PRODUCTS).map((product) => ({
    id: product.id,
    name: product.name,
    priceInr: product.amountPaise / 100,
    description: REPORT_CATALOGUE.find((item) => item.id === product.id)?.description ?? "",
  }));

  return (
    <Section className="pt-8 sm:pt-12">
      <Container className="max-w-xl space-y-5">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Paid reports</h1>
          <p className="text-sm text-foreground-secondary">
            A one-time purchase of a PDF built from figures you enter. No subscription. The free calculators stay free.
          </p>
        </header>

        {availability.available ? (
          <>
            {availability.mode === "test" ? (
              <p className="rounded-xl border border-border-strong bg-warning-bg p-4 text-sm font-medium text-warning">
                Test mode: no real money moves.
              </p>
            ) : null}
            <CheckoutProducts products={products} />
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>You pay first, then enter your figures and download. They are not saved.</li>
              <li>Reports are estimates, not tax filing, legal or financial advice.</li>
              <li>There is no account: keep the recovery link shown with your order.</li>
            </ul>
          </>
        ) : (
          <div className="space-y-2 rounded-xl border border-border-strong bg-surface p-4">
            <h2 className="text-lg font-semibold text-foreground">Paid reports are not on sale</h2>
            <p className="text-sm text-foreground-secondary">
              Nothing can be bought here at present and you will not be charged. The calculators and the printable samples
              are free.
            </p>
          </div>
        )}

        <p className="flex flex-wrap gap-x-4">
          <Link href={ROUTES.salaryReports} className={linkClass}>See sample reports</Link>
          <Link href={ROUTES.calculators} className={linkClass}>Free calculators</Link>
          <Link href={ROUTES.checkoutOrder} className={linkClass}>Already bought? Open your order</Link>
          <Link href={ROUTES.contact} className={linkClass}>Payment questions</Link>
        </p>
      </Container>
    </Section>
  );
}
