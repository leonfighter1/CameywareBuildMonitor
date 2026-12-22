/**
 * The page's words in 简体中文 (a tool for the company's own staff; the owner, 2026-12-05: 「给部署监控的网站增加英文
 * 内容。这样可以做lang toggle.」): every word the page says, and the words built from values (spans, counts, times).
 * en.ts has the same keys (its type is this one's: words.test.ts fails on a missing key). Data from the server (commit
 * subjects, log lines, a local step's name) is shown as it comes.
 */
import type { Env, Machine } from "../types";

/** A span of time: 45 秒, 3 分 12 秒, 2 小时 5 分. */
function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} 分${s % 60 ? ` ${s % 60} 秒` : ""}`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} 小时${m % 60 ? ` ${m % 60} 分` : ""}`;
  return `${Math.floor(h / 24)} 天`;
}

const ENV: Record<Env, string> = { preview: "预览站", production: "正式站" };

const OFFLINE = "部署电脑不在线：按「唤醒部署电脑」，它会重新启动 runner（那台电脑要开着）。";
const RUNNER_OLD =
  "部署电脑上的 runner 还是旧版，请运行 npm run runner:install（在部署电脑的 C:\\CameywareCorpApps\\server 里），装好以后才能从页面运行检查。";
const PRODUCTION_OFF = "正式站从页面部署还没有打开（部署监控的 OPS_PRODUCTION_DEPLOYS）";
const BUSY = "部署正在进行：部署和检查一次只能一个。";

