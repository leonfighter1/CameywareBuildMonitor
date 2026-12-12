/** What cameyware_api's services/build-monitor answers (its src/catalog.ts, runs.ts and sources.ts). */
export type Env = "preview" | "production";
export type Health = "online" | "starting" | "unhealthy" | "restarting" | "stopped";
export type State = "running" | "done" | "failed";

export interface ServiceView {
  env: Env;
  project: string;
  group: string;
  service: string;
  container: string;
  image: string;
  health: Health;
  checked: boolean;
  status: string;
  since?: string;
  version?: string;
}

export interface Step {
  key: string;
  /** local (S80): a step on the deploying computer, as its script says. */
  kind: "upload" | "load" | "start" | "restart" | "exec" | "container" | "local";
  group: string;
  file?: string;
  service?: string;
  script?: string;
  state: State;
  started: string;
  ended?: string;
  bytes?: number;
  expect?: number;
  speed?: number;
  /** A local step's words (S80), in 简体中文; [name_en] in English (2026-12-05; older runs have none). */
  name?: string;
  name_en?: string;
  /** Its category (S86): a part (PART_KEYS), health (健康检查) or prep (准备); none for the rest. */
  part?: string;
}

/** The computer a deploy ran on (S80): each its own. */
export interface Machine {
  name: string;
  os: string;
  cpu: string;
  cores: number;
  memory_gb: number;
}

export interface Run {
  id: string;
  env: Env;
  state: State;
  started: string;
  ended?: string;
  steps: Step[];
  versions?: Record<string, Record<string, string>>;
  /** The deploy's script's own report (S80): who ran it on which computer; open while it goes on. */
  deploy?: {
    id: string;
    by: string;
    machine: Machine;
    open: boolean;
    state?: State;
    seen: string;
    /** The parts it deploys (S84), what its 通常 is measured against. */
    parts?: string[];
    /** Those deployed again, unchanged (S86); its process, which 停止 ends; 停止 asked, and how it ended. */
    again?: string[];
    pid?: number;
    stopping?: boolean;
    stopped?: boolean;
  };
}

/** A category a deploy goes through, and how long it usually takes (S86: the monitor's categories.ts), ms. */
export interface Expected {
  category: string;
  typical: number | null;
}

export interface Agent {
  at: string | null;
  stale: boolean;
}

export interface Overview extends Deploying {
  agent: Agent;
  /** [estimate]: the categories the deploy going on goes through, and their 通常 (S86). */
  /** [deployed]: what each part runs now (S84: its groups' deployed.json; PART_KEYS). */
  envs: Record<
    Env,
    {
      services: ServiceView[];
      running: Run | null;
      estimate?: Expected[] | null;
      /** How much the categories of the deploy going on overlap (S87: two lanes at once), 1 before any. */
      overlap?: number;
      deployed?: Record<string, string>;
      /** 关闭服务 (CameywareServer S2): the services this site has closed. */
      closed?: string[];
    }
  >;
}

export type RunsPage = Page<State, Run>;

export interface CmsDeployment {
  id: number;
  env: string;
  action: string;
  status: State;
  by: string;
  files: number;
  started_at: string;
  ended_at?: string;
  log: string[];
}

export interface ActionRun {
  repo: string;
  id: number;
  workflow: string;
  title: string;
  branch: string;
  event: string;
  status: string;
  conclusion: string | null;
  started: string;
  updated: string;
  url: string;
  jobs?: {
    name: string;
    status: string;
    conclusion: string | null;
    steps: { name: string; status: string; conclusion: string | null }[];
  }[];
}

export type Source<T> = { configured: false } | ({ configured: true } & T) | { error: string };

/** Deploys asked for from the page (S83, its src/jobs.ts): one at a time, run by the runner on the deploying computer. */
export type JobState = "queued" | "running" | "done" | "failed" | "cancelled";

/** A repository as the runner sees it: its committed HEAD, whether GitHub has it, what isn't committed. */
export interface Head {
  name: string;
  head: string;
  subject: string;
  at: string;
  pushed: boolean;
  changed: number;
}

export interface Runner {
  machine: string;
  seen: string;
  repos: Head[];
  /** Each part's value at those heads (S84), what a deploy now would make it. */
  parts?: Record<string, string>;
  job?: string;
  /** It runs checks (S93); one from before takes none (the monitor refuses them: runner_old). */
  checks?: boolean;
  /** 关闭服务 (S2): the services a site can close, those asking a second confirmation; none: it can't switch them. */
  services?: { all: string[]; critical: string[] };
  /** Whether Docker runs on its computer (CameywareServer rule 43: the preview's images are built there); none: a runner from before. */
  docker?: boolean;
}

