"use client";

import { ErrorPage } from "@/components/error-page";

/**
 * Catches whatever escapes the dashboard's section boundaries, inside the
 * root layout. React reports the error to the console.
 */
export default function SegmentError() {
  return <ErrorPage />;
}
