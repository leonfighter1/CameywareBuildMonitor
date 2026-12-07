"use client";
import {
  Alert,
  Button,
  Card,
  Container,
  Group,
  PasswordInput,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useInterval } from "@mantine/hooks";
import { IconBrandGithub, IconChecklist, IconCloud, IconRocket, IconServer } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, ops, session, signIn, takeHandoff, Unreachable } from "@/lib/api";
import type { Env, Overview } from "@/lib/types";
import { LangToggle, useWords } from "./lang";
import { RunningBadge, ToneBadge } from "./bits";
import { checkAreasQuery, ChecksTab } from "./checks";
import { DeployPanel, JobsList } from "./deploy";
import { RunCard } from "./run-card";
import { RunsList } from "./runs-list";
import { Services } from "./services";
import { GoingOnStrip, type Tab, workNow } from "./going-on";
import { CMS_QUERY, CmsTab, GITHUB_QUERY, GithubTab } from "./sources";

/** The clock the page's times count from, a second at a time. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  const tick = useInterval(() => setNow(Date.now()), 1000);
  useEffect(() => {
    tick.start();
    return tick.stop;
  }, [tick]);
  return now;
}

function SignIn() {
  const w = useWords();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <Container size={460} py={64}>
      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            setError(undefined);
            signIn(login.trim(), password)
              .catch((x: unknown) =>
                setError(
                  x instanceof ApiError && x.code === "captcha_required"
                    ? w.signIn.captcha
                    : x instanceof ApiError && x.status === 401
                      ? w.signIn.wrong
                      : x instanceof Unreachable
                        ? x.reloading
                          ? w.signIn.reloading
                          : w.signIn.unreachable
                        : w.signIn.later,
                ),
              )
              .finally(() => setBusy(false));
          }}
        >
          <Stack>
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Title order={1} fz={24}>
                {w.title}
              </Title>
              <LangToggle />
            </Group>
            <Text size="sm" c="var(--t-text-secondary)">
              {w.signIn.intro}
            </Text>
            <TextInput
              label={w.signIn.login}
              value={login}
              onChange={(e) => setLogin(e.currentTarget.value)}
              autoComplete="username"
              data-testid="login"
            />
            <PasswordInput
              label={w.signIn.password}
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete="current-password"
              data-testid="password"
            />
            {error && <Alert color="red">{error}</Alert>}
            <Button type="submit" loading={busy} disabled={!login.trim() || !password} data-testid="sign-in">
              {w.signIn.button}
            </Button>
          </Stack>
        </form>
      </Card>
    </Container>
  );
}

/**
 * An environment: its 部署 card, the deploy going on (with its ring), its services, then one of its two records at a
 * time (the owner, 2026-11-27: 「整个UI还是显得内容太多了」): 部署记录 (every deploy the server saw) or 从页面发起的部署.
 */
function EnvTab({ env, overview, now }: { env: Env; overview: Overview; now: number }) {
  const w = useWords();
  const { services, running, estimate, overlap } = overview.envs[env];
  const [records, setRecords] = useState<"runs" | "jobs">("runs");
  const canStop = overview.deploys.allowed;
  return (
    <Stack gap="lg">
      <DeployPanel
        env={env}
        d={overview}
        now={now}
        going={!!running?.deploy?.open}
        deployed={overview.envs[env].deployed}
        closed={overview.envs[env].closed ?? []}
        {...(env === "production" && { from: overview.envs.preview.deployed })}
      />
      {running && <RunCard run={running} now={now} estimate={estimate} overlap={overlap} canStop={canStop} />}
      <Title order={2} fz={18}>
        {w.envTab.services}
      </Title>
      <Services services={services} now={now} />
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Title order={2} fz={18}>
          {w.envTab.records}
        </Title>
        <SegmentedControl
          value={records}
          onChange={(v) => setRecords(v as "runs" | "jobs")}
          data={[
            { value: "runs", label: w.envTab.runs },
            { value: "jobs", label: w.envTab.jobs },
          ]}
          data-testid="records"
        />
      </Group>
      {records === "runs" ? (
        <RunsList env={env} now={now} estimate={estimate} overlap={overlap} canStop={canStop} />
      ) : (
        <JobsList env={env} now={now} />
      )}
    </Stack>
  );
}

/**
 * The five tabs, each with 运行中 while something goes on in it, and under them what goes on now in the open one
 * (GoingOnStrip). Their answers are read by the tab open (its own reading, as often as it needs); the others here, as often as
 * their tabs would, only while they are closed (one reader at a time), for the strip and the badges.
 */
