"use client";
import {
  Accordion,
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Grid,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconAlertTriangle, IconChecklist, IconFolder, IconListDetails } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useCallback, useEffect, useState } from "react";
import { ops } from "@/lib/api";
import { areaProgressOf, checkProgressOf } from "@/lib/check-progress";
import { useGlide } from "@/lib/glide";
import type { AreaKey, AreaRun, Check, CheckAreas, CheckState, Job, Overview } from "@/lib/types";
import { type Words, WORDS } from "@/lib/words";
import { CheckBadge, JobBadge, ToneBadge } from "./bits";
import { Commits, Heading, Output, Wake } from "./deploy";
import { useWords } from "./lang";
import { RecordsList } from "./records-list";
import { Figure, OverallBar, StageRing } from "./run-card";
import { problem, StopButton } from "./stop";
import { AllBox, TickGrid } from "./tick-grid";

/**
 * 检查 (禄命秘解's tech plan S93; the owner, 2026-11-29: 「harness test可以做一个单独的progress监控提供给monitor吗」,
 * 「要求harness的progress 按照文件进度来就行，无需按照时间进度。可以分各个区进行自主测试，类似于部署模式。」, 「记录不用删除」):
 * laid out as the 部署 card. Each repository's areas with their last result and when, ticked to run (none at first);
 * 运行检查 (asked first) has the runner on the deploying computer run them one after another at each repository's
 * commit; the check going on: its bar and a ring per area by test files done of all, the gate and file going on, a
 * failing area's key lines in place, 停止; the checks' records in pages, by result, searched. None is deleted (the
 * backend keeps 30 days).
 */

const CHECK_STATES: readonly CheckState[] = ["running", "passed", "failed", "stopped"];
const keyOf = (k: AreaKey) => `${k.repo}/${k.area}`;
const activeJob = (j?: Job) => !!j && (j.state === "queued" || j.state === "running");

/** An area's colour once it ended (a state never by colour alone: its word is in the ring). */
const AREA_TONE: Partial<Record<AreaRun["state"], string>> = {
  passed: "var(--t-success)",
  failed: "var(--t-danger)",
  stopped: "var(--t-warning)",
  not_run: "var(--t-text-muted)",
};

/** Why 运行检查 can't be pressed now, or undefined when it can; in [w]'s words (中文 unless given). */
export function whyNotCheck(
  o: Overview,
  a: CheckAreas,
  picked: number,
  w: Words = WORDS.zh,
): string | undefined {
  const why = w.checks.why;
  if (!a.allowed) return why.admin;
  if (a.check) return why.going;
  if (!o.online) return why.offline;
  if (o.runner && !o.runner.checks) return w.problem.runnerOld;
  if (o.job) return o.job.kind === "check" ? why.asked : why.deploying;
  if (Object.values(o.envs).some((e) => e.running?.deploy?.open)) return why.deploying;
  if (picked === 0) return a.items.length ? why.none : why.unreported;
  return undefined;
}

/**
 * The areas and the check going on, read every 2 seconds while a check goes on or one asked for waits (as the deploy's
 * job card), else every 15: the tab's, and the tab's 运行中.
 */
export const checkAreasQuery = (overview: Overview) => ({
  queryKey: ["check-areas"],
  queryFn: () => ops<CheckAreas>("/checks/areas"),
  refetchInterval: (x: { state: { data?: CheckAreas | undefined } }) =>
    x.state.data?.check || overview.job?.kind === "check" ? 2_000 : 15_000,
});

type Areas = CheckAreas["items"];

/** Each repository's areas, in the runner's order. */
function byRepo(items: Areas) {
  const repos: { repo: string; items: Areas }[] = [];
  for (const i of items) {
    const r = repos.find((x) => x.repo === i.repo);
    if (r) r.items.push(i);
    else repos.push({ repo: i.repo, items: [i] });
  }
  return repos;
}

/**
 * 确定 on the repositories picked (the owner, 2026-12-05: 「可以提前选择各种不同的服务，然后选择accept之后才渲染下面部分内容」):
 * those shown, in the runner's order; the areas ticked in them alone (an area hidden is never run unseen); the one
 * section open when one repository is picked, else all closed (「内容需要添加expandable」).
 */
