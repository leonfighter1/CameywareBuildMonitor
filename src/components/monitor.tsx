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
import { ago } from "@/lib/words";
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
                    ? "这个账号需要人机验证：请先在官网登录一次，再回来登录。"
                    : x instanceof ApiError && x.status === 401
                      ? "账号或密码不对。"
                      : x instanceof Unreachable
                        ? x.reloading
                          ? "连不上服务器，正在刷新页面……"
                          : "连不上服务器：Cloudflare 的访问凭证可能过期了，请按 Ctrl+F5 刷新页面再登录。"
                        : "现在登录不了，请稍后再试。",
                ),
              )
              .finally(() => setBusy(false));
          }}
        >
          <Stack>
            <Title order={1} fz={24}>
              部署监控
            </Title>
            <Text size="sm" c="var(--t-text-secondary)">
              用官网的账号登录：网站管理员和超级管理员可以查看。
            </Text>
            <TextInput
              label="用户名或邮箱"
              value={login}
              onChange={(e) => setLogin(e.currentTarget.value)}
              autoComplete="username"
              data-testid="login"
            />
            <PasswordInput
              label="密码"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete="current-password"
              data-testid="password"
            />
            {error && <Alert color="red">{error}</Alert>}
            <Button type="submit" loading={busy} disabled={!login.trim() || !password} data-testid="sign-in">
              登录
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
        {...(env === "production" && { from: overview.envs.preview.deployed })}
      />
      {running && <RunCard run={running} now={now} estimate={estimate} overlap={overlap} canStop={canStop} />}
      <Title order={2} fz={18}>
        服务
      </Title>
      <Services services={services} now={now} />
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Title order={2} fz={18}>
          记录
        </Title>
        <SegmentedControl
          value={records}
          onChange={(v) => setRecords(v as "runs" | "jobs")}
          data={[
            { value: "runs", label: "部署记录" },
            { value: "jobs", label: "从页面发起的部署" },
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
  const [tab, setTab] = useState<Tab>("preview");
  const areas = useQuery({ ...checkAreasQuery(overview), enabled: tab !== "checks" });
  const cms = useQuery({ ...CMS_QUERY, enabled: tab !== "cms" });
  const github = useQuery({ ...GITHUB_QUERY, enabled: tab !== "github" });
  const work = workNow(overview, areas.data, cms.data, github.data, now);
  const tabs: [Tab, string, ReactNode][] = [
    ["preview", "预览站", <IconRocket key="i" size={16} />],
    ["production", "正式站", <IconServer key="i" size={16} />],
    ["checks", "检查", <IconChecklist key="i" size={16} />],
    ["cms", "CMS 部署", <IconCloud key="i" size={16} />],
    ["github", "GitHub 构建", <IconBrandGithub key="i" size={16} />],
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
              部署监控
            </Title>
            <Text size="sm" c="var(--t-text-secondary)">
              服务器上正在做什么：上传、载入镜像、启动、健康检查、官网重建，各仓库的检查，以及 CMS 和 GitHub
              的构建。
            </Text>
          </Stack>
          <Group gap="sm">
            {agent &&
              (agent.at && !agent.stale ? (
                <ToneBadge tone="success">服务器数据 {ago(agent.at, now)}</ToneBadge>
              ) : (
                <ToneBadge tone="warning">
                  服务器的监听程序没有上报{agent.at ? `（${ago(agent.at, now)}）` : ""}
                </ToneBadge>
              ))}
            <Button variant="default" size="xs" onClick={() => session.set(undefined)}>
              退出
            </Button>
          </Group>
        </Group>
        {stale && (
          <Alert color="yellow" data-testid="page-stale">
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Text size="sm">部署监控的网页已经更新，这个页面还是旧版本。刷新后再部署。</Text>
              <Button size="xs" onClick={() => window.location.reload()}>
                刷新
              </Button>
            </Group>
          </Alert>
        )}
        {forbidden ? (
          <Alert color="red">这个账号不是网站管理员或超级管理员，不能查看部署监控。</Alert>
        ) : overview.error ? (
          <Alert color="red">现在读不到监控的数据：{(overview.error as Error).message}</Alert>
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