export function MonitorTabs({ overview, now }: { overview: Overview; now: number }) {
  const w = useWords();
  const [tab, setTab] = useState<Tab>("preview");
  const areas = useQuery({ ...checkAreasQuery(overview), enabled: tab !== "checks" });
  const cms = useQuery({ ...CMS_QUERY, enabled: tab !== "cms" });
  const github = useQuery({ ...GITHUB_QUERY, enabled: tab !== "github" });
  const work = workNow(overview, areas.data, cms.data, github.data, now, w);
  const tabs: [Tab, string, ReactNode][] = [
    ["preview", w.env.preview, <IconRocket key="i" size={16} />],
    ["production", w.env.production, <IconServer key="i" size={16} />],
    ["checks", w.tabs.checks, <IconChecklist key="i" size={16} />],
    ["cms", w.tabs.cms, <IconCloud key="i" size={16} />],
    ["github", w.tabs.github, <IconBrandGithub key="i" size={16} />],
  ];
  return (
    <Tabs value={tab} onChange={(v) => v && setTab(v as Tab)} keepMounted={false}>
      <Tabs.List mb="md">
        {tabs.map(([value, name, icon]) => (
          <Tabs.Tab
            key={value}
            value={value}
            leftSection={icon}
            {...(work.some((w) => w.tab === value) && {
              rightSection: <RunningBadge testId={`running-${value}`} />,
            })}
            data-testid={`tab-${value}`}
          >
            {name}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <GoingOnStrip work={work.filter((w) => w.tab === tab)} now={now} />
      <Tabs.Panel value="preview">
        <EnvTab env="preview" overview={overview} now={now} />
      </Tabs.Panel>
      <Tabs.Panel value="production">
        <EnvTab env="production" overview={overview} now={now} />
      </Tabs.Panel>
      <Tabs.Panel value="checks">
        <ChecksTab overview={overview} now={now} />
      </Tabs.Panel>
      <Tabs.Panel value="cms">
        <CmsTab now={now} />
      </Tabs.Panel>
      <Tabs.Panel value="github">
        <GithubTab now={now} />
      </Tabs.Panel>
    </Tabs>
  );
}

function Monitor() {
  const w = useWords();
  const now = useNow();
  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => ops<Overview>("/overview"),
    // Every 3 seconds while a deploy runs anywhere or one asked for waits (S83), else every 15.
    refetchInterval: (q) =>
      q.state.data && (q.state.data.job || Object.values(q.state.data.envs).some((e) => e.running))
        ? 3_000
        : 15_000,
  });
  const forbidden = overview.error instanceof ApiError && overview.error.status === 403;
  // Auth restarting (a deploy, 2026-12-05): the monitor can't check the session a moment; the last data stays, said so.
  const authAway = overview.error instanceof ApiError && overview.error.code === "auth_unavailable";
  const agent = overview.data?.agent;
  // This page's own commit (set by the deploy that built it, S84) against the one the preview runs now: a page left
  // open after a newer one went out asks to be reloaded (2026-11-27: a deploy asked from the old page had no parts).
  const mine = process.env.NEXT_PUBLIC_PAGE_COMMIT;
  const served = overview.data?.envs.preview.deployed?.page;
  const stale = !!mine && !!served && served !== mine;
  return (
    <Container py="xl">
      <Stack gap="lg">
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Stack gap={4}>
            <Text className="cy-overline cy-mono">Cameyware // ops monitor</Text>
            <Title order={1} fz={30}>
              {w.title}
            </Title>
            <Text size="sm" c="var(--t-text-secondary)">
              {w.header.intro}
            </Text>
          </Stack>
          <Group gap="sm">
            {agent &&
              (agent.at && !agent.stale ? (
                <ToneBadge tone="success">{w.header.fresh(w.ago(agent.at, now))}</ToneBadge>
              ) : (
                <ToneBadge tone="warning">
                  {w.header.silent(agent.at ? w.ago(agent.at, now) : undefined)}
                </ToneBadge>
              ))}
            <LangToggle />
            <Button variant="default" size="xs" onClick={() => session.set(undefined)}>
              {w.header.signOut}
            </Button>
          </Group>
        </Group>
        {stale && (
          <Alert color="yellow" data-testid="page-stale">
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Text size="sm">{w.header.stale}</Text>
              <Button size="xs" onClick={() => window.location.reload()}>
                {w.header.reload}
              </Button>
            </Group>
          </Alert>
        )}
        {authAway && (
          <Alert color="yellow" data-testid="auth-away">
            {w.header.authAway}
          </Alert>
        )}
        {forbidden ? (
          <Alert color="red">{w.header.forbidden}</Alert>
        ) : overview.error && !authAway ? (
          <Alert color="red">{w.header.noData((overview.error as Error).message)}</Alert>
        ) : (
          overview.data && <MonitorTabs overview={overview.data} now={now} />
        )}
      </Stack>
    </Container>
  );
}

/** Signed in, the monitor; else its sign-in. A code handed over from the CMS signs in first (takeHandoff). */
export function App() {
  const signedIn = useSyncExternalStore(
    session.subscribe,
    () => !!session.get(),
    () => false,
  );
  const [handing, setHanding] = useState(true);
  useEffect(() => {
    void takeHandoff().finally(() => setHanding(false));
  }, []);
  if (handing && !signedIn) return null;
  return signedIn ? <Monitor /> : <SignIn />;
}
