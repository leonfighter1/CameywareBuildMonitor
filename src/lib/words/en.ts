/**
 * The page's words in English (the owner, 2026-12-05: 「给部署监控的网站增加英文内容」): zh.ts's keys, said as an engineer's
 * dashboard says them, short and plain. Its type is zh.ts's, so a key missing here doesn't build (words.test.ts too).
 * Product names (禄命秘解) stay as they are.
 */
import type { Env, Machine } from "../types";
import type { Dict } from "./zh";

/** A count with its noun: 1 file, 3 files. */
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A span of time: 45 s, 3 min 12 s, 2 h 5 min, 3 days. */
function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min${s % 60 ? ` ${s % 60} s` : ""}`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
  return count(Math.floor(h / 24), "day");
}

/** An environment's name as a tab says it, and inside a sentence. */
const ENV: Record<Env, string> = { preview: "Preview", production: "Production" };
const env = (e: Env) => ENV[e].toLowerCase();

const OFFLINE =
  "The deploying computer is offline: press “Wake the deploying computer” to restart its runner (that computer must be on).";
const RUNNER_OLD =
  "The runner on the deploying computer is out of date: run npm run runner:install there (in C:\\CameywareCorpApps\\server) before running checks from this page.";
const PRODUCTION_OFF =
  "Production deploys from this page aren't turned on yet (the monitor's OPS_PRODUCTION_DEPLOYS)";
const BUSY = "A deploy is running: one deploy or check at a time.";

export const en: Dict = {
  htmlLang: "en",
  name: "English",
  title: "Build monitor",
  toggle: "Language",

  span,
  ago: (iso: string, now = Date.now()) => `${span(now - Date.parse(iso))} ago`,
  /** A time where the reader is: Nov 26, 17:05:02. */
  when: (iso: string) =>
    new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }),
  list: (xs: readonly string[]) => xs.join(", "),
  clauses: (xs: readonly string[]) => xs.join("; "),
  elapsed: (s: string) => `${s} elapsed`,
  total: (s: string) => `${s} total`,
  took: (s: string) => `took ${s}`,
  about: (s: string) => `about ${s}`,
  usual: (s: string) => `usually ${s}`,
  started: (t: string) => `started ${t}`,
  askedBy: (by: string, t: string) => `asked by ${by} at ${t}`,
  reported: (machine: string, ago: string) => `${machine} · reported ${ago}`,
  committed: (ago: string) => `committed ${ago}`,
  perSecond: (b: string) => `${b}/s`,
  files: (n: number) => count(n, "file"),
  machineLine: (m: Machine) =>
    `${m.name} · ${m.os} · ${m.cpu} (${count(m.cores, "core")}) · ${m.memory_gb} GB RAM`,

  env: ENV,
  projects: {
    lumingmijie: "禄命秘解",
    auth: "Accounts",
    website: "Company website",
    cms: "Website CMS",
    nexusbuild: "NEXUS BUILD",
    leeyonge: "LeeYonge Atelier",
    tunnel: "Cloudflare tunnel",
    other: "Other",
  },
  groups: {
    "lumingmijie-app-preview": "禄命秘解 app group",
    "lumingmijie-app-production": "禄命秘解 app group",
    "cameyware-web-preview": "Website group",
    "nexusbuild-app-preview": "NEXUS BUILD group",
    "nexusbuild-app-production": "NEXUS BUILD group",
    "leeyonge-app-preview": "LeeYonge Atelier group",
    "leeyonge-app-production": "LeeYonge Atelier group",
  },
  webServices: {
    web: "Website pages",
    api: "Website backend",
    cms: "CMS editor",
    cmsapi: "CMS backend",
    tunnel: "Tunnel",
  },
  appServices: {
    app: "禄命秘解 API",
    web: "Web app and admin",
    auth: "Accounts service",
    database: "Database",
    tunnel: "Tunnel",
    "nexusbuild-api": "NEXUS BUILD API",
    "nexusbuild-worker": "NEXUS BUILD worker",
    "nexusbuild-web": "NEXUS BUILD web app",
    "nexusbuild-db": "NEXUS BUILD database",
    "leeyonge-api": "LeeYonge API",
    "leeyonge-web": "LeeYonge website",
    "leeyonge-db": "LeeYonge database",
  },
  parts: {
    app: "禄命秘解 (API, web app and admin)",
    auth: "Accounts service",
    website: "Website backend",
    cmsapi: "CMS backend",
    cms: "CMS editor",
    site: "Website pages",
    monitor: "Monitor backend",
    page: "Monitor page",
    agent: "Server agent",
    nexusbuild: "NEXUS BUILD (API and web app)",
    leeyonge: "LeeYonge Atelier (API and website)",
  },
  switches: {
    button: "Close / open services…",
    title: (e: Env) => `${env(e)}: close or open services`,
    intro:
      'A closed service keeps running and can be deployed, but isn\'t open: its API answers "This service is closed for now", its pages say so; health checks and payment and mail webhooks go on. Opening it takes effect at once, no deploy.',
    names: {
      lumingmijie: "禄命秘解",
      nexusbuild: "NEXUS BUILD",
      leeyonge: "LeeYonge Atelier",
      auth: "Accounts service",
      website: "Website backend",
    },
    open: "Open",
    closed: "Closed",
    close: "Close",
    reopen: "Open",
    what: (closed: boolean | undefined, name: string) => `${closed ? "Close" : "Open"} ${name}`,
    confirm: (closed: boolean, name: string, e: Env) => `${closed ? "Close" : "Open"} ${name} on ${env(e)}?`,
    critical: (name: string) =>
      `${name} is shared by every app: closing it stops every sign-in (or the website's forms) until it opens again.`,
    sure: "I know it affects every app: close it",
    go: "Confirm",
    runnerOld: "The deploying computer's runner can't switch services yet: run npm run runner:install there.",
    closedNow: (names: string) => `Closed: ${names}`,
  },
  kinds: {
    app: { name: "App", line: "Apps: API, web app and admin" },
    web: { name: "Website", line: "The company website, its backend and CMS" },
    webapp: { name: "Web App", line: "Standalone web apps" },
    api: { name: "Shared services", line: "Services every app shares" },
    ops: { name: "Operations", line: "The build monitor and the server agent" },
  },
  categories: {
    health: "Health checks",
    prep: "Prepare",
    app: "禄命秘解",
    nexusbuild: "NEXUS BUILD",
    leeyonge: "LeeYonge Atelier",
  },
  health: {
    online: "Online",
    starting: "Starting",
    unhealthy: "Unhealthy",
    restarting: "Restarting",
    stopped: "Stopped",
  },
  state: { running: "Running", done: "Done", failed: "Failed" },
  job: {
    queued: "Waiting for runner",
    running: "Running",
    done: "Done",
    failed: "Failed",
    cancelled: "Stopped",
  },
  area: {
    waiting: "Waiting",
    running: "Running",
    passed: "Passed",
    failed: "Failed",
    stopped: "Stopped",
    not_run: "Not run",
  },
  step: {
    upload: (file: string) => `Upload ${file}`,
    load: (file: string) => `Load image ${file}`,
    start: (group: string) => `Start ${group}`,
    restart: (service: string) => `Restart ${service}`,
    run: (script: string) => `Run ${script}`,
    container: (service: string) => `${service}: waiting for its health check`,
    // A run from before the deploys said their steps in English: its Chinese words.
    local: (s) => s.name_en ?? s.name ?? "",
    scripts: {
      "rebuild-sites": "Rebuild the website and CMS preview",
      "take-site": "Take the website's code",
    },
  },

  common: {
    running: "Running",
    stopping: "Stopping",
    hide: "Hide",
    cancel: "Cancel",
    online: "Deploying computer online",
    offline: "Deploying computer offline",
    commits: "Commits",
    noOutput: "No output yet.",
    elapsed: "Elapsed",
    total: "Total",
    left: "Left",
    now: "Now",
  },
  signIn: {
    intro: "Sign in with your website account. Site admins and superadmins can view.",
    login: "Username or email",
    password: "Password",
    button: "Sign in",
    captcha: "This account needs a human check: sign in on the website once, then come back.",
    wrong: "Wrong username or password.",
    reloading: "Can't reach the server; reloading the page…",
    unreachable:
      "Can't reach the server: Cloudflare's access pass may have expired. Press Ctrl+F5 to reload, then sign in.",
    later: "Can't sign in right now. Try again later.",
  },
  header: {
    intro:
      "What the server is doing: uploads, image loads, starts, health checks, website rebuilds, each repository's checks, and the CMS's and GitHub's builds.",
    fresh: (ago: string) => `Server data ${ago}`,
    silent: (ago?: string) => `The server's agent hasn't reported${ago ? ` (${ago})` : ""}`,
    signOut: "Sign out",
    stale: "A newer version of this page is out and this one is old. Reload before you deploy.",
    reload: "Reload",
    forbidden: "This account isn't a site admin or superadmin, so it can't view the build monitor.",
    noData: (m: string) => `Can't read the monitor's data right now: ${m}`,
    authAway:
      "The accounts service is restarting (a deploy). Trying again shortly; no need to sign in again.",
  },
  tabs: { checks: "Checks", cms: "CMS deploys", github: "GitHub builds" },
  envTab: { services: "Services", records: "History", runs: "All deploys", jobs: "From this page" },
  going: {
    label: "Work going on",
    none: "Nothing going on right now",
    count: (n: number) => `Going on · ${n}`,
    deploy: (e: Env) => `${ENV[e]} deploy`,
    check: "Check",
    switch: (e: Env) => `Service switch on ${env(e)}`,
  },
  records: {
    search: "Search",
    all: "All",
    perPageLabel: "Per page",
    perPage: (n: number) => `${n} per page`,
  },
  selectAll: (n: number, of: number) => `Select all (${n}/${of})`,
  stop: {
    button: "Stop",
    asked: "Stopping…",
    deploy: {
      title: "Stop this deploy?",
      body: "The deploying computer ends this deploy's build and upload at once. A step already begun on the server (starting a group of services, say) may finish; the deploy is marked stopped and you can deploy again later.",
      keep: "Keep deploying",
      stop: "Stop deploy",
    },
    check: {
      title: "Stop this check?",
      body: "The deploying computer ends this check's processes (the tests and what they started) at once. The area running is marked stopped and those not begun not run; you can run them again later.",
      keep: "Keep checking",
      stop: "Stop check",
    },
  },
  problem: {
    unreachable: "Can't reach the build monitor right now. Try again later.",
    forbidden: "Only a superadmin can deploy or run checks from this page.",
    busy: "A deploy or check is already running: one at a time.",
    runnerOld: RUNNER_OLD,
    areas: "The ticked areas don't match: reload the page and tick them again.",
    offline: "The deploying computer is offline; nothing was started.",
    productionOff: `${PRODUCTION_OFF}.`,
    confirm: "Type 正式站 to confirm.",
    notStoppable: "Already ended, or nothing to stop on the deploying computer.",
    runnerOnline: "The deploying computer is already online; no need to wake it.",
    dockerOff:
      "Docker isn't running on the deploying computer: open Docker Desktop first, then deploy the preview.",
  },
  wake: {
    button: "Wake the deploying computer",
    approved: (until: string) =>
      `Approved the deploying computer to sign in again (valid until ${until}); it picks this up within a minute, then comes online.`,
    relogin: (at: string) =>
      `The deploying computer's deploy sign-in has expired (it asked at ${at}): press “Wake the deploying computer” to approve a new one.`,
    restarted: (at: string) =>
      `The deploying computer restarted its runner (${at}); it should come online shortly.`,
    failed: (at: string, why?: string) =>
      `The deploying computer couldn't restart its runner (${at}): ${why ?? "no reason given"}`,
    silent:
      "No word from the deploying computer: it may be off, asleep or offline. If its deploy sign-in expired and it has no device key, run npm run deploy:login in CameywareServer on that computer.",
    asked: (at: string) => `Wake requested (${at}); waiting for the deploying computer…`,
  },
  deploy: {
    title: "Deploy",
    why: {
      admin: "Only a superadmin can deploy from this page; site admins can view.",
      productionOff: `${PRODUCTION_OFF}; only preview for now.`,
      offline: `${OFFLINE} On a computer without the runner, run npm run runner:install there once (C:\\CameywareCorpApps\\server); it then starts at each sign-in.`,
      envBusy: (e: Env) => `A ${env(e)} deploy is running: one at a time.`,
      checkBusy:
        "A check is running: one deploy or check at a time. Wait for it, or stop it on the Checks tab.",
      going: "Deploying: the progress is below, where you can stop it. One deploy at a time.",
      dockerOff: (machine: string) =>
        `Docker isn't running on the deploying computer (${machine}): open Docker Desktop there and wait for it to start, then deploy the preview. The preview's images are built on that computer; production isn't affected.`,
      none: "Tick at least one part to deploy.",
      same: (e: Env) =>
        e === "production"
          ? "Every production part matches what runs on preview; tick one to redeploy it."
          : "Every part matches what runs on preview; tick one to redeploy it.",
    },
    to: (e: Env, n?: number) => `Deploy to ${env(e)}${n ? ` (${count(n, "part")})` : ""}`,
    pushed: "Pushed",
    notPushed: "Not pushed",
    uncommitted: (n: number) => `${count(n, "file")} uncommitted, not deployed`,
    onlyChanged: (n: number) => `Only changed (${n})`,
    changed: "Changed",
    again: "Redeploy",
    same: "Unchanged",
    never: "never deployed",
    againSame: (v: string) => `${v} (redeploy, same version)`,
    parts: "Parts to deploy",
    partsLine: (e: Env) =>
      e === "production"
        ? "Left: what production runs now; right: what preview runs. Changed parts are ticked; ticking an unchanged one restarts it on the same image."
        : "Changed parts are ticked; ticking an unchanged one redeploys it (same version, sent and restarted again).",
    commitsLine: (e: Env) =>
      e === "production"
        ? "Production deploys only commits pushed to GitHub."
        : "Only committed work is deployed; uncommitted changes are left out.",
    ask: (e: Env) => `Deploy to ${env(e)}?`,
    askProduction: (machine: string, n: number) =>
      `The deploying computer ${machine} first backs up production's whole database, then moves these ${count(n, "part")} to the images preview ran (no rebuild). The rest keep what they run now.`,
    askParts: (machine: string, n: number) =>
      `The deploying computer ${machine} builds and deploys these ${count(n, "part")}. The rest keep what they run now.`,
    askAll: (machine: string) =>
      `The deploying computer ${machine} builds and deploys each repository's committed version.`,
    uncommittedAlert: "There are uncommitted changes: this deploy leaves them out.",
    typeLabel: "Type 正式站 (production) to confirm",
    start: "Start deploy",
    job: "Deploy from this page",
    only: (parts: string) => `only ${parts}`,
    allChanged: "all changed parts",
    machine: (m: string) => `deploying computer ${m}`,
    output: "Output",
    hideOutput: "Hide output",
    search: "Search people, computers, repositories or commits",
    noJobs: "No deploys from this page yet.",
    noMatch: "No deploys match.",
  },
  run: {
    of: (e: Env) => `${ENV[e]} deploy`,
    upload: "Upload progress",
    overall: "Overall",
    local: "Local",
    by: (by: string, machine: string) => `Deployed by ${by} from ${machine}`,
    steps: (n: number) => `Steps (${n})`,
    stepsButton: (n: number) => `Steps ${n}`,
    hideSteps: "Hide steps",
    stopped: "Stopped",
    noRecord: "no record yet",
    tookOfUsual: (took: string, usual: string) => `${took} / usually ${usual}`,
    ring: { waiting: "Waiting", done: "Done", failed: "Failed" },
    after: "Live after: ",
    search: "Search files, services, versions, computers or people",
    none: "No deploys yet.",
  },
  services: {
    none: "No services running here yet.",
    version: (v: string) => `version ${v}`,
    since: (ago: string) => `started ${ago}`,
    checked: "health-checked",
    unchecked: "running state only",
  },
  checks: {
    title: "Checks",
    noData: (m: string) => `Can't read the checks right now: ${m}`,
    why: {
      admin: "Only a superadmin can run checks from this page; site admins can view.",
      going: "A check is running: the progress is below, where you can stop it. One at a time.",
      offline: OFFLINE,
      asked: "A check was asked for; waiting for the deploying computer to take it.",
      deploying: BUSY,
      none: "Tick at least one area to check.",
      unreported: "The deploying computer hasn't reported the repositories' areas yet.",
    },
    areas: (n: number) => count(n, "area"),
    every: (n: number) => `All · ${count(n, "area")}`,
    ok: "Apply",
    last: (s: string) => `Last: ${s}`,
    neverRun: "Never run",
    testFiles: (n: number) => count(n, "test file"),
    steps: (n: number) => count(n, "step"),
    sizeUnknown: "size unknown",
    filesDone: (done: number, all: number) => `${done}/${all} files done`,
    failedAt: "failed at",
    progress: (done: number, all: number) => `${done}/${all} files and steps`,
    justDone: (file: string) => `Just done: ${file}`,
    estimated: " (est.)",
    by: (by: string, machine: string) => `Checked by ${by} on ${machine}`,
    lost: "The deploying computer went quiet too long, so this check was marked failed",
    job: "Check from this page",
    areasButton: (n: number) => `Areas ${n}`,
    run: (n: number) => `Run checks${n > 0 ? ` (${count(n, "area")})` : ""}`,
    pick: "① Pick repositories",
    pickLine: "Pick the repositories to check (or all), then press Apply to list their areas below.",
    tick: "② Tick the areas to check",
    tickLine:
      "Each area runs on its own, one after another; progress counts test files. Areas not ticked keep their last result. Click a repository to open or close it.",
    uncounted:
      "The runner hasn't reported each area's test files yet: only areas that have run are listed below.",
    wait: "Pick repositories and press Apply to list their areas here.",
    noAreas: "No areas to list yet.",
    commitsLine: "Checks use each repository's committed version; uncommitted changes are left out.",
    ask: "Run checks?",
    askLine: (machine: string, n: number) =>
      `The deploying computer ${machine} checks these ${count(n, "area")} one after another, at each repository's committed version. No deploys while it runs.`,
    uncommitted: "There are uncommitted changes: this check leaves them out.",
    start: "Start check",
    records: "Check history",
    search: "Search areas, repositories, files, failing tests, computers or people",
    none: "No checks yet.",
    noMatch: "No checks match.",
  },
  cms: {
    actions: {
      preview: "Push to preview",
      back: "Send back",
      production: "Push to production",
      rollback: "Roll production back",
      rebuild: "Rebuild preview",
      seed: "Seed content",
      release: "Make a release",
    },
    noData: (m: string) => `Can't read the CMS's deploys right now: ${m}`,
    unset: "This server's monitor has no CMS key yet; deploying preview sets it up.",
    none: "No CMS deploys yet.",
    noLog: "(no log)",
  },
  github: {
    noData: (m: string) => `Can't read GitHub's builds right now: ${m}`,
    tokenTitle: "A read-only GitHub token is needed",
    token:
      "On GitHub, create a fine-grained token (Settings → Developer settings → Fine-grained tokens) with read-only Actions access to the four repositories cameyware_api, suanming, Cameyware and NexusBuilder, then tell me and I'll put it in the monitor's config on the server.",
    unreadableTitle: "Some repositories can't be read",
    unreadable:
      "GitHub answers 404 for a private repository the token isn't given: edit the token (Settings → Developer settings → Fine-grained tokens) and add it under Repository access (Actions, read-only). The other repositories are shown as usual.",
    jobStep: (job: string, step: string) => `${job}: ${step}`,
    stepsDone: (done: number, all: number) => ` (${done}/${all} steps)`,
  },
};
