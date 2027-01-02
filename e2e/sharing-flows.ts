import type { Page } from "@playwright/test";
import { SECRET_AMOUNT } from "./card-helpers";

export type ShareFlow = {
  id: string;
  path: string;
  /** When og:image is served from a parent segment (e.g. wrapped year page). */
  ogPath?: string;
  prepare: (page: Page) => Promise<void>;
};

async function calculate(page: Page): Promise<void> {
  await page.locator("form").getByRole("button", { name: "Calculate", exact: true }).click();
}

export const SHARE_FLOWS: ShareFlow[] = [
  {
    id: "salary-calculator",
    path: "/salary-calculator",
    prepare: async (page) => {
      await page.locator("#gross").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "salary-reality-check",
    path: "/salary-reality-check",
    prepare: async (page) => {
      await page.locator("#ctc").fill(SECRET_AMOUNT);
      await page.locator("#rent").fill("45000");
    },
  },
  {
    id: "ctc-to-in-hand",
    path: "/ctc-to-in-hand-calculator",
    prepare: async (page) => {
      await page.locator("#ctc").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "tax-regime",
    path: "/old-vs-new-tax-regime-calculator",
    prepare: async (page) => {
      await page.locator("#gross").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "hra",
    path: "/hra-calculator",
    prepare: async (page) => {
      await page.locator("#basic").fill("800000");
      await page.locator("#da").fill("0");
      await page.locator("#hra").fill("360000");
      await page.locator("#rent").fill("300000");
      await page.getByRole("checkbox", { name: /50% city/ }).check();
      await calculate(page);
    },
  },
  {
    id: "offer-comparison",
    path: "/offer-comparison-calculator",
    prepare: async (page) => {
      const ctc = page.getByLabel("Annual CTC (₹)");
      const ih = page.getByLabel("Est. monthly in-hand (₹)");
      await ctc.nth(0).fill(SECRET_AMOUNT);
      await ih.nth(0).fill("95000");
      await ctc.nth(1).fill("1300000");
      await ih.nth(1).fill("88000");
      await calculate(page);
    },
  },
  {
    id: "salary-hike",
    path: "/salary-hike-calculator",
    prepare: async (page) => {
      await page.locator("#old").fill("1000000");
      await page.locator("#new").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "reverse-salary",
    path: "/reverse-salary-calculator",
    prepare: async (page) => {
      await page.locator("#target-in-hand").fill("85000");
      await page.locator("#pt").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "city-comparison",
    path: "/salary-city-comparison-calculator",
    prepare: async (page) => {
      await page.getByRole("button", { name: /Pune vs/ }).click();
    },
  },
  {
    id: "salary-benchmark",
    path: "/salary-benchmark-india",
    prepare: async (page) => {
      await page.locator("#afford-ctc").fill(SECRET_AMOUNT);
      await page.locator("#afford-expenses").fill("55000");
    },
  },
  {
    id: "resignation",
    path: "/resignation-calculator",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
    },
  },
  {
    id: "challenge",
    path: "/challenge",
    prepare: async (page) => {
      await page.getByText("Option A", { exact: true }).click();
      await page.getByRole("button", { name: "Reveal the answer" }).click();
    },
  },
  {
    id: "salary-wrapped",
    path: "/salary-wrapped/2026",
    ogPath: "/salary-wrapped",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
      await page.getByRole("button", { name: /Show my Salary Wrapped/ }).click();
      for (let i = 0; i < 12; i += 1) {
        if (await page.getByRole("button", { name: "Create result card" }).isVisible()) break;
        const next = page.getByRole("button", { name: "Next" });
        if (await next.isDisabled()) break;
        await next.click();
      }
    },
  },
  {
    id: "labour-code-salary",
    path: "/labour-code-salary-calculator",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
    },
  },
  {
    id: "budget-salary",
    path: "/budget-2027-salary-calculator",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
    },
  },
  {
    id: "salary-structure",
    path: "/salary-structure-optimiser",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
    },
  },
  {
    id: "government-salary",
    path: "/government-salary",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).first().click();
    },
  },
  {
    id: "job-switch-tax",
    path: "/job-switch-tax-calculator",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example" }).click();
    },
  },
  {
    id: "form16-reconciliation",
    path: "/form-16-reconciliation",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Illustrative: changed jobs" }).click();
    },
  },
  {
    id: "epf",
    path: "/epf-calculator",
    prepare: async (page) => {
      await page.locator("#wage").fill(SECRET_AMOUNT);
      await calculate(page);
    },
  },
  {
    id: "salary-negotiation",
    path: "/salary-negotiation",
    prepare: async (page) => {
      await page.getByRole("button", { name: "Load example (illustrative)" }).click();
    },
  },
];

export const SHAREABLE_OG_ROUTES = SHARE_FLOWS.map((f) => f.ogPath ?? f.path);