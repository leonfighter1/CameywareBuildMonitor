// RecordsList (S93): one list of records for 部署记录, 从页面发起的部署 and 检查记录: chips by state with counts, search,
// pages (and their size where asked), the empty words; never a 删除.
import { describe, expect, it } from "vitest";
import { CHECKS } from "@/lib/checks.fixtures";
import type { Check, CheckState, Page } from "@/lib/types";
import { AREA_WORDS } from "@/lib/words";
import { render, textOf } from "../test/render";
import { RecordsList } from "./records-list";

const STATES: readonly CheckState[] = ["running", "passed", "failed", "stopped"];
const key = (perPage = 10) => ["checks", {}, "", "", 1, perPage];

function list(page: Page<CheckState, Check>, perPages = false, seen?: (n: number, state: string) => void) {
  return render(
    <RecordsList<CheckState, Check>
      name="checks"
      path="/checks"
      states={STATES}
      words={AREA_WORDS}
      placeholder="搜索"
      none="还没有检查记录。"
      nothing="没有符合条件的检查。"
      refetch={() => 15_000}
      perPages={perPages}
    >
      {(items, state) => {
        seen?.(items.length, state);
        return items.map((c) => <p key={c.id}>{`row ${c.id.slice(0, 8)}`}</p>);
      }}
    </RecordsList>,
    [[key(), page]],
  );
}

describe("a list of records", () => {
  it("shows chips by state with each one's count, 全部 first, and the page's items through its children", () => {
    let seen: [number, string] | undefined;
    const html = list(CHECKS, true, (n, s) => (seen = [n, s]));
    const text = textOf(html);
    expect(text).toContain("全部 5");
    expect(text).toContain("进行中 0");
    expect(text).toContain("通过 3");
    expect(text).toContain("失败 1");
    expect(text).toContain("已停止 1");
    expect(text).toContain("row 5c2bcd8b");
    expect(seen).toEqual([5, ""]);
    expect(html).toContain('data-testid="checks-search"');
    // The page's size where asked (10 at first), no pages for one page, and nothing to delete.
    expect(html).toContain('data-testid="checks-per-page"');
    expect(html).toContain('value="每页 10 条"');
    expect(html).not.toContain("mantine-Pagination");
    expect(text).not.toContain("删除");
  });

  it("leaves the size picker out unless asked, and pages a long list", () => {
    const long = { ...CHECKS, total: 25, page: 2 };
    const html = list(long);
    expect(html).not.toContain('data-testid="checks-per-page"');
    expect(html).toContain("mantine-Pagination");
    expect(textOf(html)).toMatch(/1 2 3/);
  });

  it("says there are none at all, or none that match", () => {
    const empty = {
      items: [],
      counts: { running: 0, passed: 0, failed: 0, stopped: 0 },
      total: 0,
      page: 1,
      per_page: 10,
    };
    expect(textOf(list({ ...empty, all: 0 }))).toContain("还没有检查记录。");
    expect(textOf(list({ ...empty, all: 5 }))).toContain("没有符合条件的检查。");
  });
});
