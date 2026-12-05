// S93: a check's progress by its test files and steps done of all (the owner, 2026-11-29: 「要求harness的progress 按照
// 文件进度来就行，无需按照时间进度」), on the preview's real checks and on one going on.
import { describe, expect, it } from "vitest";
import { areaProgressOf, checkProgressOf } from "./check-progress";
import { CHECKS } from "./checks.fixtures";
import type { AreaRun, Check } from "./types";

const real = (id: string) => CHECKS.items.find((c) => c.id.startsWith(id))!;
const area = (over: Partial<AreaRun>): AreaRun => ({
  repo: "cameyware_api",
  area: "auth",
  state: "running",
  gates: [],
  files_done: 0,
  files: 0,
  estimate: false,
  steps: 0,
  steps_done: 0,
  ended_gates: [],
  failures: [],
  ...over,
});

describe("a check's progress", () => {
  it("is full once passed (5c2bcd8b: build-monitor 5/5)", () => {
    const p = checkProgressOf(real("5c2bcd8b"));
    expect(p).toMatchObject({ overall: 100, done: 5, all: 5 });
    expect(p.areas).toEqual([
      {
        key: "cameyware_api/build-monitor",
        repo: "cameyware_api",
        area: "build-monitor",
        state: "passed",
        share: 100,
        done: 5,
        all: 5,
      },
    ]);
  });

  it("counts a gate without test files as one step, and stays where a failure left it (2df3df7b: lint failed)", () => {
    const p = checkProgressOf(real("2df3df7b"));
    // 11 test files never run, lint's step done of its 2.
    expect(p).toMatchObject({ done: 1, all: 13 });
    expect(p.overall).toBeCloseTo(100 / 13, 5);
    expect(p.areas[0]).toMatchObject({ state: "failed", done: 1, all: 13 });
  });

  it("shows how far a stopped one got (9e932d2f: website-cms 8 of 13)", () => {
    const p = checkProgressOf(real("9e932d2f"));
    expect(p).toMatchObject({ done: 8, all: 13 });
    expect(p.areas[0]!.share).toBeCloseTo((8 / 13) * 100, 5);
  });

  it("adds the ticked areas' files and steps for the whole, and is never full while it goes on", () => {
    const going: Pick<Check, "state" | "areas"> = {
      state: "running",
      areas: [
        area({ area: "lint", state: "passed", steps: 1, steps_done: 1 }),
        area({ files: 10, files_done: 10 }),
        area({ area: "website-cms", state: "waiting", files: 13 }),
      ],
    };
    const p = checkProgressOf(going);
    expect(p).toMatchObject({ done: 11, all: 24 });
    expect(p.overall).toBeCloseTo((11 / 24) * 100, 5);
    // Its files all done, its harness not ended yet (an audit after them): 99, not 100.
    expect(p.areas[1]).toMatchObject({ state: "running", share: 99, done: 10, all: 10 });
    expect(p.areas[2]).toMatchObject({ state: "waiting", share: 0, done: 0, all: 13 });
    expect(checkProgressOf({ state: "running", areas: [area({ files: 2, files_done: 2 })] }).overall).toBe(
      99,
    );
  });

  it("counts a passed area whole even when the glob's estimate was more than its runners ran", () => {
    expect(
      areaProgressOf(area({ state: "passed", files: 12, files_done: 11, estimate: true })),
    ).toMatchObject({
      share: 100,
      done: 12,
      all: 12,
    });
    // An area that never said its size yet: nothing to show, no division by nothing.
    expect(areaProgressOf(area({ state: "waiting" }))).toMatchObject({ share: 0, done: 0, all: 0 });
    expect(checkProgressOf({ state: "failed", areas: [] }).overall).toBe(0);
  });
});
