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
import { ago, AREA_WORDS, span, when } from "@/lib/words";
import { CheckBadge, JobBadge, ToneBadge } from "./bits";
import { Commits, Heading, Output, Wake } from "./deploy";
import { RecordsList } from "./records-list";
import { Figure, OverallBar, StageRing } from "./run-card";
import { problem, RUNNER_OLD, StopButton, type StopWords } from "./stop";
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

const CHECK_STOP: StopWords = {
  title: "停止这次检查？",
  body: "部署电脑会马上结束这次检查的进程（测试和它们启动的程序）。正在运行的区记为已停止，还没开始的区记为未运行，之后可以重新运行。",
  keep: "继续检查",
  stop: "停止检查",
};

/** An area's colour once it ended (a state never by colour alone: its word is in the ring). */
const AREA_TONE: Partial<Record<AreaRun["state"], string>> = {
  passed: "var(--t-success)",
  failed: "var(--t-danger)",
  stopped: "var(--t-warning)",
  not_run: "var(--t-text-muted)",
};

/** Why 运行检查 can't be pressed now, or undefined when it can. */
export function whyNotCheck(o: Overview, a: CheckAreas, picked: number): string | undefined {
  if (!a.allowed) return "只有超级管理员可以从页面运行检查；网站管理员可以查看。";
  if (a.check) return "检查正在进行：进度在下面，可以在那里停止。一次只能一个。";
  if (!o.online) return "部署电脑不在线：按「唤醒部署电脑」，它会重新启动 runner（那台电脑要开着）。";
  if (o.runner && !o.runner.checks) return RUNNER_OLD;
  if (o.job)
    return o.job.kind === "check"
      ? "检查已经发起，等部署电脑接手。"
      : "部署正在进行：部署和检查一次只能一个。";
  if (Object.values(o.envs).some((e) => e.running?.deploy?.open))
    return "部署正在进行：部署和检查一次只能一个。";
  if (picked === 0) return a.items.length ? "至少勾选一个要检查的区。" : "部署电脑还没有报告各仓库的区。";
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
function lastOf(items: Areas) {
  const count = new Map<string, number>();
  for (const i of items) {
    const w = i.last ? AREA_WORDS[i.last.state] : "还没运行过";
    count.set(w, (count.get(w) ?? 0) + 1);
  }
  return [...count].map(([w, n]) => `${w} ${n}`).join(" · ");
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
        全部 · {items.length} 个区
      </Chip>
      <Chip.Group multiple value={[...picked]} onChange={(v) => onPick(new Set(v))}>
        {repos.map((r) => (
          <Chip key={r.repo} value={r.repo} data-testid={`repo-${r.repo}`}>
            {r.repo} · {r.items.length} 个区
          </Chip>
        ))}
      </Chip.Group>
      <Button size="xs" disabled={picked.size === 0 || same} onClick={onConfirm} data-testid="repos-ok">
        确定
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
                        {items.length} 个区
                      </Text>
                    </Group>
                    <Text size="xs" c="var(--t-text-secondary)" className="cy-digits">
                      上次：{lastOf(items)}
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
const sizeOf = (files: number, steps: number) =>
  [files > 0 && `${files} 个测试文件`, steps > 0 && `${steps} 步`].filter(Boolean).join(" · ") ||
  "数量还不知道";

/**
 * An area to tick, in its card (2026-12-05: 「更加有序间隔明了」): its name with its last result at the line's end, then a
 * quieter line of its size, when, how long it took, how far a run that didn't pass got (each a piece that never breaks).
 */
function AreaLabel({ item, now }: { item: Areas[number]; now: number }) {
  const last = item.last;
  const pieces = [
    sizeOf(item.files, item.steps),
    last && `${ago(last.at, now)}`,
    last?.secs !== undefined && `用时 ${span(last.secs * 1000)}`,
    last && last.state !== "passed" && last.files > 0 && `做完 ${last.files_done}/${last.files} 个文件`,
  ].filter((x): x is string => !!x);
  return (
    <Stack gap={4} component="span">
      <Group gap="xs" wrap="nowrap" justify="space-between" component="span">
        <Text size="sm" fw={600} component="span" truncate title={item.area}>
          {item.area}
        </Text>
        <span style={{ flexShrink: 0 }}>
          {last ? <CheckBadge state={last.state} /> : <ToneBadge tone="muted">还没运行过</ToneBadge>}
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
  return (
    <Stack gap="xs" data-testid="check-failure">
      <Group gap="xs" wrap="wrap">
        <IconAlertTriangle size={16} color="var(--t-danger)" />
        <Text size="sm" fw={700}>
          {a.repo} · {a.area}
        </Text>
        {a.failed_gate && (
          <Text size="xs" c="var(--t-text-secondary)">
            失败在 <span className="cy-mono">{a.failed_gate}</span>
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
        label="检查"
        testId="check-overall"
        detail={
          <Text size="xs" c="var(--t-text-secondary)" className="cy-digits" data-testid="check-files">
            {p.done}/{p.all} 个文件和步骤
          </Text>
        }
      />
      <Group gap="xl" wrap="wrap">
        <Figure name={live ? "已用时" : "总时长"} value={span(took)} />
        {going?.what && <Figure name="正在" value={going.what} />}
      </Group>
      {going?.file && (
        <Text size="xs" c="var(--t-text-secondary)" className="cy-mono" style={{ overflowWrap: "anywhere" }}>
          刚做完 {going.file}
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
              {...(a.state !== "running" && { middle: AREA_WORDS[a.state] })}
              name={a.area}
              line={[
                a.repo,
                `${ap.done}/${ap.all}${a.estimate ? "（估计）" : ""}`,
                secs !== undefined && span(secs),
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
  return (
    <Text size="xs" c="var(--t-text-secondary)" style={{ overflowWrap: "anywhere" }} data-testid="check-from">
      {[
        `${check.by} 在 ${check.machine.name} 上检查`,
        ...(check.repos ?? []).map((r) => `${r.name} ${r.head.slice(0, 8)}`),
        check.lost && "部署电脑太久没有消息，这次检查记为失败",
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
  const qc = useQueryClient();
  const live = check.state === "running";
  return (
    <Card className={live ? "cy-live" : undefined} data-testid="check">
      <Stack gap="md">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="xs">
            <Text fw={700} fz="lg">
              检查
            </Text>
            <CheckBadge state={check.state} />
            {check.stopping && <ToneBadge tone="warning">正在停止</ToneBadge>}
          </Group>
          <Group gap="sm">
            <Text size="sm" c="var(--t-text-secondary)">
              {when(check.started)} 开始
            </Text>
            {live && allowed && (
              <StopButton
                path={`/checks/${check.id}/stop`}
                asked={!!check.stopping}
                testId="check-stop"
                words={CHECK_STOP}
                onDone={() => void qc.invalidateQueries({ queryKey: ["check-areas"] })}
              />
            )}
            {!live && onHide && (
              <Button size="xs" variant="default" onClick={onHide}>
                收起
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
            <Text fw={700}>从页面发起的检查</Text>
            <JobBadge state={job.state} />
          </Group>
          {!activeJob(job) && (
            <Button size="xs" variant="default" onClick={onHide}>
              收起
            </Button>
          )}
        </Group>
        <Text size="xs" c="var(--t-text-secondary)">
          {`${job.by} 在 ${when(job.requested)} 发起 · ${(job.areas ?? []).map(keyOf).join("、")}`}
        </Text>
        <Output lines={job.output ?? []} />
      </Stack>
    </Card>
  );
}

/** A check in the records, on a line: its result and how far it got, when, how long, who; its areas on 区. */
function CheckRow({ check, now }: { check: Check; now: number }) {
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
            {when(check.started)}
          </Text>
          <Text size="xs" c="var(--t-text-secondary)" style={{ overflowWrap: "anywhere" }}>
            {[
              `${check.ended ? "总时长" : "已用时"} ${span(took)}`,
              `${check.by} · ${check.machine.name}`,
              check.areas.map((a) => a.area).join("、"),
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
          {open ? "收起" : `区 ${check.areas.length}`}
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
  return (
    <RecordsList<CheckState, Check>
      name="checks"
      path="/checks"
      states={CHECK_STATES}
      words={AREA_WORDS}
      placeholder="搜索区、仓库、文件、失败的测试、电脑或发起人"
      none="还没有检查记录。"
      nothing="没有符合条件的检查。"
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
  if (areas.error) return <Alert color="red">现在读不到检查的数据：{problem(areas.error)}</Alert>;
  if (!a) return null;
  const picked = a.items.filter((i) => chosen.has(keyOf(i)));
  const reason = whyNotCheck(overview, a, picked.length);
  const r = overview.runner;
  const shown = going ?? (watched ? ended.data : undefined);
  return (
    <Stack gap="lg">
      <Card data-testid="checks">
        <Stack gap="md">
          <Group justify="space-between" wrap="wrap" gap="sm" align="flex-start">
            <Stack gap={6}>
              <Title order={2} fz={18}>
                检查
              </Title>
              <Group gap="xs" wrap="wrap">
                {overview.online ? (
                  <ToneBadge tone="success">部署电脑在线</ToneBadge>
                ) : (
                  <ToneBadge tone="warning">部署电脑不在线</ToneBadge>
                )}
                {r && (
                  <Text size="xs" c="var(--t-text-secondary)">
                    {r.machine} · {ago(r.seen, now)}上报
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
                运行检查{picked.length > 0 ? `（${picked.length} 个区）` : ""}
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
                  还没有可以列出的区。
                </Text>
              ) : (
                <Stack gap="xl">
                  <Box>
                    <Heading
                      title="① 选择仓库"
                      line="先选要检查的仓库（可以选全部），按「确定」后在下面列出它们的区。"
                    />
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
                      title="② 勾选要检查的区"
                      line={
                        a.counted_at
                          ? "每个区单独运行，一个接一个；进度按测试文件数算。没勾的区保留上次的结果。点仓库展开或收起。"
                          : "部署电脑的 runner 还没有报告各区的测试文件数：下面只列出运行过的区。"
                      }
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
                        选好仓库、按「确定」后，这里列出它们的区。
                      </Text>
                    )}
                  </Box>
                </Stack>
              )}
            </Grid.Col>
            {r && (
              <Grid.Col span={{ base: 12, md: 5 }}>
                <Heading title="各仓库的提交" line="检查用各仓库已经提交的版本，没提交的改动不会带上。" />
                <Commits
                  repos={repos?.length ? r.repos.filter((x) => repos.includes(x.name)) : r.repos}
                  now={now}
                  live
                />
              </Grid.Col>
            )}
          </Grid>
        </Stack>
        <Modal opened={asking} onClose={ask.close} title="运行检查？" size="lg">
          <Stack gap="md">
            <Text size="sm">
              部署电脑 {r?.machine ?? ""} 会用各仓库已经提交的版本，一个接一个运行下面这 {picked.length}{" "}
              个区的检查。检查进行时不能部署。
            </Text>
            <Stack gap={6} data-testid="check-areas-asked">
              {picked.map((i) => (
                <Group key={keyOf(i)} gap="xs" wrap="wrap">
                  <IconChecklist size={14} color="var(--t-accent)" />
                  <Text size="sm" fw={600}>
                    {i.repo} · {i.area}
                  </Text>
                  <Text size="xs" c="var(--t-text-secondary)">
                    {sizeOf(i.files, i.steps)}
                  </Text>
                </Group>
              ))}
            </Stack>
            {r?.repos.some((x) => x.changed > 0) && (
              <Alert color="yellow">有还没提交的改动：这次检查不会带上它们。</Alert>
            )}
            {start.error && <Alert color="red">{problem(start.error)}</Alert>}
            <Group justify="flex-end">
              <Button variant="default" onClick={ask.close}>
                取消
              </Button>
              <Button
                leftSection={<IconChecklist size={16} />}
                loading={start.isPending}
                onClick={() => start.mutate(picked.map((i) => ({ repo: i.repo, area: i.area })))}
                data-testid="check-start"
              >
                开始检查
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
        检查记录
      </Title>
      <ChecksList now={now} />
    </Stack>
  );
}
