import { NextResponse } from "next/server";
import { getIndexNowKey } from "@/lib/indexnow";

/**
 * Internal IndexNow ownership response. Public URL remains `/{INDEXNOW_KEY}.txt`
 * via a next.config rewrite so unknown single-segment pages still render the
 * site not-found UI instead of being swallowed by a catch-all route handler.
 */
export async function GET() {
  const key = getIndexNowKey();
  if (!key) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
