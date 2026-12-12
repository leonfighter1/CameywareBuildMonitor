"use client";
import {
  Alert,
  Box,
  Button,
  Card,
  Grid,
  Group,
  Modal,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconActivityHeartbeat,
  IconAppWindow,
  IconBrandDocker,
  IconDeviceMobile,
  IconGitCommit,
  IconPower,
  IconRocket,
  IconServer2,
  IconTerminal2,
  IconWorld,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { authAsk, ops } from "@/lib/api";
import { byKind, planOf, productionNext, type PartKind, type PlanRow } from "@/lib/plan";
import type { Deploying, Device, Env, Head, Job, JobState, Overview } from "@/lib/types";
import { wakeOf } from "@/lib/wake";
import { partValue, type Words } from "@/lib/words";
import { JobBadge, ToneBadge } from "./bits";
import { useWords } from "./lang";
import { RecordsList } from "./records-list";
import { problem, StopButton } from "./stop";
import { ClosedNow, ServiceSwitch } from "./switch";
import { AllBox, TickGrid } from "./tick-grid";

/**
 * Deploys from the page (禄命秘解's tech plan S83, the owner, 2026-11-27: 「增加从页面deploy的功能。而不是每次都要从VS里
 * deploy」): the superadmin asks here, the runner on the deploying computer (CameywareServer's runner/) takes the job
 * and deploys each repository's commits, never the folders being edited; its output comes back as it goes. One at a
 * time; production (S88) takes the preview's images, typed 正式站.
 */

const STATES: readonly JobState[] = ["queued", "running", "done", "failed", "cancelled"];
const active = (j: Pick<Job, "state">) => j.state === "queued" || j.state === "running";
const jobQuery = (id: string) => ops<Job>(`/jobs/${id}?tail=300`);

/** Why the button can't be pressed now, or undefined when it can. */
function whyNot(env: Env, d: Deploying, w: Words): string | undefined {
  const why = w.deploy.why;
  if (!d.deploys.allowed) return why.admin;
  if (env === "production" && !d.deploys.production) return why.productionOff;
  if (!d.online) return why.offline;
  if (d.job) return d.job.env ? why.envBusy(d.job.env) : why.checkBusy;
  return undefined;
}

/**
 * Each repository's commit: its name, short hash, when and its subject; [live] (as the runner sees them now): whether
 * GitHub has it and what isn't committed (left out of the deploy).
 */
export function Commits({ repos, now, live }: { repos: Head[]; now: number; live?: boolean }) {
  const w = useWords();
  return (
    <Stack gap={8}>
      {repos.map((r) => (
        <Group key={r.name} gap="xs" wrap="nowrap" align="flex-start" data-testid="commit">
          <IconGitCommit size={16} color="var(--t-text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
          <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
            <Group gap={6} wrap="wrap">
              <Text size="sm" fw={600}>
                {r.name}
              </Text>
              <Text size="xs" className="cy-mono" c="var(--t-accent)">
                {r.head.slice(0, 8)}
              </Text>
              {live &&
                (r.pushed ? (
                  <ToneBadge tone="success">{w.deploy.pushed}</ToneBadge>
                ) : (
                  <ToneBadge tone="muted">{w.deploy.notPushed}</ToneBadge>
                ))}
              {live && r.changed > 0 && (
                <ToneBadge tone="warning">{w.deploy.uncommitted(r.changed)}</ToneBadge>
              )}
            </Group>
            <Text size="xs" c="var(--t-text-secondary)" lineClamp={1} title={r.subject}>
              {w.committed(w.ago(r.at, now))} · {r.subject}
            </Text>
          </Stack>
        </Group>
      ))}
    </Stack>
  );
}

/** A deploy's output, its last lines as its runner told them; kept at the bottom as new ones come, unless scrolled up. */
export function Output({ lines }: { lines: string[] }) {
  const w = useWords();
  const viewport = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  useEffect(() => {
    const v = viewport.current;
    if (v && atEnd.current) v.scrollTop = v.scrollHeight;
  }, [lines]);
  return (
    <ScrollArea.Autosize
      mah={320}
      type="auto"
      viewportRef={viewport}
      onScrollPositionChange={({ y }) => {
        const v = viewport.current;
        if (v) atEnd.current = y + v.clientHeight >= v.scrollHeight - 24;
      }}
      style={{
        background: "var(--t-inset)",
        border: "1px solid var(--t-border)",
        borderRadius: 6,
      }}
      data-testid="job-output"
    >
      <Text
        component="pre"
        className="cy-mono"
        fz={12}
        p="sm"
        m={0}
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {lines.length ? lines.join("\n") : w.common.noOutput}
      </Text>
    </ScrollArea.Autosize>
  );
}

/**
 * The plan, a box per part (S84, the owner: 「如果当前repo没有commit也就没有部署的必要了。部署可以自行选择」): a part that
 * moved is ticked at first and can be held back; one that didn't can be ticked too, and is deployed again (the owner,
 * 2026-11-27: 「我希望还是能够manual deploy。但是可以多选几个去build」). 全选 ticks or clears them all; 只选有更新的 goes back
 * to the parts that moved. [onChoose] (the superadmin's): the parts ticked now.
 */
function Plan({
  rows,
  chosen,
  onChoose,
}: {
  rows: PlanRow[];
  chosen: Set<string>;
  onChoose?: (keys: string[]) => void;
}) {
  const w = useWords();
  const moved = rows.filter((p) => p.changed).map((p) => p.key);
  return (
    <Stack gap="sm" data-testid="plan">
      <Group justify="space-between" wrap="wrap" gap="xs">
        <AllBox keys={rows.map((p) => p.key)} chosen={chosen} onChoose={onChoose} testId="plan-all" />
        {moved.length > 0 && (
          <Button
            size="compact-xs"
            variant="subtle"
            disabled={!onChoose}
            onClick={() => onChoose?.(moved)}
            data-testid="plan-moved"
          >
            {w.deploy.onlyChanged(moved.length)}
          </Button>
        )}
      </Group>
      {byKind(rows).map((g) => (
        <KindParts key={g.kind} kind={g.kind} rows={g.rows} chosen={chosen} onChoose={onChoose} />
      ))}
    </Stack>
  );
}

const KIND_ICONS = {
  app: IconDeviceMobile,
  web: IconWorld,
  webapp: IconAppWindow,
  api: IconServer2,
  ops: IconActivityHeartbeat,
} as const;

/**
 * A kind's parts (the owner, 2026-12-07: 「把服务归类……style可以参考检查一栏 但是有所区别」): as the 检查 card's repositories,
 * a header with its own 全选, but always open, a strip of the accent at its left, its parts' boxes plain inside.
 * [onChoose] gets every part ticked now (this kind's choice with the rest kept).
 */
function KindParts({
  kind,
  rows,
  chosen,
  onChoose,
}: {
  kind: PartKind;
  rows: PlanRow[];
  chosen: Set<string>;
  onChoose?: ((keys: string[]) => void) | undefined;
}) {
  const w = useWords();
  const Icon = KIND_ICONS[kind];
  const mine = rows.map((p) => p.key);
  const choose =
    onChoose && ((keys: string[]) => onChoose([...[...chosen].filter((k) => !mine.includes(k)), ...keys]));
  return (
    <Box
      data-testid={`kind-${kind}`}
      px="md"
      py="sm"
      style={{
        border: "1px solid var(--t-border)",
        borderLeft: "3px solid var(--t-accent)",
        borderRadius: "var(--mantine-radius-md)",
      }}
    >
      <Group justify="space-between" wrap="wrap" gap="xs" mb="sm">
        <Group gap="xs" wrap="nowrap" align="flex-start">
          <Icon size={18} color="var(--t-accent)" style={{ flexShrink: 0, marginTop: 2 }} />
          <Stack gap={0}>
            <Text fw={700} fz="sm">
              {w.kinds[kind].name}
            </Text>
            <Text size="xs" c="var(--t-text-secondary)">
              {w.kinds[kind].line}
            </Text>
          </Stack>
        </Group>
        <AllBox keys={mine} chosen={chosen} onChoose={choose} testId={`plan-all-${kind}`} />
      </Group>
      <TickGrid
        items={rows}
        keyOf={(p) => p.key}
        chosen={chosen}
        {...(choose && { onChoose: choose })}
        head={false}
        testId={`plan-${kind}`}
        allTestId={`plan-all-${kind}`}
        itemTestId={(k) => `part-${k}`}
        label={(p) => <PartLabel p={p} chosen={chosen} />}
      />
    </Box>
  );
}

/** A part's name, whether it moved (有更新, 重新部署 or 不变) and its value: running → next, or next alone. */
function PartLabel({ p, chosen }: { p: PlanRow; chosen: Set<string> }) {
  const w = useWords();
  return (
    <Group gap={6} wrap="wrap" component="span">
      <Text size="sm" fw={600} component="span">
        {w.partName(p.key)}
      </Text>
      {p.changed ? (
        <ToneBadge tone="info">{w.deploy.changed}</ToneBadge>
      ) : chosen.has(p.key) ? (
        <ToneBadge tone="warning">{w.deploy.again}</ToneBadge>
      ) : (
        <ToneBadge tone="muted">{w.deploy.same}</ToneBadge>
      )}
      <Text size="xs" className="cy-mono" c="var(--t-text-secondary)" component="span">
        {p.changed
          ? `${p.running ? partValue(p.running) : w.deploy.never} → ${partValue(p.next)}`
          : partValue(p.next)}
      </Text>
    </Group>
  );
}

/** A column's heading in the 部署 card, and a line under it. */
export function Heading({ title, line }: { title: string; line: string }) {
  return (
    <Stack gap={2} mb="sm">
      <Text size="sm" fw={700}>
        {title}
      </Text>
      <Text size="xs" c="var(--t-text-muted)">
        {line}
      </Text>
    </Stack>
  );
}

const WAKE_COLOUR = {
  asked: "var(--t-text-secondary)",
  restarted: "var(--t-text-secondary)",
  approved: "var(--t-text-secondary)",
  silent: "var(--t-warning)",
  relogin: "var(--t-warning)",
  failed: "var(--t-danger)",
} as const;

/**
 * 唤醒部署电脑 (禄命秘解's tech plan WP92.8; the owner, 2026-11-30: 「一个按钮就行」): while the runner is offline, those who
 * may deploy ask the watcher on its computer to restart it (its answer arrives within a minute or so); the last wake's
 * state below, in words, for everyone looking. Since WP92.10 (the owner, 2026-12-01: 「唤醒不能通过监控系统去运行command
 * 嘛， 还要手动？」) the same press approves that computer's key (auth's devices, the superadmin's): a computer whose
 * deploy session has ended signs in again with it within a minute, no terminal needed.
 */
export function Wake({ d, now }: { d: Deploying; now: number }) {
  const w = useWords();
  const qc = useQueryClient();
  // The runner's computer's key, read while it is offline (its asking shows here); none where auth has none.
  const devices = useQuery({
    queryKey: ["devices"],
    queryFn: () => authAsk<{ items: Device[] }>("/devices"),
    enabled: d.deploys.allowed,
    refetchInterval: 15_000,
    retry: false,
  });
  const items = devices.data?.items ?? [];
  const device = items.find((x) => x.name === d.runner?.machine) ?? items[0];
  const ask = useMutation({
    mutationFn: async () => {
      if (device) await authAsk(`/devices/${device.id}/approve`, {});
      return ops<Partial<Deploying>>("/runner/wake", {});
    },
    onSuccess: (state) => {
      // Shown at once from its answer (the runner's state), then read again.
      qc.setQueryData<Overview>(["overview"], (o) => o && { ...o, ...state });
      void qc.invalidateQueries({ queryKey: ["overview"] });
      void qc.invalidateQueries({ queryKey: ["devices"] });
    },
  });
  const wake = wakeOf(d, now, device, w);
  return (
    <Stack gap={4} align="flex-start" data-testid="wake">
      {d.deploys.allowed && (
        <Button
          size="xs"
          variant="light"
          leftSection={<IconPower size={14} />}
          loading={ask.isPending}
          disabled={wake?.pending}
          onClick={() => ask.mutate()}
          data-testid="wake-ask"
        >
          {w.wake.button}
        </Button>
      )}
      {wake && (
        <Text size="xs" c={WAKE_COLOUR[wake.state]} role="status" data-testid="wake-state">
          {wake.line}
        </Text>
      )}
      {ask.error && (
        <Text size="xs" c="var(--t-danger)" role="alert">
          {problem(ask.error, w)}
        </Text>
      )}
    </Stack>
  );
}

/** How long a job took (or has taken), from when its runner took it. */
const took = (j: Job, now: number, w: Words) =>
  w.span((j.ended ? Date.parse(j.ended) : now) - Date.parse(j.started ?? j.requested));

/**
 * The job asked for here, or going on: its state, who asked and when, how long, the commits it deploys and its output;
 * going on, 停止 (asked first); ended, 收起 ([onHide]).
 */
function JobCard({
  id,
  now,
  allowed,
  onHide,
}: {
  id: string;
  now: number;
  allowed: boolean;
  onHide?: () => void;
}) {
  const w = useWords();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["job", id],
    queryFn: () => jobQuery(id),
    refetchInterval: (x) => (x.state.data && !active(x.state.data) ? false : 2_000),
  });
  const job = q.data;
  if (!job) return null;
  const live = active(job);
  return (
    <Card className={live ? "cy-live" : undefined} data-testid="job">
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="xs">
            <Text fw={700}>{w.deploy.job}</Text>
            <JobBadge state={job.state} />
          </Group>
          {live && allowed && (
            <StopButton
              path={`/jobs/${id}/cancel`}
              asked={job.cancel}
              testId="job-stop"
              onDone={() => void qc.invalidateQueries({ queryKey: ["job", id] })}
            />
          )}
          {!live && onHide && (
            <Button size="xs" variant="default" onClick={onHide}>
              {w.common.hide}
            </Button>
          )}
        </Group>
        <Text size="xs" c="var(--t-text-secondary)">
          {[
            w.askedBy(job.by, w.when(job.requested)),
            job.kind === "switch"
              ? w.switches.what(job.closed, w.switchName(job.service ?? ""))
              : job.only && w.deploy.only(w.list(job.only.map(w.partName))),
            job.machine && w.deploy.machine(job.machine),
            job.state !== "queued" && (live ? w.elapsed : w.took)(took(job, now, w)),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        {job.repos && <Commits repos={job.repos} now={now} />}
        <Output lines={job.output ?? []} />
      </Stack>
    </Card>
  );
}

/**
 * An environment's 部署: the deploying computer (online or not, when it last said so), each repository's commit it
 * would deploy, the button (asked first: what goes, how long it usually takes; production also typed 正式站), and the
 * job asked for or going on. [going]: a deploy going on in [env] (S86: one from a terminal too), which the button's
 * place names; its card below has 停止.
 */
export function DeployPanel({
  env,
  d,
  now,
  going = false,
  deployed,
  from,
  closed = [],
}: {
  env: Env;
  d: Deploying;
  now: number;
  going?: boolean;
  /** What each part runs in [env] now (S84). */
  deployed?: Record<string, string>;
  /** Production's (S88): what each part runs on the preview, the images a production deploy takes. */
  from?: Record<string, string>;
  /** 关闭服务 (S2): the services this site has closed. */
  closed?: string[];
}) {
  const w = useWords();
  const qc = useQueryClient();
  const [asking, ask] = useDisclosure(false);
  const [typed, setTyped] = useState("");
  const [mine, setMine] = useState<string>();
  const r = d.runner;
  const production = env === "production";
  // The plan (S84; production's, S88: the preview's images): the parts that moved are ticked again whenever which ones
  // moved changes.
  const rows = planOf(deployed, production ? productionNext(from, deployed) : r?.parts);
  const moved = rows
    .filter((p) => p.changed)
    .map((p) => p.key)
    .join(",");
  const [chosen, setChosen] = useState(() => new Set(moved ? moved.split(",") : []));
  useEffect(() => setChosen(new Set(moved ? moved.split(",") : [])), [moved]);
  const choose = (keys: string[]) => setChosen(new Set(keys));
  const picked = rows.filter((p) => chosen.has(p.key));
  const start = useMutation({
    mutationFn: () =>
      ops<Job>("/jobs", {
        env,
        ...(env === "production" && { confirm: typed.trim() }),
        ...(rows.length > 0 && { only: picked.map((p) => p.key) }),
      }),
    onSuccess: (j) => {
      setMine(j.id);
      ask.close();
      setTyped("");
      void qc.invalidateQueries({ queryKey: ["overview"] });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
  // The preview's images are built on the deploying computer: no deploy while its Docker is off (CameywareServer rule 43).
  const dockerOff = env === "preview" && d.online && r?.docker === false;
  const reason =
    whyNot(env, d, w) ??
    (going ? w.deploy.why.going : undefined) ??
    (dockerOff ? w.deploy.why.dockerOff(r!.machine) : undefined) ??
    (rows.length > 0 && picked.length === 0
      ? moved
        ? w.deploy.why.none
        : w.deploy.why.same(env)
      : undefined);
  const shown = d.job?.env === env ? d.job.id : mine;
  return (
    <>
      <Card data-testid="deploy">
        <Stack gap="md">
          <Group justify="space-between" wrap="wrap" gap="sm" align="flex-start">
            <Stack gap={6}>
              <Title order={2} fz={18}>
                {w.deploy.title}
              </Title>
              <Group gap="xs" wrap="wrap">
                {d.online ? (
                  <ToneBadge tone="success">{w.common.online}</ToneBadge>
                ) : (
                  <ToneBadge tone="warning">{w.common.offline}</ToneBadge>
                )}
                {r && (
                  <Text size="xs" c="var(--t-text-secondary)" data-testid="runner">
                    {w.reported(r.machine, w.ago(r.seen, now))}
                  </Text>
                )}
              </Group>
              <ClosedNow closed={closed} />
              {!d.online && <Wake d={d} now={now} />}
              {dockerOff && (
                <Alert color="yellow" icon={<IconBrandDocker size={18} />} data-testid="docker-off" maw={560}>
                  {w.deploy.why.dockerOff(r!.machine)}
                </Alert>
              )}
            </Stack>
            <Stack gap={4} align="flex-end" maw={520}>
              <Group gap="xs" justify="flex-end" wrap="wrap">
                <ServiceSwitch
                  env={env}
                  d={d}
                  closed={closed}
                  reason={whyNot(env, d, w) ?? (going ? w.deploy.why.going : undefined)}
                  onAsked={(j) => setMine(j.id)}
                />
                <Button
                  leftSection={<IconRocket size={16} />}
                  disabled={!!reason}
                  onClick={() => {
                    start.reset();
                    ask.open();
                  }}
                  data-testid="deploy-ask"
                >
                  {w.deploy.to(env, rows.length > 0 ? picked.length : 0)}
                </Button>
              </Group>
              {reason && (
                <Text size="xs" ta="right" c="var(--t-text-secondary)" data-testid="deploy-why">
                  {reason}
                </Text>
              )}
            </Stack>
          </Group>
          {/* While this environment's job goes on, its own card says what it deploys. The parts at the left, the
              commits they come from at the right (the owner, 2026-11-27: 「部署部分，要排版合理。左右布局」). */}
          {r && d.job?.env !== env && (
            <Grid gap="xl">
              {rows.length > 0 && (
                <Grid.Col span={{ base: 12, md: 7 }}>
                  <Heading title={w.deploy.parts} line={w.deploy.partsLine(env)} />
                  <Plan rows={rows} chosen={chosen} {...(d.deploys.allowed && { onChoose: choose })} />
                </Grid.Col>
              )}
              <Grid.Col span={{ base: 12, md: rows.length > 0 ? 5 : 12 }}>
                <Heading title={w.common.commits} line={w.deploy.commitsLine(env)} />
                <Commits repos={r.repos} now={now} live />
              </Grid.Col>
            </Grid>
          )}
        </Stack>
        <Modal opened={asking} onClose={ask.close} title={w.deploy.ask(env)} size="lg">
          <Stack gap="md">
            <Text size="sm">
              {production
                ? w.deploy.askProduction(r?.machine ?? "", picked.length)
                : rows.length > 0
                  ? w.deploy.askParts(r?.machine ?? "", picked.length)
                  : w.deploy.askAll(r?.machine ?? "")}
            </Text>
            {rows.length > 0 ? (
              <Stack gap={6} data-testid="deploy-parts">
                {picked.map((p) => (
                  <Group key={p.key} gap="xs" wrap="wrap">
                    <IconRocket size={14} color="var(--t-accent)" />
                    <Text size="sm" fw={600}>
                      {w.partName(p.key)}
                    </Text>
                    <Text size="xs" className="cy-mono" c="var(--t-text-secondary)">
                      {p.changed
                        ? `${p.running ? partValue(p.running) : w.deploy.never} → ${partValue(p.next)}`
                        : w.deploy.againSame(partValue(p.next))}
                    </Text>
                  </Group>
                ))}
              </Stack>
            ) : (
              r && <Commits repos={r.repos} now={now} live />
            )}
            {r?.repos.some((x) => x.changed > 0) && <Alert color="yellow">{w.deploy.uncommittedAlert}</Alert>}
            {env === "production" && (
              <TextInput
                label={w.deploy.typeLabel}
                value={typed}
                onChange={(e) => setTyped(e.currentTarget.value)}
                data-testid="deploy-confirm"
              />
            )}
            {start.error && <Alert color="red">{problem(start.error, w)}</Alert>}
            <Group justify="flex-end">
              <Button variant="default" onClick={ask.close}>
                {w.common.cancel}
              </Button>
              <Button
                leftSection={<IconRocket size={16} />}
                loading={start.isPending}
                disabled={env === "production" && typed.trim() !== "正式站"}
                onClick={() => start.mutate()}
                data-testid="deploy-start"
              >
                {w.deploy.start}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Card>
      {shown && (
        <JobCard
          key={shown}
          id={shown}
          now={now}
          allowed={d.deploys.allowed}
          {...(shown === mine && { onHide: () => setMine(undefined) })}
        />
      )}
    </>
  );
}

/** One job in the list, on a line: its state, when, who, what it deployed, how long; its commits and output on 输出. */
function JobRow({ job, now }: { job: Job; now: number }) {
  const w = useWords();
  const [open, toggle] = useDisclosure(false);
  const out = useQuery({
    queryKey: ["job", job.id],
    queryFn: () => jobQuery(job.id),
    enabled: open,
    refetchInterval: (x) => (open && x.state.data && active(x.state.data) ? 2_000 : false),
  });
  return (
    <Card py="sm" data-testid="job-row">
      <Stack gap="xs">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="sm" wrap="wrap" style={{ minWidth: 0, flex: 1 }}>
            <JobBadge state={job.state} />
            <Text size="sm" fw={600}>
              {w.when(job.requested)}
            </Text>
            <Text size="xs" c="var(--t-text-secondary)">
              {[
                job.by,
                job.kind === "switch"
                  ? w.switches.what(job.closed, w.switchName(job.service ?? ""))
                  : job.only
                    ? w.deploy.only(w.list(job.only.map(w.partName)))
                    : w.deploy.allChanged,
                job.started && w.took(took(job, now, w)),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Group>
          <Button
            size="xs"
            variant="subtle"
            leftSection={<IconTerminal2 size={14} />}
            onClick={toggle.toggle}
            aria-expanded={open}
          >
            {open ? w.deploy.hideOutput : w.deploy.output}
          </Button>
        </Group>
        {open && job.repos && (
          <Text size="xs" className="cy-mono" c="var(--t-text-muted)" style={{ overflowWrap: "anywhere" }}>
            {[
              job.machine && w.deploy.machine(job.machine),
              ...job.repos.map((r) => `${r.name} ${r.head.slice(0, 8)}`),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        )}
        {open && <Output lines={out.data?.output ?? []} />}
      </Stack>
    </Card>
  );
}

/**
 * An environment's deploys asked for from the page: in pages, by state with each one's count, searched by who, the
 * computer, a repository or a commit (RecordsList). A log: none is deleted here (the backend keeps 90 days), as 部署记录.
 */
export function JobsList({ env, now }: { env: Env; now: number }) {
  const w = useWords();
  return (
    <RecordsList<JobState, Job>
      name="jobs"
      path="/jobs"
      fixed={{ env }}
      states={STATES}
      words={w.job}
      placeholder={w.deploy.search}
      none={w.deploy.noJobs}
      nothing={w.deploy.noMatch}
      refetch={(d) => (d?.items.some(active) ? 3_000 : 15_000)}
    >
      {(items, state) =>
        // The job going on has its card at the top: here only when 等部署电脑接手 or 进行中 is asked for.
        items
          .filter((j) => state === j.state || !active(j))
          .map((j) => <JobRow key={j.id} job={j} now={now} />)
      }
    </RecordsList>
  );
}
