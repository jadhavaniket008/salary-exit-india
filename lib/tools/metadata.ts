import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getTool, type ToolId } from "@/lib/tools/registry";

export function toolMetadata(id: ToolId): Metadata {
  const tool = getTool(id);
  const metadata = buildPageMetadata(
    { title: tool.seoTitle, description: tool.seoDescription, keywords: tool.keywords },
    { canonicalPath: tool.path }
  );
  // Non-indexable tools stay crawlable for links but out of search results.
  return tool.indexable ? metadata : { ...metadata, robots: { index: false, follow: true } };
}
