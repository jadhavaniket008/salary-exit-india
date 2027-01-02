import { expect, it, vi } from "vitest";
import { AsyncLocalStorage } from "node:async_hooks";
import nextConfig from "../next.config";

it("repairs campaign URLs without redirecting unrelated routes", async () => {
  vi.stubGlobal("AsyncLocalStorage", AsyncLocalStorage);
  try {
    const { unstable_getResponseFromNextConfig: request } = await import("next/experimental/testing/server");
    const base = "https://www.salaryexit.in/";
    const offer = "offer-comparison-calculator";
    for (const [path, target] of [
      [offer + "%EF%BF%BD", offer], [offer + "%20", offer], [offer + ".", offer],
      ["offer", offer], ["compare", offer], ["hike", "salary-hike-calculator"],
      ["review", "reports/job-offer-review-sample"], [offer, ""],
      ["offer%EF%BF%BD", offer], [offer + "%EF%BF%BD", offer],
      ["api/orders%20", ""], ["unknown.", ""], [offer + "/other", ""],
    ]) {
      const query = "?utm_source=instagram";
      const response = await request({ url: base + path + query, nextConfig });
      expect(response.headers.get("location"), path).toBe(target ? base + target + query : null);
    }
  } finally {
    vi.unstubAllGlobals();
  }
}, 30_000);
