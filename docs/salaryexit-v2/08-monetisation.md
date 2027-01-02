# Monetisation

Nothing new is on sale. Core calculators are free. Live payment collection is disabled.

| Offer | Price | State |
|---|---|---|
| Calculators | Free | Built locally |
| Salary or payslip report | ₹99 | Fictional samples downloadable; not on sale |
| Offer comparison report | ₹149 | Same |
| Negotiation pack | ₹249 | Free printable draft exists; paid pack not on sale |
| Salary review (Topmate) | ₹499 plus platform fees | Existing link, behind its existing flag |
| Recruiter plan | ₹999 a month | Demo only; no billing |
| Business embed or API | Custom | Enquiry link; API off by default |

Prices are central in `lib/reports/catalogue.ts`. Checkout, order, webhook and download routes exist and fail closed without `NEXT_PUBLIC_ENABLE_PAID_REPORTS`, `DATABASE_URL` and secrets. Live keys are refused unless `PAYMENTS_LIVE_MODE_ENABLED=true`.

## Turning payments on

Follow `15-payment-activation.md`. Still required before any sale:

1. Hosted Postgres and migrations.
2. Razorpay **test** keys first; live keys stay refused until deliberately enabled.
3. Legal advice on the E-Commerce rules in force from 1 January 2027, refund terms and GST.
4. A preview with sales still off until the owner authorises a test checkout.
