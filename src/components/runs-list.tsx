"use client";
import type { Env, Expected, Run, State } from "@/lib/types";
import { STATE_WORDS } from "@/lib/words";
import { RecordsList } from "./records-list";
import { RunCard, RunRow } from "./run-card";

const STATES: readonly State[] = ["running", "done", "failed"];

/**
 * An environment's runs: in pages, by state with each one's count, searched by file, service or version (RecordsList).
 * A run is a log: none is deleted here (90 days kept). [estimate]: the environment's (S86), so a run going on shows as
 * the one at the top does (the owner, 2026-11-27: 「这两个进度显示不一样」); [canStop] the same.
 */
export function RunsList({
  env,
  now,
  estimate,
  overlap,
  canStop = false,
}: {
  env: Env;
  now: number;
  estimate?: Expected[] | null;
  overlap?: number;
  canStop?: boolean;
}) {
  return (
    <RecordsList<State, Run>
      name="runs"
      path="/runs"
      fixed={{ env }}
      states={STATES}
      words={STATE_WORDS}
      placeholder="搜索文件、服务、版本、电脑或部署人"
      none="还没有部署记录。"
      nothing="没有符合条件的部署。"
      refetch={() => 15_000}
    >
      {(items, state) =>
        // The run going on is at the top of the page: here only when 进行中 is asked for, with its ring; an ended one on
        // a line of its own (RunRow).
        items
          .filter((r) => state === "running" || r.state !== "running")
          .map((r) =>
            r.state === "running" ? (
              <RunCard key={r.id} run={r} now={now} estimate={estimate} overlap={overlap} canStop={canStop} />
            ) : (
              <RunRow key={r.id} run={r} />
            ),
          )
      }
    </RecordsList>
  );
}
