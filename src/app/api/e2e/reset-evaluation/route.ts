import { revalidateTag } from "next/cache";
import { e2eHooksEnabled } from "@/config";
import {
  CANDLE_HISTORY_CACHE_TAG,
  EVALUATION_CACHE_TAG,
} from "@/server/evaluation";

/**
 * Test-only: drops the shared evaluation, and the cached Candle histories,
 * so the next page load evaluates again. End-to-end scenarios share one
 * server, and with it one cache. It exists only when the server runs with
 * `E2E=1`.
 */
export async function POST() {
  if (!e2eHooksEnabled()) return new Response(null, { status: 404 });
  revalidateTag(EVALUATION_CACHE_TAG, { expire: 0 });
  revalidateTag(CANDLE_HISTORY_CACHE_TAG, { expire: 0 });
  return new Response(null, { status: 204 });
}