export const zh = {
  /** <html lang>, and the toggle's name for this language. */
  htmlLang: "zh-CN",
  name: "中文",
  title: "部署监控",
  toggle: "界面语言",

  span,
  /** How long ago [iso] was, from [now]. */
  ago: (iso: string, now = Date.now()) => `${span(now - Date.parse(iso))}前`,
  /** A time where the reader is: 11月26日 17:05:02. */
  when: (iso: string) =>
    new Date(iso).toLocaleString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }),
  list: (xs: readonly string[]) => xs.join("、"),
  clauses: (xs: readonly string[]) => xs.join("；"),
  elapsed: (s: string) => `已用时 ${s}`,
  total: (s: string) => `总时长 ${s}`,
  took: (s: string) => `用时 ${s}`,
  about: (s: string) => `约 ${s}`,
  usual: (s: string) => `通常 ${s}`,
  started: (t: string) => `${t} 开始`,
  askedBy: (by: string, t: string) => `${by} 在 ${t} 发起`,
  reported: (machine: string, ago: string) => `${machine} · ${ago}上报`,
  committed: (ago: string) => `${ago}提交`,
  perSecond: (b: string) => `${b}/秒`,
  files: (n: number) => `${n} 个文件`,
  /** The deploying computer as it describes itself (S80): its name, system, processor and memory. */
  machineLine: (m: Machine) => `${m.name} · ${m.os} · ${m.cpu}（${m.cores} 核）· 内存 ${m.memory_gb} GB`,

  env: ENV,
  projects: {
    lumingmijie: "禄命秘解",
    auth: "账号服务",
    website: "公司官网",
    cms: "网站内容管理",
    nexusbuild: "NEXUS BUILD",
    leeyonge: "LeeYonge Atelier",
    tunnel: "Cloudflare 隧道",
    other: "其他",
  },
  groups: {
    "lumingmijie-app-preview": "禄命秘解 App 组",
    "lumingmijie-app-production": "禄命秘解 App 组",
    "cameyware-web-preview": "官网组",
    "nexusbuild-app-preview": "NEXUS BUILD 组",
    "nexusbuild-app-production": "NEXUS BUILD 组",
    "leeyonge-app-preview": "LeeYonge Atelier 组",
    "leeyonge-app-production": "LeeYonge Atelier 组",
  },
  /** A service by what it is: its group's kind (app or web) tells 网页版 from 官网. */
  webServices: { web: "官网网页", api: "官网后端", cms: "CMS 编辑器", cmsapi: "CMS 后端", tunnel: "隧道" },
  appServices: {
    app: "禄命秘解接口",
    web: "网页版和管理后台",
    auth: "账号服务",
    database: "数据库",
    tunnel: "隧道",
    "nexusbuild-api": "NEXUS BUILD 接口",
    "nexusbuild-worker": "NEXUS BUILD 定时任务",
    "nexusbuild-web": "NEXUS BUILD 网页",
    "nexusbuild-db": "NEXUS BUILD 数据库",
    "leeyonge-api": "LeeYonge 接口",
    "leeyonge-web": "LeeYonge 网站",
    "leeyonge-db": "LeeYonge 数据库",
  },
  /** The preview's parts (S84: CameywareServer scripts/parts.ts), in PART_KEYS' order. */
  parts: {
    app: "禄命秘解（接口、网页版和管理后台）",
    auth: "账号服务",
    website: "官网后端",
    cmsapi: "CMS 后端",
    cms: "CMS 编辑器",
    site: "官网网页",
    monitor: "部署监控后端",
    page: "部署监控网页",
    agent: "服务器上的监听程序",
    nexusbuild: "NEXUS BUILD（接口和网页）",
    leeyonge: "LeeYonge Atelier（接口和网站）",
  },
  /** 关闭服务 (CameywareServer S2): a service deployed but not open. */
  switches: {
    button: "关闭 / 开放服务…",
    title: (env: Env) => `${ENV[env]}：关闭或开放服务`,
    intro:
      "关闭后，服务照常运行、照常部署，只是不对外开放：接口返回「当前服务已关闭」，网页显示「该服务暂时关闭」；健康检查和支付、邮件回调不受影响。开放后立即恢复，不用重新部署。",
    names: {
      lumingmijie: "禄命秘解",
      nexusbuild: "NEXUS BUILD",
      leeyonge: "LeeYonge Atelier",
      auth: "账号服务",
      website: "官网后端",
    },
    open: "开放中",
    closed: "已关闭",
    close: "关闭",
    reopen: "开放",
    what: (closed: boolean | undefined, name: string) => `${closed ? "关闭" : "开放"} ${name}`,
    confirm: (closed: boolean, name: string, env: Env) =>
      `确定要在${ENV[env]}${closed ? "关闭" : "开放"} ${name} 吗？`,
    critical: (name: string) =>
      `${name} 是所有应用共用的服务：关闭后，所有登录（或官网的表单）都会停止，直到重新开放。`,
    sure: "我知道会影响所有应用，确定关闭",
    go: "确定",
    runnerOld: "部署电脑上的程序还不能切换服务：在部署电脑上运行 npm run runner:install。",
    closedNow: (names: string) => `已关闭：${names}`,
  },
  /** The parts' kinds on the deploy card (lib/plan.ts PART_KINDS, 2026-12-07): each one's name and what it holds. */
  kinds: {
    app: { name: "App", line: "应用：接口、网页版和管理后台" },
    web: { name: "官网 Web", line: "公司官网、它的后端和 CMS" },
    webapp: { name: "Web App", line: "独立的网页应用" },
    api: { name: "公共服务", line: "各个应用共用的服务" },
    ops: { name: "运维", line: "部署监控和服务器上的监听程序" },
  },
  /** A deploy's categories that aren't a part's (S86), and the app's short name. */
  categories: {
    health: "健康检查",
    prep: "准备",
    app: "禄命秘解",
    nexusbuild: "NEXUS BUILD",
    leeyonge: "LeeYonge Atelier",
  },
  health: {
    online: "在线",
    starting: "启动中",
    unhealthy: "不健康",
    restarting: "重启中",
    stopped: "已停止",
  },
  state: { running: "进行中", done: "已完成", failed: "失败" },
  /** A deploy asked for from the page (S83). */
  job: { queued: "等部署电脑接手", running: "进行中", done: "已完成", failed: "失败", cancelled: "已停止" },
  /** An area in a check (S93), and the check itself (its states are an area's too). */
  area: {
    waiting: "等待",
    running: "进行中",
    passed: "通过",
    failed: "失败",
    stopped: "已停止",
    not_run: "未运行",
  },
  /** What a deploy's step does, in a few words. */
  step: {
    upload: (file: string) => `上传 ${file}`,
    load: (file: string) => `载入镜像 ${file}`,
    start: (group: string) => `启动${group}`,
    restart: (service: string) => `重启 ${service}`,
    run: (script: string) => `运行 ${script}`,
    container: (service: string) => `${service}：等健康检查通过`,
    /** A step on the deploying computer: its words as the deploy said them, in this language. */
    local: (s: { name?: string; name_en?: string }): string => s.name ?? "",
    scripts: { "rebuild-sites": "重建官网和 CMS 预览", "take-site": "接收官网的代码" },
  },

  common: {
    running: "运行中",
    stopping: "正在停止",
    hide: "收起",
    cancel: "取消",
    online: "部署电脑在线",
    offline: "部署电脑不在线",
    commits: "各仓库的提交",
    noOutput: "还没有输出。",
    elapsed: "已用时",
    total: "总时长",
    left: "预计还要",
    now: "正在",
  },
  signIn: {
    intro: "用官网的账号登录：网站管理员和超级管理员可以查看。",
    login: "用户名或邮箱",
    password: "密码",
    button: "登录",
    captcha: "这个账号需要人机验证：请先在官网登录一次，再回来登录。",
    wrong: "账号或密码不对。",
    reloading: "连不上服务器，正在刷新页面……",
    unreachable: "连不上服务器：Cloudflare 的访问凭证可能过期了，请按 Ctrl+F5 刷新页面再登录。",
    later: "现在登录不了，请稍后再试。",
  },
  header: {
    intro:
      "服务器上正在做什么：上传、载入镜像、启动、健康检查、官网重建，各仓库的检查，以及 CMS 和 GitHub 的构建。",
    fresh: (ago: string) => `服务器数据 ${ago}`,
    silent: (ago?: string) => `服务器的监听程序没有上报${ago ? `（${ago}）` : ""}`,
    signOut: "退出",
    stale: "部署监控的网页已经更新，这个页面还是旧版本。刷新后再部署。",
    reload: "刷新",
    forbidden: "这个账号不是网站管理员或超级管理员，不能查看部署监控。",
    noData: (m: string) => `现在读不到监控的数据：${m}`,
    authAway: "账号服务正在重启（部署中），稍后自动重试，不需要重新登录。",
  },
  tabs: { checks: "检查", cms: "CMS 部署", github: "GitHub 构建" },
  envTab: { services: "服务", records: "记录", runs: "部署记录", jobs: "从页面发起的部署" },
  going: {
    label: "正在进行的工作",
    none: "现在没有正在进行的工作",
    count: (n: number) => `正在进行 · ${n}`,
    deploy: (env: Env) => `${ENV[env]}的部署`,
    check: "检查",
    switch: (env: Env) => `${ENV[env]}的服务开关`,
  },
  records: {
    search: "搜索",
    all: "全部",
    perPageLabel: "每页条数",
    perPage: (n: number) => `每页 ${n} 条`,
  },
  /** 全选 with how many are ticked of all. */
  selectAll: (n: number, of: number) => `全选（已选 ${n}/${of}）`,
  stop: {
    button: "停止",
    asked: "正在停止…",
    deploy: {
      title: "停止这次部署？",
      body: "部署电脑会马上结束这次部署的构建和上传。已经在服务器上开始的那一步（比如启动一组服务）可能会做完；这次部署记为已停止，之后可以重新部署。",
      keep: "继续部署",
      stop: "停止部署",
    },
    check: {
      title: "停止这次检查？",
      body: "部署电脑会马上结束这次检查的进程（测试和它们启动的程序）。正在运行的区记为已停止，还没开始的区记为未运行，之后可以重新运行。",
      keep: "继续检查",
      stop: "停止检查",
    },
  },
  /** A refused ask, in words (stop.tsx's problem). */
  problem: {
    unreachable: "现在连不上部署监控，请稍后再试。",
    forbidden: "只有超级管理员可以从页面部署或运行检查。",
    busy: "已经有一个部署或检查在进行：一次只能一个。",
    runnerOld: RUNNER_OLD,
    areas: "勾选的区不对：请刷新页面后重新勾选。",
    offline: "部署电脑不在线，这次没有发起。",
    productionOff: `${PRODUCTION_OFF}。`,
    confirm: "请输入「正式站」确认。",
    notStoppable: "已经结束，或者部署电脑上没有可以停止的进程。",
    runnerOnline: "部署电脑已经在线，不用唤醒。",
    dockerOff: "部署电脑的 Docker 没有运行：请先打开 Docker Desktop，再部署预览站。",
  },
  /** 唤醒部署电脑 (WP92.8, WP92.10): what the 部署 card says of the last wake. */
  wake: {
    button: "唤醒部署电脑",
    approved: (until: string) => `已批准部署电脑重新登录（${until} 前有效），它一分钟内会来取，然后上线。`,
    relogin: (at: string) => `部署电脑的部署登录失效了（${at} 来申请过）：按「唤醒部署电脑」批准它重新登录。`,
    restarted: (at: string) => `部署电脑已重启 runner（${at}），稍等它上线。`,
    failed: (at: string, why?: string) => `部署电脑没能重启 runner（${at}）：${why ?? "没有说原因"}`,
    silent:
      "部署电脑没有消息：可能关机、睡眠或断网；如果它的部署登录失效、又没有设备钥匙，要在那台电脑的 CameywareServer 里运行 npm run deploy:login。",
    asked: (at: string) => `已请求唤醒（${at}），等部署电脑响应…`,
  },
  deploy: {
    title: "部署",
    why: {
      admin: "只有超级管理员可以从页面部署；网站管理员可以查看。",
      productionOff: `${PRODUCTION_OFF}；现在只能部署预览站。`,
      offline: `${OFFLINE}还没装过 runner 的电脑，在上面运行一次 npm run runner:install（C:\\CameywareCorpApps\\server），以后每次登录它会自己启动。`,
      envBusy: (env: Env) => `${ENV[env]}的部署正在进行：一次只能一个。`,
      checkBusy: "检查正在进行：部署和检查一次只能一个，等它结束或在「检查」页签停止它。",
      going: "正在部署：进度在下面，可以在那里停止。一次只能一个部署。",
      dockerOff: (machine: string) =>
        `部署电脑（${machine}）的 Docker 没有运行：请先在那台电脑上打开 Docker Desktop，等它启动好再部署预览站。预览站的镜像在部署电脑上构建；正式站不受影响。`,
      none: "至少勾选一项要部署的部分。",
      same: (env: Env): string =>
        env === "production"
          ? "正式站的每个部分都和预览站上运行的一样；要重新部署哪个，就勾上它。"
          : "每个部分都和预览站上运行的一样；要重新部署哪个，就勾上它。",
    },
    to: (env: Env, n?: number) => `部署到${ENV[env]}${n ? `（${n} 项）` : ""}`,
    pushed: "已推送",
    notPushed: "还没推送",
    uncommitted: (n: number) => `${n} 个文件未提交，不会部署`,
    onlyChanged: (n: number) => `只选有更新的（${n}）`,
    changed: "有更新",
    again: "重新部署",
    same: "不变",
    never: "还没部署过",
    againSame: (v: string) => `${v}（重新部署，版本不变）`,
    parts: "要部署的部分",
    partsLine: (env: Env): string =>
      env === "production"
        ? "左边是正式站现在运行的版本，右边是预览站上的版本。有更新的默认勾上；不变的勾上会用同一个镜像重新启动。"
        : "有更新的默认勾上；不变的勾上会重新部署（版本不变，重新发送并重启）。",
    commitsLine: (env: Env): string =>
      env === "production"
        ? "正式站只部署已经推送到 GitHub 的提交。"
        : "只部署已经提交的版本，没提交的改动不会带上。",
    ask: (env: Env) => `部署到${ENV[env]}？`,
    askProduction: (machine: string, n: number) =>
      `部署电脑 ${machine} 会先备份正式站的整个数据库，再让下面这 ${n} 项换上预览站跑过的镜像（不重新构建），其余的保持现在运行的版本。`,
    askParts: (machine: string, n: number) =>
      `部署电脑 ${machine} 会构建并部署下面这 ${n} 项，其余的保持现在运行的版本。`,
    askAll: (machine: string) => `部署电脑 ${machine} 会构建并部署各仓库已经提交的版本。`,
    uncommittedAlert: "有还没提交的改动：这次不会部署它们。",
    /** What a production deploy is confirmed with: the backend's word, typed as it is (services/build-monitor). */
    typeLabel: "输入「正式站」确认",
    start: "开始部署",
    job: "从页面发起的部署",
    only: (parts: string) => `只部署 ${parts}`,
    allChanged: "有更新的都部署",
    machine: (m: string) => `部署电脑 ${m}`,
    output: "输出",
    hideOutput: "收起输出",
    search: "搜索部署人、电脑、仓库或提交",
    noJobs: "还没有从页面发起的部署。",
    noMatch: "没有符合条件的部署。",
  },
  run: {
    of: (env: Env) => `${ENV[env]}的部署`,
    upload: "上传进度",
    overall: "整体进度",
    local: "本机",
    by: (by: string, machine: string) => `${by} 在本机部署：${machine}`,
    steps: (n: number) => `步骤（${n}）`,
    stepsButton: (n: number) => `步骤 ${n}`,
    hideSteps: "收起步骤",
    stopped: "已停止",
    noRecord: "还没有记录",
    tookOfUsual: (took: string, usual: string) => `${took} / 通常 ${usual}`,
    ring: { waiting: "等待", done: "完成", failed: "失败" },
    after: "上线后：",
    search: "搜索文件、服务、版本、电脑或部署人",
    none: "还没有部署记录。",
  },
  services: {
    none: "这里还没有服务在运行。",
    version: (v: string) => `版本 ${v}`,
    since: (ago: string) => `${ago}启动`,
    checked: "有健康检查",
    unchecked: "只看是否在运行",
  },
  checks: {
    title: "检查",
    noData: (m: string) => `现在读不到检查的数据：${m}`,
    why: {
      admin: "只有超级管理员可以从页面运行检查；网站管理员可以查看。",
      going: "检查正在进行：进度在下面，可以在那里停止。一次只能一个。",
      offline: OFFLINE,
      asked: "检查已经发起，等部署电脑接手。",
      deploying: BUSY,
      none: "至少勾选一个要检查的区。",
      unreported: "部署电脑还没有报告各仓库的区。",
    },
    areas: (n: number) => `${n} 个区`,
    every: (n: number) => `全部 · ${n} 个区`,
    ok: "确定",
    last: (s: string) => `上次：${s}`,
    neverRun: "还没运行过",
    testFiles: (n: number) => `${n} 个测试文件`,
    steps: (n: number) => `${n} 步`,
    sizeUnknown: "数量还不知道",
    filesDone: (done: number, all: number) => `做完 ${done}/${all} 个文件`,
    failedAt: "失败在",
    progress: (done: number, all: number) => `${done}/${all} 个文件和步骤`,
    justDone: (file: string) => `刚做完 ${file}`,
    estimated: "（估计）",
    by: (by: string, machine: string) => `${by} 在 ${machine} 上检查`,
    lost: "部署电脑太久没有消息，这次检查记为失败",
    job: "从页面发起的检查",
    areasButton: (n: number) => `区 ${n}`,
    run: (n: number) => `运行检查${n > 0 ? `（${n} 个区）` : ""}`,
    pick: "① 选择仓库",
    pickLine: "先选要检查的仓库（可以选全部），按「确定」后在下面列出它们的区。",
    tick: "② 勾选要检查的区",
    tickLine: "每个区单独运行，一个接一个；进度按测试文件数算。没勾的区保留上次的结果。点仓库展开或收起。",
    uncounted: "部署电脑的 runner 还没有报告各区的测试文件数：下面只列出运行过的区。",
    wait: "选好仓库、按「确定」后，这里列出它们的区。",
    noAreas: "还没有可以列出的区。",
    commitsLine: "检查用各仓库已经提交的版本，没提交的改动不会带上。",
    ask: "运行检查？",
    askLine: (machine: string, n: number) =>
      `部署电脑 ${machine} 会用各仓库已经提交的版本，一个接一个运行下面这 ${n} 个区的检查。检查进行时不能部署。`,
    uncommitted: "有还没提交的改动：这次检查不会带上它们。",
    start: "开始检查",
    records: "检查记录",
    search: "搜索区、仓库、文件、失败的测试、电脑或发起人",
    none: "还没有检查记录。",
    noMatch: "没有符合条件的检查。",
  },
  cms: {
    actions: {
      preview: "推到预览站",
      back: "退回",
      production: "推到正式站",
      rollback: "正式站回到旧版本",
      rebuild: "重建预览站",
      seed: "初始内容",
      release: "建版本",
    },
    noData: (m: string) => `现在读不到 CMS 的部署记录：${m}`,
    unset: "这台服务器的监控还没有 CMS 的密钥，部署预览站时会自动配好。",
    none: "CMS 还没有部署记录。",
    noLog: "（没有日志）",
  },
  github: {
    noData: (m: string) => `现在读不到 GitHub 的构建记录：${m}`,
    tokenTitle: "还需要一个 GitHub 只读令牌",
    token:
      "在 GitHub 的 Settings → Developer settings → Fine-grained tokens 新建一个令牌，只给 cameyware_api、suanming、Cameyware 和 NexusBuilder 四个仓库的 Actions 读取权限（Read-only），然后告诉我，我把它放进服务器上监控的配置里。",
    unreadableTitle: "有的仓库读不到",
    unreadable:
      "GitHub 对私有仓库回答 404，通常是令牌没有这个仓库的权限：在 GitHub 的 Settings → Developer settings → Fine-grained tokens 里编辑这个令牌，在 Repository access 里加上它（Actions 只读）。其他仓库照常显示。",
    jobStep: (job: string, step: string) => `${job}：${step}`,
    stepsDone: (done: number, all: number) => `（${done}/${all} 步）`,
  },
};

/** The dictionary's shape: every language's (en.ts is one). */
export type Dict = typeof zh;
