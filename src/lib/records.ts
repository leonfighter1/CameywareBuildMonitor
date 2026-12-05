/**
 * A list of records' query (部署记录, 从页面发起的部署, 检查记录: RecordsList): the page asked for, its size, the state
 * picked and the words searched, beside what the list always asks ([fixed]: an environment).
 */
import type { Page } from "./types";

/** The sizes a page of records can be (S93: 10, 20 or 50, as the backend allows). */
export const PER_PAGES = [10, 20, 50] as const;

export interface RecordsQuery {
  page: number;
  perPage: number;
  state: string;
  q: string;
}

/** The query string: [fixed] first, then the page, its size and, when set, the state and the words. */
export const recordsParams = (fixed: Record<string, string>, x: RecordsQuery) =>
  new URLSearchParams({
    ...fixed,
    page: String(x.page),
    per_page: String(x.perPage),
    ...(x.state && { state: x.state }),
    ...(x.q && { q: x.q }),
  });

/** How many pages [d] has. */
export const pagesOf = (d: Pick<Page<string, unknown>, "total" | "per_page">) =>
  Math.max(1, Math.ceil(d.total / d.per_page));

/** 全部's count: the records of every state in [states] that match the words. */
export const countAll = <S extends string>(counts: Record<S, number>, states: readonly S[]) =>
  states.reduce((n, s) => n + (counts[s] ?? 0), 0);