export interface Job {
  id: string;
  /** A deploy's environment (a check has none, S93). */
  env?: Env;
  /** A check of the harness's areas (S93), a service closed or opened (关闭服务, S2); none: a deploy. */
  kind?: "check" | "switch";
  /** A switch's service, and whether it closes it (false: opens it). */
  service?: string;
  closed?: boolean;
  /** The areas a check runs, as ticked; the check it made. */
  areas?: AreaKey[];
  check?: string;
  by: string;
  requested: string;
  state: JobState;
  started?: string;
  ended?: string;
  machine?: string;
  /** The commits it deployed. */
  repos?: Head[];
  /** The parts it may change (S84, as ticked); none: every part that moved. */
  only?: string[];
  /** Each part's value as its runner took it. */
  parts?: Record<string, string>;
  /** Its run (the deploy's report). */
  deploy?: string;
  cancel?: boolean;
  lines: number;
  /** Its output's last lines (GET /jobs/{id}). */
  output?: string[];
}

/**
 * 唤醒部署电脑 (WP92.8, its src/jobs.ts): the last wake asked for; the watcher on the runner's computer restarted the
 * runner's task (did restarted) or couldn't (failed, and why).
 */
export interface Wake {
  requested_at: string;
  by: string;
  handled_at?: string;
  did?: "restarted" | "failed";
  detail?: string;
}

/**
 * A deploying computer's key (禄命秘解 S92 WP92.10, auth's GET /auth/v1/devices): when it last asked for a new deploy
 * session (its own ended), and until when the superadmin's approval lasts.
 */
export interface Device {
  id: string;
  name: string;
  created_at: string;
  asked_at?: string;
  approved_until?: string;
}

/** The runner and the job going on (/runner, and on /overview); what this caller may ask for. */
export interface Deploying {
  online: boolean;
  runner?: Runner;
  /** When the watcher on the runner's computer last said that computer is up (WP92.8: every minute). */
  watch_seen_at?: string;
  wake?: Wake;
  job: Job | null;
  /** allowed: the superadmin; production: the monitor's OPS_PRODUCTION_DEPLOYS (on since S88). */
  deploys: { allowed: boolean; production: boolean };
}

export type JobsPage = Page<JobState, Job>;

/**
 * The checks (禄命秘解 S93; services/build-monitor's src/checks.ts): the harness of the company's repositories run by
 * area on the deploying computer, each area's progress by its test files done of all (a gate without test files is one
 * step). A log kept 30 days, never deleted by hand.
 */
export type CheckState = "running" | "passed" | "failed" | "stopped";
export type AreaState = "waiting" | "running" | "passed" | "failed" | "stopped" | "not_run";

/** An area of a repository's harness (its .harness.json's "area"). */
export interface AreaKey {
  repo: string;
  area: string;
}

export interface FileFailure {
  file: string;
  gate?: string;
  failed: string[];
  errors?: string[];
}

/** An area in a check: where it is, its files done of all and its steps, what failed. */
export interface AreaRun extends AreaKey {
  state: AreaState;
  started?: string;
  ended?: string;
  secs?: number;
  gates: string[];
  /** The gate going on, and its nested step last heard. */
  gate?: string;
  step?: string;
  last_file?: string;
  files_done: number;
  files: number;
  /** Whether [files] is still the glob's estimate for a gate. */
  estimate: boolean;
  steps: number;
  steps_done: number;
  ended_gates: string[];
  failures: FileFailure[];
  failed_gate?: string;
  /** A failure's key lines (harness-check's summary, redacted). */
  lines?: string[];
}

export interface Check {
  id: string;
  state: CheckState;
  by: string;
  machine: Machine;
  started: string;
  ended?: string;
  secs?: number;
  areas: AreaRun[];
  repos?: { name: string; head: string }[];
  /** The page's job that ran it. */
  job?: string;
  pid?: number;
  stopping?: boolean;
  /** Ended by the monitor: silent too long. */
  lost?: boolean;
  seen: string;
}

/** An area's last result, kept for good. */
export interface LastResult {
  state: "passed" | "failed" | "stopped";
  at: string;
  secs?: number;
  check: string;
  files_done: number;
  files: number;
}

/** GET /checks/areas: each repository's areas (the runner's count; null until it has counted), the check going on. */
export interface CheckAreas {
  counted_at: string | null;
  items: (AreaKey & { files: number; steps: number; last: LastResult | null })[];
  check: Check | null;
  /** The superadmin: may run and stop checks. */
  allowed: boolean;
}

/** A page of records (runs, jobs, checks): by state with each one's count, how many match, how many in all. */
export interface Page<S extends string, T> {
  items: T[];
  counts: Record<S, number>;
  total: number;
  all: number;
  page: number;
  per_page: number;
}

export type ChecksPage = Page<CheckState, Check>;
