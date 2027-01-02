import type { Metadata } from "next";
import { OrderStatusView } from "@/components/checkout/OrderStatusView";
import { CURRENT_KEY } from "@/components/checkout/order-storage";
import { Container, Section } from "@/components/ui";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({ title: "Your order", description: "Payment status and report download." }),
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Runs while the page is parsed, before any analytics script reads the address:
 * moves a recovery link’s fragment into session storage and removes it.
 */
const RECOVERY_SCRIPT = `(function(){try{var p=new URLSearchParams(location.hash.slice(1));var o=p.get("o"),k=p.get("k");if(!o||!k)return;sessionStorage.setItem(${JSON.stringify(
  CURRENT_KEY
)},JSON.stringify({orderId:o,accessKey:k}));history.replaceState(null,"",location.pathname);}catch(e){}})();`;

export default function OrderPage() {
  return (
    <Section className="pt-8 sm:pt-12">
      <script dangerouslySetInnerHTML={{ __html: RECOVERY_SCRIPT }} />
      <Container className="max-w-xl space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Your order</h1>
        <noscript>
          <p className="text-sm text-foreground-secondary">Turn on JavaScript to see your order, or contact us.</p>
        </noscript>
        <OrderStatusView />
      </Container>
    </Section>
  );
}