export function confirmRepos(picked: ReadonlySet<string>, items: Areas, chosen: ReadonlySet<string>) {
  const repos = byRepo(items)
    .map((r) => r.repo)
    .filter((r) => picked.has(r));
  return {
    repos,
    chosen: new Set([...chosen].filter((k) => repos.some((r) => k.startsWith(`${r}/`)))),
    open: repos.length === 1 ? repos : [],
  };
}

/** A repository's areas' last results, counted: 通过 2 · 已停止 1 · 还没运行过 1. */
function lastOf(items: Areas, w: Words) {
  const count = new Map<string, number>();
  for (const i of items) {
    const said = i.last ? w.area[i.last.state] : w.checks.neverRun;
    count.set(said, (count.get(said) ?? 0) + 1);
  }
  return [...count].map(([said, n]) => `${said} ${n}`).join(" · ");
}

/** Step ① of the 检查 card: the repositories to show, each with its count of areas, or 全部; then 确定 (when it changes). */
function RepoPick({
  items,
  picked,
  onPick,
  shown,
  onConfirm,
}: {
  items: Areas;
  picked: ReadonlySet<string>;
  onPick: (picked: Set<string>) => void;
  shown?: readonly string[] | undefined;
  onConfirm: () => void;
}) {
  const w = useWords();
  const repos = byRepo(items);
  const every = repos.every((r) => picked.has(r.repo));
  const same = !!shown && shown.length === picked.size && shown.every((r) => picked.has(r));
  return (
    <Group gap="xs" wrap="wrap" data-testid="repo-pick">
      <Chip
        checked={every}
        onChange={() => onPick(new Set(every ? [] : repos.map((r) => r.repo)))}
        data-testid="repos-all"
      >
        {w.checks.every(items.length)}
      </Chip>
      <Chip.Group multiple value={[...picked]} onChange={(v) => onPick(new Set(v))}>
        {repos.map((r) => (
          <Chip key={r.repo} value={r.repo} data-testid={`repo-${r.repo}`}>
            {r.repo} · {w.checks.areas(r.items.length)}
          </Chip>
        ))}
      </Chip.Group>
      <Button size="xs" disabled={picked.size === 0 || same} onClick={onConfirm} data-testid="repos-ok">
        {w.checks.ok}
      </Button>
    </Group>
  );
}

/**
 * Step ② of the 检查 card: each repository picked a section that opens and closes ([open]); its header its name, how
 * many areas and their last results, and 全选 with its count beside it (outside the button that opens it); inside, its
 * areas to tick, each a card (TickGrid boxed; [onChoose] the superadmin's).
 */
