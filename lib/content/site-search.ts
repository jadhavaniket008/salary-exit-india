/**
 * Search matching. Client-safe: the index itself is built on the server
 * (site-search-index.ts) so content configs stay out of the browser bundle.
 */

export type SearchItem = {
  title: string;
  href: string;
  category: "Calculator" | "Tool" | "Goal" | "Guide" | "Landing" | "Hub";
  keywords: string;
};

/** Every word must appear somewhere; items whose title matches come first. */
export function searchSite(index: readonly SearchItem[], query: string, limit = 14): SearchItem[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return index.slice(0, 10);
  const inTitle: SearchItem[] = [];
  const elsewhere: SearchItem[] = [];
  for (const item of index) {
    const title = item.title.toLowerCase();
    const text = `${title} ${item.keywords.toLowerCase()} ${item.category.toLowerCase()}`;
    if (!words.every((word) => text.includes(word))) continue;
    (words.every((word) => title.includes(word)) ? inTitle : elsewhere).push(item);
  }
  return [...inTitle, ...elsewhere].slice(0, limit);
}
