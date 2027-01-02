import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canonicalToolId, resetAnalyticsDedupe, trackEvent } from "@/lib/analytics/events";
import { TOOL_REGISTRY } from "@/lib/tools/registry";

describe("event layer deduplication and tool ids", () => {
  const gtag = vi.fn();

  beforeEach(() => {
    gtag.mockClear();
    resetAnalyticsDedupe();
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "false");
    vi.stubGlobal("window", { gtag });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends each event once per parameter set", () => {
    trackEvent("scenario_loaded", { tool: "challenge", scenario_id: "a" });
    trackEvent("scenario_loaded", { tool: "challenge", scenario_id: "a" });
    trackEvent("scenario_loaded", { tool: "challenge", scenario_id: "b" });
    expect(gtag).toHaveBeenCalledTimes(2);
  });

  it("does not remember an event that no provider received", () => {
    vi.stubGlobal("window", {});
    trackEvent("calculator_view", { tool: "hra" });
    vi.stubGlobal("window", { gtag });
    trackEvent("calculator_view", { tool: "hra" });
    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "calculator_view", { tool: "hra" });
  });

  it("reports camel-case registry ids under one kebab-case id", () => {
    trackEvent("calculator_view", { tool: "cityComparison" });
    trackEvent("calculator_view", { tool: "city-comparison" });
    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "calculator_view", { tool: "city-comparison" });
    for (const tool of Object.values(TOOL_REGISTRY)) expect(canonicalToolId(tool.id)).toMatch(/^[a-z0-9-]+$/);
  });
});
