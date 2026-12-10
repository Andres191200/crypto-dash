import { revalidateTag } from "next/cache";
import { EVALUATION_CACHE_TAG } from "@/server/evaluation";

/**
 * Test-only: drops the shared evaluation so the next page load evaluates
 * again. End-to-end scenarios share one server, and with it one cache.
 * It exists only when the server runs with `E2E=1`.
 */
export async function POST() {
  if (process.env.E2E !== "1") return new Response(null, { status: 404 });
  revalidateTag(EVALUATION_CACHE_TAG, { expire: 0 });
  return new Response(null, { status: 204 });
}
