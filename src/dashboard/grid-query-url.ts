import {
  defaultGridQuery,
  type GridQuery,
  type SortCriterion,
  type SortDirection,
} from "@/dashboard/dashboard-model";

const SORT_CRITERIA: readonly SortCriterion[] = ["change", "name", "volume"];
const SORT_DIRECTIONS: readonly SortDirection[] = ["asc", "desc"];

/**
 * The visitor's grid query as it lives in the URL: the search as `q`, the
 * sort as `sort` and `dir`. A value that is the default is left out, so the
 * plain dashboard has a plain URL. Parameters that aren't the grid's (e.g.
 * `interval`) are kept.
 */
export function readGridQuery(params: {
  get(name: string): string | null;
}): GridQuery {
  const search = params.get("q") ?? defaultGridQuery.search;
  const sort = SORT_CRITERIA.find((criterion) => criterion === params.get("sort"));
  if (!sort) return { ...defaultGridQuery, search };
  const direction =
    SORT_DIRECTIONS.find((dir) => dir === params.get("dir")) ??
    naturalDirection(sort);
  return { search, sort, direction };
}

/** Writes `query` into `params`, in place; other parameters are kept. */
export function writeGridQuery(
  params: URLSearchParams,
  query: GridQuery,
): void {
  if (query.search === defaultGridQuery.search) params.delete("q");
  else params.set("q", query.search);
  if (query.sort === "default") {
    params.delete("sort");
    params.delete("dir");
  } else {
    params.set("sort", query.sort);
    params.set("dir", query.direction);
  }
}

/**
 * The direction a criterion starts in when picked: the top of the market
 * for live values, A–Z for Name.
 */
export function naturalDirection(sort: SortCriterion): SortDirection {
  return sort === "name" ? "asc" : "desc";
}
