import { defaultGridQuery, type GridQuery } from "@/dashboard/dashboard-model";

/**
 * The visitor's grid query as it lives in the URL: the search as `q`. A
 * value that is the default is left out, so the plain dashboard has a plain
 * URL. Parameters that aren't the grid's (e.g. `interval`) are kept.
 */
export function readGridQuery(params: {
  get(name: string): string | null;
}): GridQuery {
  return { search: params.get("q") ?? defaultGridQuery.search };
}

/** Writes `query` into `params`, in place; other parameters are kept. */
export function writeGridQuery(
  params: URLSearchParams,
  query: GridQuery,
): void {
  if (query.search === defaultGridQuery.search) params.delete("q");
  else params.set("q", query.search);
}