export function RepoAreas({
  items,
  repos,
  open,
  onOpen,
  chosen,
  onChoose,
  now,
}: {
  items: Areas;
  repos: readonly string[];
  open: string[];
  onOpen: (open: string[]) => void;
  chosen: ReadonlySet<string>;
  onChoose?: (repo: string, keys: string[]) => void;
  now: number;
}) {
  const w = useWords();
  return (
    <Accordion
      multiple
      variant="separated"
      value={open}
      onChange={onOpen}
      styles={{ item: { marginTop: "var(--mantine-spacing-md)" } }}
      data-testid="repo-areas"
    >
      {byRepo(items)
        .filter((r) => repos.includes(r.repo))
        .map(({ repo, items }) => {
          const choose = onChoose && ((keys: string[]) => onChoose(repo, keys));
          return (
            <Accordion.Item key={repo} value={repo} data-testid={`areas-${repo}`}>
              <Group gap={0} wrap="wrap" align="center">
                <Accordion.Control data-testid={`areas-open-${repo}`} style={{ flex: "1 1 260px" }}>
                  <Stack gap={2}>
                    <Group gap="xs" wrap="nowrap">
                      <IconFolder size={18} color="var(--t-accent)" style={{ flexShrink: 0 }} />
                      <Text fw={700} fz="md">
                        {repo}
                      </Text>
                      <Text size="xs" c="var(--t-text-muted)" className="cy-digits">
                        {w.checks.areas(items.length)}
                      </Text>
                    </Group>
                    <Text size="xs" c="var(--t-text-secondary)" className="cy-digits">
                      {w.checks.last(lastOf(items, w))}
                    </Text>
                  </Stack>
                </Accordion.Control>
                <Box px="md" py="xs">
                  <AllBox
                    keys={items.map(keyOf)}
                    chosen={chosen}
                    onChoose={choose}
                    testId={`areas-all-${repo}`}
                  />
                </Box>
              </Group>
              <Accordion.Panel>
                <TickGrid
                  items={items}
                  keyOf={keyOf}
                  chosen={chosen}
                  {...(choose && { onChoose: choose })}
                  head={false}
                  boxed
                  testId={`areas-grid-${repo}`}
                  allTestId={`areas-all-${repo}`}
                  itemTestId={(k) => `area-${k}`}
                  label={(item) => <AreaLabel item={item} now={now} />}
                />
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
    </Accordion>
  );
}

/** An area's test files and steps: 13 个测试文件 · 2 步. */
const sizeOf = (files: number, steps: number, w: Words) =>
  [files > 0 && w.checks.testFiles(files), steps > 0 && w.checks.steps(steps)].filter(Boolean).join(" · ") ||
  w.checks.sizeUnknown;

/**
 * An area to tick, in its card (2026-12-05: 「更加有序间隔明了」): its name with its last result at the line's end, then a
 * quieter line of its size, when, how long it took, how far a run that didn't pass got (each a piece that never breaks).
 */
function AreaLabel({ item, now }: { item: Areas[number]; now: number }) {
  const w = useWords();
  const last = item.last;
  const pieces = [
    sizeOf(item.files, item.steps, w),
    last && w.ago(last.at, now),
    last?.secs !== undefined && w.took(w.span(last.secs * 1000)),
    last && last.state !== "passed" && last.files > 0 && w.checks.filesDone(last.files_done, last.files),
  ].filter((x): x is string => !!x);
  return (
    <Stack gap={4} component="span">
      <Group gap="xs" wrap="nowrap" justify="space-between" component="span">
        <Text size="sm" fw={600} component="span" truncate title={item.area}>
          {item.area}
        </Text>
        <span style={{ flexShrink: 0 }}>
          {last ? <CheckBadge state={last.state} /> : <ToneBadge tone="muted">{w.checks.neverRun}</ToneBadge>}
        </span>
      </Group>
      <Text size="xs" c="var(--t-text-muted)" component="span" className="cy-digits">
        {pieces.map((p, i) => (
          <Fragment key={p}>
            {i > 0 && " · "}
            <span style={{ whiteSpace: "nowrap" }}>{p}</span>
          </Fragment>
        ))}
      </Text>
    </Stack>
  );
}

/** A failing area's key lines, in place: the gate that failed, each failing file and its tests, the summary's lines. */
function AreaFailure({ a }: { a: AreaRun }) {
  const w = useWords();
  return (
    <Stack gap="xs" data-testid="check-failure">
      <Group gap="xs" wrap="wrap">
        <IconAlertTriangle size={16} color="var(--t-danger)" />
        <Text size="sm" fw={700}>
          {a.repo} · {a.area}
        </Text>
        {a.failed_gate && (
          <Text size="xs" c="var(--t-text-secondary)">
            {w.checks.failedAt} <span className="cy-mono">{a.failed_gate}</span>
          </Text>
        )}
      </Group>
      {a.failures.map((f) => (
        <Stack key={`${f.gate ?? ""}|${f.file}`} gap={2} data-testid="check-failed-file">
          <Text
            size="xs"
            fw={600}
            className="cy-mono"
            c="var(--t-danger)"
            style={{ overflowWrap: "anywhere" }}
          >
            {f.file}
          </Text>
          {f.failed.map((t) => (
            <Text key={t} size="xs" c="var(--t-text-secondary)" style={{ overflowWrap: "anywhere" }}>
              ✗ {t}
            </Text>
          ))}
          {f.errors?.length ? <Output lines={f.errors} /> : null}
        </Stack>
      ))}
      {a.lines?.length ? <Output lines={a.lines} /> : null}
    </Stack>
  );
}

/** What is going on in a check: the area, its gate and nested step, the file last done. */
export function goingOn(check: Check) {
  const a = check.areas.find((x) => x.state === "running");
  if (!a) return undefined;
  return {
    what: [a.area, a.gate, a.step].filter(Boolean).join(" › "),
    file: a.last_file,
  };
}

/**
 * A check's progress (S93): the whole as a bar by files and steps done of all, its time and what goes on, a ring per
 * area (its files done of all), then each failing area's key lines in place.
 */
export function CheckBody({ check, now }: { check: Check; now: number }) {
  const w = useWords();
  const live = check.state === "running";
  const p = checkProgressOf(check);
  const overall = useGlide(p.overall);
  const took = (check.ended ? Date.parse(check.ended) : now) - Date.parse(check.started);
  const going = live ? goingOn(check) : undefined;
  return (
    <Stack gap="md">
      <OverallBar
        value={overall}
        live={live}
        label={w.going.check}
        testId="check-overall"
        detail={
          <Text size="xs" c="var(--t-text-secondary)" className="cy-digits" data-testid="check-files">
            {w.checks.progress(p.done, p.all)}
          </Text>
        }
      />
      <Group gap="xl" wrap="wrap">
        <Figure name={live ? w.common.elapsed : w.common.total} value={w.span(took)} />
        {going?.what && <Figure name={w.common.now} value={going.what} />}
      </Group>
      {going?.file && (
        <Text size="xs" c="var(--t-text-secondary)" className="cy-mono" style={{ overflowWrap: "anywhere" }}>
          {w.checks.justDone(going.file)}
        </Text>
      )}
      <SimpleGrid cols={{ base: 2, xs: 3, sm: 4, md: 6, lg: 8 }} spacing="sm" data-testid="check-areas">
        {check.areas.map((a) => {
          const ap = areaProgressOf(a);
          const secs =
            a.secs !== undefined
              ? a.secs * 1000
              : a.state === "running" && a.started
                ? now - Date.parse(a.started)
                : undefined;
          const tone = AREA_TONE[a.state];
          return (
            <StageRing
              key={ap.key}
              share={ap.share}
              live={a.state === "running"}
              {...(tone && { tone })}
              {...(a.state !== "running" && { middle: w.area[a.state] })}
              name={a.area}
              line={[
                a.repo,
                `${ap.done}/${ap.all}${a.estimate ? w.checks.estimated : ""}`,
                secs !== undefined && w.span(secs),
              ]
                .filter(Boolean)
                .join(" · ")}
              testId="check-area"
            />
          );
        })}
      </SimpleGrid>
      {check.areas
        .filter((a) => a.state === "failed" || a.failures.length > 0)
        .map((a) => (
          <AreaFailure key={keyOf(a)} a={a} />
        ))}
    </Stack>
  );
}

/** Who ran a check from which computer, and the commits it checked. */
function CheckFrom({ check }: { check: Check }) {
  const w = useWords();
  return (
    <Text size="xs" c="var(--t-text-secondary)" style={{ overflowWrap: "anywhere" }} data-testid="check-from">
      {[
        w.checks.by(check.by, check.machine.name),
        ...(check.repos ?? []).map((r) => `${r.name} ${r.head.slice(0, 8)}`),
        check.lost && w.checks.lost,
      ]
        .filter(Boolean)
        .join(" · ")}
    </Text>
  );
}

/** The check going on (or the one watched, ended: 收起 [onHide]): its state, 停止 for the superadmin, its progress. */
function CheckCard({
  check,
  now,
  allowed,
  onHide,
}: {
  check: Check;
  now: number;
  allowed: boolean;
  onHide?: () => void;
}) {
  const w = useWords();
  const qc = useQueryClient();
  const live = check.state === "running";
  return (
    <Card className={live ? "cy-live" : undefined} data-testid="check">
      <Stack gap="md">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="xs">
            <Text fw={700} fz="lg">
              {w.going.check}
            </Text>
            <CheckBadge state={check.state} />
            {check.stopping && <ToneBadge tone="warning">{w.common.stopping}</ToneBadge>}
          </Group>
          <Group gap="sm">
            <Text size="sm" c="var(--t-text-secondary)">
              {w.started(w.when(check.started))}
            </Text>
            {live && allowed && (
              <StopButton
                path={`/checks/${check.id}/stop`}
                asked={!!check.stopping}
                testId="check-stop"
                kind="check"
                onDone={() => void qc.invalidateQueries({ queryKey: ["check-areas"] })}
              />
            )}
            {!live && onHide && (
              <Button size="xs" variant="default" onClick={onHide}>
                {w.common.hide}
              </Button>
            )}
          </Group>
        </Group>
        <CheckBody check={check} now={now} />
        <CheckFrom check={check} />
      </Stack>
    </Card>
  );
}

/**
 * The check asked for here, until the runner begins it (then its card shows): waiting for the runner, or ended without
 * one (the runner refused it: another harness running there), its output saying why; 收起 once ended.
 */
function CheckJob({ id, onHide }: { id: string; onHide: () => void }) {
  const w = useWords();
  const q = useQuery({
    queryKey: ["job", id],
    queryFn: () => ops<Job>(`/jobs/${id}?tail=300`),
    refetchInterval: (x) => (x.state.data && !activeJob(x.state.data) ? false : 2_000),
  });
  const job = q.data;
  // Begun: its check's card shows instead.
  const begun = !!job?.check;
  useEffect(() => {
    if (begun) onHide();
  }, [begun, onHide]);
  if (!job || begun) return null;
  return (
    <Card className={activeJob(job) ? "cy-live" : undefined} data-testid="check-job">
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="xs">
            <Text fw={700}>{w.checks.job}</Text>
            <JobBadge state={job.state} />
          </Group>
          {!activeJob(job) && (
            <Button size="xs" variant="default" onClick={onHide}>
              {w.common.hide}
            </Button>
          )}
        </Group>
        <Text size="xs" c="var(--t-text-secondary)">
          {`${w.askedBy(job.by, w.when(job.requested))} · ${w.list((job.areas ?? []).map(keyOf))}`}
        </Text>
        <Output lines={job.output ?? []} />
      </Stack>
    </Card>
  );
}

/** A check in the records, on a line: its result and how far it got, when, how long, who; its areas on 区. */
function CheckRow({ check, now }: { check: Check; now: number }) {
  const w = useWords();
  const [open, toggle] = useDisclosure(false);
  const p = checkProgressOf(check);
  const took = (check.ended ? Date.parse(check.ended) : now) - Date.parse(check.started);
  return (
    <Card py="sm" data-testid="check-row">
      <Group justify="space-between" wrap="wrap" gap="xs">
        <Group gap="sm" wrap="wrap" style={{ minWidth: 0, flex: 1 }}>
          <CheckBadge state={check.state} />
          <Text
            className="cy-digits"
            fw={700}
            c={
              check.state === "passed"
                ? "var(--t-success)"
                : check.state === "failed"
                  ? "var(--t-danger)"
                  : undefined
            }
            data-testid="check-reached"
          >
            {Math.round(p.overall)}%
          </Text>
          <Text size="sm" fw={600}>
            {w.when(check.started)}
          </Text>
          <Text size="xs" c="var(--t-text-secondary)" style={{ overflowWrap: "anywhere" }}>
            {[
              (check.ended ? w.total : w.elapsed)(w.span(took)),
              `${check.by} · ${check.machine.name}`,
              w.list(check.areas.map((a) => a.area)),
            ].join(" · ")}
          </Text>
        </Group>
        <Button
          size="xs"
          variant="subtle"
          leftSection={<IconListDetails size={14} />}
          onClick={toggle.toggle}
          aria-expanded={open}
          data-testid="check-open"
        >
          {open ? w.common.hide : w.checks.areasButton(check.areas.length)}
        </Button>
      </Group>
      {open && (
        <Stack gap="md" mt="md">
          <CheckBody check={check} now={now} />
          <CheckFrom check={check} />
        </Stack>
      )}
    </Card>
  );
}

/** The checks: in pages of 10, 20 or 50, by result with each one's count, searched (RecordsList); none deleted. */
export function ChecksList({ now }: { now: number }) {
  const w = useWords();
  return (
    <RecordsList<CheckState, Check>
      name="checks"
      path="/checks"
      states={CHECK_STATES}
      words={w.area}
      placeholder={w.checks.search}
      none={w.checks.none}
      nothing={w.checks.noMatch}
      refetch={(d) => (d?.items.some((c) => c.state === "running") ? 3_000 : 15_000)}
      perPages
    >
      {(items, state) =>
        // The check going on has its card at the top: here only when 进行中 is asked for.
        items
          .filter((c) => state === "running" || c.state !== "running")
          .map((c) => <CheckRow key={c.id} check={c} now={now} />)
      }
    </RecordsList>
  );
}

/** The 检查 tab: the areas to tick and 运行检查, the check going on, the records. */
export function ChecksTab({ overview, now }: { overview: Overview; now: number }) {
  const w = useWords();
  const qc = useQueryClient();
  const [mine, setMine] = useState<string>();
  const [watched, setWatched] = useState<string>();
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());
  // Step ①: the repositories picked, and those shown once 确定 (none before: step ② waits), their sections open.
  const [picking, setPicking] = useState<Set<string>>(() => new Set());
  const [repos, setRepos] = useState<string[]>();
  const [open, setOpen] = useState<string[]>([]);
  const [asking, ask] = useDisclosure(false);
  const hideMine = useCallback(() => setMine(undefined), []);
  const areas = useQuery(checkAreasQuery(overview));
  const a = areas.data;
  const going = a?.check;
  // The check going on stays on the page once it ends (收起 takes it away), read once more as it ended.
  useEffect(() => {
    if (going?.id) setWatched(going.id);
  }, [going?.id]);
  const ended = useQuery({
    queryKey: ["check", watched],
    queryFn: () => ops<Check>(`/checks/${watched}`),
    enabled: !!watched && !going,
  });
  const start = useMutation({
    mutationFn: (keys: AreaKey[]) => ops<Job>("/jobs", { kind: "check", areas: keys }),
    onSuccess: (j) => {
      setMine(j.id);
      ask.close();
      void qc.invalidateQueries({ queryKey: ["overview"] });
      void qc.invalidateQueries({ queryKey: ["check-areas"] });
    },
  });
  if (areas.error) return <Alert color="red">{w.checks.noData(problem(areas.error, w))}</Alert>;
  if (!a) return null;
  const picked = a.items.filter((i) => chosen.has(keyOf(i)));
  const reason = whyNotCheck(overview, a, picked.length, w);
  const r = overview.runner;
  const shown = going ?? (watched ? ended.data : undefined);
  return (
    <Stack gap="lg">
      <Card data-testid="checks">
        <Stack gap="md">
          <Group justify="space-between" wrap="wrap" gap="sm" align="flex-start">
            <Stack gap={6}>
              <Title order={2} fz={18}>
                {w.checks.title}
              </Title>
              <Group gap="xs" wrap="wrap">
                {overview.online ? (
                  <ToneBadge tone="success">{w.common.online}</ToneBadge>
                ) : (
                  <ToneBadge tone="warning">{w.common.offline}</ToneBadge>
                )}
                {r && (
                  <Text size="xs" c="var(--t-text-secondary)">
                    {w.reported(r.machine, w.ago(r.seen, now))}
                  </Text>
                )}
              </Group>
              {!overview.online && <Wake d={overview} now={now} />}
            </Stack>
            <Stack gap={4} align="flex-end" maw={380}>
              <Button
                leftSection={<IconChecklist size={16} />}
                disabled={!!reason}
                onClick={() => {
                  start.reset();
                  ask.open();
                }}
                data-testid="check-ask"
              >
                {w.checks.run(picked.length)}
              </Button>
              {reason && (
                <Text size="xs" ta="right" c="var(--t-text-secondary)" data-testid="check-why">
                  {reason}
                </Text>
              )}
            </Stack>
          </Group>
          <Grid gap="xl">
            <Grid.Col span={{ base: 12, md: r ? 7 : 12 }}>
              {a.items.length === 0 ? (
                <Text size="sm" c="var(--t-text-secondary)" data-testid="areas-none">
                  {w.checks.noAreas}
                </Text>
              ) : (
                <Stack gap="xl">
                  <Box>
                    <Heading title={w.checks.pick} line={w.checks.pickLine} />
                    <RepoPick
                      items={a.items}
                      picked={picking}
                      onPick={setPicking}
                      shown={repos}
                      onConfirm={() => {
                        const c = confirmRepos(picking, a.items, chosen);
                        setRepos(c.repos);
                        setChosen(c.chosen);
                        setOpen(c.open);
                      }}
                    />
                  </Box>
                  <Box>
                    <Heading
                      title={w.checks.tick}
                      line={a.counted_at ? w.checks.tickLine : w.checks.uncounted}
                    />
                    {repos?.length ? (
                      <RepoAreas
                        items={a.items}
                        repos={repos}
                        open={open}
                        onOpen={setOpen}
                        chosen={chosen}
                        {...(a.allowed && {
                          onChoose: (repo: string, keys: string[]) =>
                            setChosen(
                              new Set([...[...chosen].filter((k) => !k.startsWith(`${repo}/`)), ...keys]),
                            ),
                        })}
                        now={now}
                      />
                    ) : (
                      <Text size="sm" c="var(--t-text-secondary)" data-testid="areas-wait">
                        {w.checks.wait}
                      </Text>
                    )}
                  </Box>
                </Stack>
              )}
            </Grid.Col>
            {r && (
              <Grid.Col span={{ base: 12, md: 5 }}>
                <Heading title={w.common.commits} line={w.checks.commitsLine} />
                <Commits
                  repos={repos?.length ? r.repos.filter((x) => repos.includes(x.name)) : r.repos}
                  now={now}
                  live
                />
              </Grid.Col>
            )}
          </Grid>
        </Stack>
        <Modal opened={asking} onClose={ask.close} title={w.checks.ask} size="lg">
          <Stack gap="md">
            <Text size="sm">{w.checks.askLine(r?.machine ?? "", picked.length)}</Text>
            <Stack gap={6} data-testid="check-areas-asked">
              {picked.map((i) => (
                <Group key={keyOf(i)} gap="xs" wrap="wrap">
                  <IconChecklist size={14} color="var(--t-accent)" />
                  <Text size="sm" fw={600}>
                    {i.repo} · {i.area}
                  </Text>
                  <Text size="xs" c="var(--t-text-secondary)">
                    {sizeOf(i.files, i.steps, w)}
                  </Text>
                </Group>
              ))}
            </Stack>
            {r?.repos.some((x) => x.changed > 0) && <Alert color="yellow">{w.checks.uncommitted}</Alert>}
            {start.error && <Alert color="red">{problem(start.error, w)}</Alert>}
            <Group justify="flex-end">
              <Button variant="default" onClick={ask.close}>
                {w.common.cancel}
              </Button>
              <Button
                leftSection={<IconChecklist size={16} />}
                loading={start.isPending}
                onClick={() => start.mutate(picked.map((i) => ({ repo: i.repo, area: i.area })))}
                data-testid="check-start"
              >
                {w.checks.start}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Card>
      {shown && (
        <CheckCard
          key={shown.id}
          check={shown}
          now={now}
          allowed={a.allowed}
          {...(!going && { onHide: () => setWatched(undefined) })}
        />
      )}
      {!going && mine && <CheckJob id={mine} onHide={hideMine} />}
      <Title order={2} fz={18}>
        {w.checks.records}
      </Title>
      <ChecksList now={now} />
    </Stack>
  );
}
