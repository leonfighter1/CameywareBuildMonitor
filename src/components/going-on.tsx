"use client";
import { Card, Grid, Group, Stack, Text } from "@mantine/core";
import { IconCircleCheck } from "@tabler/icons-react";
import { checkProgressOf } from "@/lib/check-progress";
import { useGlide } from "@/lib/glide";
import { progressOf } from "@/lib/progress";
import type { CheckAreas, Env, Job, Overview } from "@/lib/types";
import { type Words, WORDS } from "@/lib/words";
import { goingOn } from "./checks";
import { OverallBar } from "./run-card";
import { useWords } from "./lang";
import { type CmsAnswer, ghState, type GithubAnswer } from "./sources";

/**
 * What goes on now (the owner, 2026-12-05: 「添加正在运行的标签」, 「对于所有正在运行或者正在部署的工作条要显示到tabs下方也就是
 * 内容的最上方……没有工作内容时可以显示现在没有工作的内容」): one home for the tabs' 运行中 and the strip under them.
 */

export type Tab = "preview" | "production" | "checks" | "cms" | "github";

/** A piece of work going on: its tab, its name, how far (0–100, when known), what it does now, since when. */
export interface Work {
  tab: Tab;
  key: string;
  name: string;
  share?: number;
  stage?: string;
  since?: string;
}

const activeJob = (j: Job | null) => (j && (j.state === "queued" || j.state === "running") ? j : undefined);

/**
 * Everything going on at [now]: each environment's deploy (its progress as its card's) or one asked for it, waiting; the
 * check (from the page or a terminal: the areas' answer has it) or one asked for; the CMS's deploys; GitHub's runs (their
 * steps done of all). The answers not read yet count as nothing going on. In [w]'s words (中文 unless given).
 */
export function workNow(
  o: Overview,
  areas: CheckAreas | undefined,
  cms: CmsAnswer | undefined,
  github: GithubAnswer | undefined,
  now: number,
  w: Words = WORDS.zh,
): Work[] {
  const work: Work[] = [];
  const job = activeJob(o.job);
  for (const env of ["preview", "production"] as Env[]) {
    const { running, estimate, overlap } = o.envs[env];
    const name = job?.kind === "switch" ? w.going.switch(env) : w.going.deploy(env);
    if (running) {
      const p = progressOf(running, estimate, now, overlap);
      const going = [
        ...p.categories.filter((c) => c.state === "running").map((c) => w.categoryName(c.category)),
        ...running.steps.filter((s) => s.state === "running" && s.kind === "local").map(w.stepTitle),
      ];
      work.push({
        tab: env,
        key: `run-${running.id}`,
        name,
        share: p.overall,
        ...(going.length && { stage: w.list(going) }),
        since: running.started,
      });
    } else if (job?.env === env)
      work.push({ tab: env, key: `job-${job.id}`, name, stage: w.job[job.state], since: job.requested });
  }
  const check = areas?.check;
  if (check) {
    const what = goingOn(check)?.what;
    work.push({
      tab: "checks",
      key: `check-${check.id}`,
      name: w.going.check,
      share: checkProgressOf(check).overall,
      ...(what && { stage: what }),
      since: check.started,
    });
  } else if (job?.kind === "check")
    work.push({
      tab: "checks",
      key: `job-${job.id}`,
      name: w.going.check,
      stage: w.job[job.state],
      since: job.requested,
    });
  if (cms && "items" in cms)
    for (const d of cms.items.filter((x) => x.status === "running"))
      work.push({
        tab: "cms",
        key: `cms-${d.id}`,
        name: `CMS ${w.cmsAction(d.action)}`,
        stage: `#${d.id} · ${d.by}`,
        since: d.started_at,
      });
  if (github && "runs" in github)
    for (const r of github.runs.filter((x) => ghState(x) === "running")) {
      const steps = (r.jobs ?? []).flatMap((j) => j.steps);
      const step = steps.find((s) => s.status === "in_progress")?.name;
      work.push({
        tab: "github",
        key: `gh-${r.repo}-${r.id}`,
        name: `${r.repo.split("/")[1] ?? r.repo} · ${r.workflow}`,
        ...(steps.length && {
          share: (steps.filter((s) => s.status === "completed").length / steps.length) * 100,
        }),
        stage: step ?? r.title,
        since: r.started,
      });
    }
  return work;
}

/** A piece of work on a line: its name and what it does now, its bar (when how far is known), %, time. */
function WorkRow({ w, now }: { w: Work; now: number }) {
  const words = useWords();
  const shown = useGlide(w.share ?? 0);
  return (
    <Grid gap="xs" align="center" data-testid="going-row">
      <Grid.Col span={{ base: 12, sm: 5 }}>
        <Group gap="xs" wrap="nowrap">
          <span className="cy-dot" aria-hidden style={{ flexShrink: 0 }} />
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={700}>
              {w.name}
            </Text>
            {w.stage && (
              <Text size="xs" c="var(--t-text-secondary)" truncate title={w.stage}>
                {w.stage}
              </Text>
            )}
          </Stack>
        </Group>
      </Grid.Col>
      {w.share !== undefined ? (
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <OverallBar value={shown} live label={w.name} testId="going-bar" compact />
        </Grid.Col>
      ) : (
        // No bar: nothing in its place on a phone; on a wider screen the rest keeps to its column.
        <Grid.Col span={{ base: 12, sm: 4 }} display={{ base: "none", sm: "block" }} />
      )}
      <Grid.Col span={{ base: 12, sm: 3 }}>
        <Group gap="sm" justify="flex-end" wrap="nowrap">
          <Text size="xs" c="var(--t-text-secondary)" className="cy-digits" style={{ whiteSpace: "nowrap" }}>
            {[
              w.share !== undefined && `${Math.round(shown)}%`,
              w.since && words.elapsed(words.span(Math.max(0, now - Date.parse(w.since)))),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </Group>
      </Grid.Col>
    </Grid>
  );
}

/**
 * 正在进行 under the tabs: the open tab's own work alone (the owner, 2026-12-05: 「正在进行只管自己这一块」; the other
 * tabs say theirs with 运行中), each piece on a line (WorkRow; its card below stops it), or one quiet line when none.
 */
export function GoingOnStrip({ work, now }: { work: Work[]; now: number }) {
  const w = useWords();
  return (
    <Card
      component="section"
      py="sm"
      mb="lg"
      aria-label={w.going.label}
      className={work.length ? "cy-live" : undefined}
      data-testid="going-on"
    >
      {work.length === 0 ? (
        <Group gap="xs">
          <IconCircleCheck size={16} color="var(--t-text-muted)" />
          <Text size="sm" c="var(--t-text-secondary)" data-testid="going-none">
            {w.going.none}
          </Text>
        </Group>
      ) : (
        <Stack gap="sm">
          <Text size="xs" fw={700} className="cy-overline">
            {w.going.count(work.length)}
          </Text>
          {work.map((x) => (
            <WorkRow key={x.key} w={x} now={now} />
          ))}
        </Stack>
      )}
    </Card>
  );
}
