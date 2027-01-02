import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";

describe("IndexNow key route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("serves the configured key from the internal handler", async () => {
    vi.stubEnv("INDEXNOW_KEY", "salaryexit-test-key");
    const { GET } = await import("@/app/api/indexnow-key/route");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("salaryexit-test-key");
  });

  it("rewrites only the configured key file and leaves unknown paths alone", async () => {
    vi.stubEnv("INDEXNOW_KEY", "salaryexit-test-key");
    const rewrites = await nextConfig.rewrites?.();
    expect(rewrites).toEqual([
      { source: "/salaryexit-test-key.txt", destination: "/api/indexnow-key" },
    ]);
  });

  it("does not add a catch-all rewrite when INDEXNOW_KEY is unset", async () => {
    vi.stubEnv("INDEXNOW_KEY", "");
    const rewrites = await nextConfig.rewrites?.();
    expect(rewrites).toEqual([]);
  });
});
