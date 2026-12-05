// A list of records' query (S93: RecordsList, one home for 部署记录, 从页面发起的部署 and 检查记录).
import { describe, expect, it } from "vitest";
import { countAll, pagesOf, PER_PAGES, recordsParams } from "./records";

describe("a list of records' query", () => {
  it("asks for the page, its size, and the state and words only when set, after what the list always asks", () => {
    expect(recordsParams({ env: "preview" }, { page: 1, perPage: 10, state: "", q: "" }).toString()).toBe(
      "env=preview&page=1&per_page=10",
    );
    expect(recordsParams({}, { page: 3, perPage: 50, state: "failed", q: "auth 测试" }).toString()).toBe(
      "page=3&per_page=50&state=failed&q=auth+%E6%B5%8B%E8%AF%95",
    );
  });

  it("counts its pages (one at least) and 全部 over the states shown", () => {
    expect(pagesOf({ total: 0, per_page: 10 })).toBe(1);
    expect(pagesOf({ total: 21, per_page: 10 })).toBe(3);
    expect(pagesOf({ total: 50, per_page: 50 })).toBe(1);
    expect(
      countAll({ running: 1, passed: 3, failed: 1, stopped: 1 }, ["running", "passed", "failed", "stopped"]),
    ).toBe(6);
    const counts: Record<"running" | "done" | "failed", number> = { running: 1, done: 2, failed: 4 };
    expect(countAll(counts, ["done", "failed"])).toBe(6);
  });

  it("offers the sizes the backend allows", () => {
    expect(PER_PAGES).toEqual([10, 20, 50]);
  });
});
