// Lab measurement for before/after comparison. Usage:
//   node scripts/measure-performance.mjs http://localhost:3200 out.json
// Mobile viewport, 4x CPU throttle, cold cache, median of 3 runs. Third-party hosts are blocked.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [base, out] = process.argv.slice(2);
const routes = (process.env.PERF_ROUTES ?? [
  "/",
  "/calculators",
  "/ctc-to-in-hand-calculator",
  "/salary-calculator",
  "/offer-comparison-calculator",
  "/hra-calculator",
  "/lpa/12-lpa-in-hand-salary",
  "/salary-guides/what-affects-in-hand-salary",
  "/salary-hike-calculator",
  "/payslip-analyser",
  "/salary-reports",
].join(",")).split(",");

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const browser = await chromium.launch();
const results = [];

for (const route of routes) {
  const runs = [];
  let status = 0;
  for (let run = 0; run < 3; run += 1) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route(/^(?!http:\/\/(localhost|127\.0\.0\.1))https?:/, (r) => r.abort());
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      window.__lcp = 0;
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    const response = await page.goto(base + route, { waitUntil: "networkidle" });
    status = response?.status() ?? 0;
    runs.push(await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      const sum = (list) => list.reduce((n, r) => n + r.encodedBodySize, 0);
      const scripts = resources.filter((r) => r.name.split("?")[0].endsWith(".js"));
      const nav = performance.getEntriesByType("navigation")[0];
      return {
        jsBytes: sum(scripts),
        jsFiles: scripts.length,
        totalBytes: sum(resources) + nav.encodedBodySize,
        fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
        lcpMs: Math.round(window.__lcp),
        cls: Number(window.__cls.toFixed(3)),
      };
    }));
    await context.close();
  }
  const row = { route, status };
  for (const key of Object.keys(runs[0])) row[key] = median(runs.map((r) => r[key]));
  results.push(row);
  console.log(JSON.stringify(row));
}

await browser.close();
if (out) writeFileSync(out, JSON.stringify(results, null, 2) + "\n");
