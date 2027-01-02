import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { TOOL_REGISTRY } from "@/lib/tools/registry";

describe("sitemap tool routes", () => {
  const paths = sitemap().map((entry) => new URL(entry.url).pathname);

  it("lists every indexable tool once and no non-indexable tool", () => {
    for (const tool of Object.values(TOOL_REGISTRY)) {
      expect(paths.filter((path) => path === tool.path)).toHaveLength(tool.indexable ? 1 : 0);
    }
  });
});
