"use client";
import { Accordion, Alert, Anchor, Card, Code, Group, Progress, Stack, Text } from "@mantine/core";
import { IconBrandGithub } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { ops } from "@/lib/api";
import type { ActionRun, CmsDeployment, Source, State } from "@/lib/types";
import { useWords } from "./lang";
import { StateBadge, ToneBadge } from "./bits";

export type CmsAnswer = Source<{ items: CmsDeployment[] }>;
export type GithubAnswer = Source<{ runs: ActionRun[]; unreadable?: string[] }>;

/** Whether the CMS deploys now. */
const cmsBusy = (d?: CmsAnswer) => !!d && "items" in d && d.items.some((x) => x.status === "running");

/** The CMS's deployments, read every 3 seconds while one goes on, else every 10: its tab's, and the 正在进行 strip's. */
export const CMS_QUERY = {
  queryKey: ["cms"],
  queryFn: () => ops<CmsAnswer>("/cms"),
  refetchInterval: (q: { state: { data?: CmsAnswer | undefined } }) =>
    cmsBusy(q.state.data) ? 3_000 : 10_000,
};

/** The CMS's own deployments (its builds of the preview, its pushes to production), each with its log's end. */
export function CmsTab({ now }: { now: number }) {
  const w = useWords();
  const cms = useQuery(CMS_QUERY);
  const d = cms.data;
  if (!d) return null;
  if ("error" in d) return <Alert color="red">{w.cms.noData(d.error)}</Alert>;
  if (!d.configured) return <Alert>{w.cms.unset}</Alert>;
  if (!d.items.length) return <Text c="var(--t-text-secondary)">{w.cms.none}</Text>;
  return (
    <Accordion variant="separated" data-testid="cms-list">
      {d.items.map((x) => (
        <Accordion.Item key={x.id} value={String(x.id)}>
          <Accordion.Control>
            <Group justify="space-between" wrap="wrap" gap="xs" pr="sm">
              <Group gap="xs">
                <Text fw={600}>
                  #{x.id} {w.env[x.env as "preview"] ?? x.env} · {w.cmsAction(x.action)}
                </Text>
                <StateBadge state={x.status as State} />
              </Group>
              <Text size="sm" c="var(--t-text-secondary)">
                {[
                  x.by,
                  w.when(x.started_at),
                  w.took(w.span((x.ended_at ? Date.parse(x.ended_at) : now) - Date.parse(x.started_at))),
                  w.files(x.files),
                ].join(" · ")}
              </Text>
            </Group>
          </Accordion.Control>
          <Accordion.Panel>
            <Code block style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {x.log.join("\n") || w.cms.noLog}
            </Code>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}

export const ghState = (r: { status: string; conclusion: string | null }): State =>
  r.status !== "completed"
    ? "running"
    : r.conclusion === "success" || r.conclusion === "skipped"
      ? "done"
      : "failed";

/** GitHub Actions' last runs, read every 20 seconds: its tab's, and the 正在进行 strip's (going-on.tsx). */
export const GITHUB_QUERY = {
  queryKey: ["github"],
  queryFn: () => ops<GithubAnswer>("/github"),
  refetchInterval: 20_000,
};

/** GitHub Actions: each repository's last builds; one going on shows its jobs and how many of their steps are done. */
export function GithubTab({ now }: { now: number }) {
  const w = useWords();
  const gh = useQuery(GITHUB_QUERY);
  const d = gh.data;
  if (!d) return null;
  if ("error" in d) return <Alert color="red">{w.github.noData(d.error)}</Alert>;
  if (!d.configured)
    return (
      <Alert icon={<IconBrandGithub size={18} />} title={w.github.tokenTitle}>
        {w.github.token}
      </Alert>
    );
  return (
    <Stack gap="md" data-testid="github-list">
      {d.unreadable?.length ? (
        <Alert color="yellow" title={w.github.unreadableTitle}>
          <Stack gap={4}>
            {d.unreadable.map((m) => (
              <Text key={m} size="sm">
                {m}
              </Text>
            ))}
            <Text size="sm">{w.github.unreadable}</Text>
          </Stack>
        </Alert>
      ) : null}
      {d.runs.map((r) => {
        const state = ghState(r);
        const steps = (r.jobs ?? []).flatMap((j) => j.steps);
        const finished = steps.filter((s) => s.status === "completed").length;
        return (
          <Card key={`${r.repo}-${r.id}`}>
            <Stack gap="xs">
              <Group justify="space-between" wrap="wrap" gap="xs">
                <Group gap="xs">
                  <Anchor href={r.url} target="_blank" rel="noopener" fw={600}>
                    {r.repo.split("/")[1]} · {r.workflow}
                  </Anchor>
                  <StateBadge state={state} />
                  <ToneBadge tone="muted">{r.branch}</ToneBadge>
                </Group>
                <Text size="sm" c="var(--t-text-secondary)">
                  {w.when(r.started)} ·{" "}
                  {w.took(
                    w.span((state === "running" ? now : Date.parse(r.updated)) - Date.parse(r.started)),
                  )}
                </Text>
              </Group>
              <Text size="sm" style={{ overflowWrap: "anywhere" }}>
                {r.title}
              </Text>
              {state === "running" && steps.length > 0 && (
                <Stack gap={4}>
                  <Progress value={(finished / steps.length) * 100} animated color="var(--t-accent)" />
                  <Text size="xs" c="var(--t-text-secondary)">
                    {w.clauses(
                      (r.jobs ?? []).map((j) =>
                        w.github.jobStep(
                          j.name,
                          j.steps.find((s) => s.status === "in_progress")?.name ?? j.status,
                        ),
                      ),
                    )}
                    {w.github.stepsDone(finished, steps.length)}
                  </Text>
                </Stack>
              )}
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}
