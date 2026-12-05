/**
 * A check's progress (禄命秘解 S93; the owner, 2026-11-29: 「要求harness的progress 按照文件进度来就行，无需按照时间进度」):
 * each area's ring by its test files and steps done of all it has (a gate without test files, lint or a build, is one
 * step), the whole by those of all the ticked areas'. No 通常 and no 预计还要: each area's time is in its record.
 */
import type { AreaRun, AreaState, Check } from "./types";

export interface AreaProgress {
  key: string;
  repo: string;
  area: string;
  state: AreaState;
  /** 0–100. */
  share: number;
  /** Its test files and steps done, and of all. */
  done: number;
  all: number;
}

export interface CheckProgress {
  /** 0–100: never full while the check goes on. */
  overall: number;
  done: number;
  all: number;
  areas: AreaProgress[];
}

/** A share going on fills to this at most until it ends (its files all done, a gate may still run). */
const MOST = 99;

const shareOf = (done: number, all: number) => (all > 0 ? (Math.min(done, all) / all) * 100 : 0);

/** An area's files and steps done of all, and its share: full once passed, as far as it got otherwise (never full going on). */
export function areaProgressOf(a: AreaRun): AreaProgress {
  const all = a.files + a.steps;
  // Passed, all of it is done (a glob's estimate may have counted a file no runner ran).
  const done = a.state === "passed" ? all : Math.min(all, a.files_done + a.steps_done);
  const share =
    a.state === "passed"
      ? 100
      : a.state === "running"
        ? Math.min(MOST, shareOf(done, all))
        : shareOf(done, all);
  return { key: `${a.repo}/${a.area}`, repo: a.repo, area: a.area, state: a.state, share, done, all };
}

/**
 * [check]'s progress: each area's (areaProgressOf), and the whole by the files and steps done of all of them; full once
 * it passed, never full while it goes on.
 */
export function checkProgressOf(check: Pick<Check, "state" | "areas">): CheckProgress {
  const areas = check.areas.map(areaProgressOf);
  const done = areas.reduce((n, a) => n + a.done, 0);
  const all = areas.reduce((n, a) => n + a.all, 0);
  const overall =
    check.state === "passed"
      ? 100
      : check.state === "running"
        ? Math.min(MOST, shareOf(done, all))
        : shareOf(done, all);
  return { overall, done, all, areas };
}
