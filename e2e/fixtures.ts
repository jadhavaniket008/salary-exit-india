import { test as base, expect } from "@playwright/test";

/**
 * Shared browser-test fixture. Automated runs must not reach production analytics or ads,
 * and every test fails on an uncaught page error.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  context: async ({ context }, runFixture) => {
    await context.route(
      /googletagmanager\.com|google-analytics\.com|googlesyndication\.com|doubleclick\.net|plausible\.io|ezoic/,
      (route) => route.abort(),
    );
    await runFixture(context);
  },
  pageErrors: [
    async ({ page }, runFixture) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await runFixture(errors);
      expect(errors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
