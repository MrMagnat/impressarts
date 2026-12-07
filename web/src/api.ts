// Typed API client

async function req<T>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
    ...opts,
  });
  if (res.status === 401) {
    throw new ApiError("unauthorized", 401);
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error ?? msg;
    } catch {}
    throw new ApiError(msg, res.status);
  }
  return res.json() as Promise<T>;
}

export class ApiError extends Error {
  constructor(msg: string, public status: number) {
    super(msg);
  }
}

// ---- types ----
export interface Meta {
  currentDate: string;
  currency: string;
  expiryWarnDays: number;
  snapshots: number;
  firstDate: string | null;
  lastDate: string | null;
  realDates: string[];
  /** Откуда пришёл текущий снимок: '1c' | 'excel' | 'model'. */
  currentSource?: string | null;
  detailFrom?: string | null;
}

export interface TreeNode {
  level: "tip" | "vid" | "grp" | "position";
  key: string;
  label: string;
  tip: string;
  vid?: string;
  grp?: string;
  kg: number;
  money: number;
  positions: number;
  batches?: number;
  sharePct: number;
  hasChildren: boolean;
}
export interface TreeResp {
  parent: { level: string; label: string; kg: number; money: number };
  children: TreeNode[];
  path?: { tip?: string; vid?: string; grp?: string };
}

export interface Batch {
  series: string;
  kg: number;
  best_before: string | null;
  manufactured: string | null;
  manager: string | null;
  counterparty: string | null;
  money: number;
  days_left: number | null;
}
export interface DimAgg {
  value: string;
  kg: number;
  money: number;
  batches: number;
}
export interface ExpiryBucket {
  bucket: string;
  label: string;
  kg: number;
  money: number;
  batches: number;
}
export interface PositionCard {
  id: string;
  tip: string;
  vid: string;
  grp: string;
  name: string;
  /** ₽/кг обратным счётом: заморожено / остаток. */
  price: number;
  /** Модельная цена ₽/кг по виду из Настроек — для сверки. */
  listPrice: number;
  kg: number;
  money: number;
  batchCount: number;
  batches: Batch[];
  managers: DimAgg[];
  counterparties: DimAgg[];
  history: { date: string; kg: number; money: number }[];
  expiry: ExpiryBucket[];
}

export interface Dashboard {
  currentDate: string;
  prevDate: string | null;
  totals: { kg: number; money: number; positions: number; batches: number };
  wow: { kgPct: number; moneyPct: number; kgAbs: number; moneyAbs: number };
  vsAvg: { kgPct: number; moneyPct: number };
  byTip: { tip: string; kg: number; money: number; positions: number }[];
  topVids: { tip: string; vid: string; kg: number; money: number }[];
  trend: { date: string; kg: number; money: number }[];
  /** Тот же тренд в разрезе типов — для графика с накоплением. */
  trendByTip: { date: string; tip: string; kg: number; money: number }[];
  tips: string[];
  expiry: ExpiryBucket[];
  topManagers: DimAgg[];
  topCounterparties: DimAgg[];
}

export interface Delta {
  abs: number;
  pct: number;
}
export interface ReportNode {
  key: string;
  label: string;
  kg: number;
  money: number;
  prevKg: number;
  prevMoney: number;
  avgMoney: number;
  vsPrev: { kg: Delta; money: Delta };
  vsAvg: { kg: Delta; money: Delta };
  vids?: ReportNode[];
}
export interface Mover {
  name: string;
  tip: string;
  vid: string;
  curMoney: number;
  prevMoney: number;
  curKg: number;
  prevKg: number;
  diff: number;
  diffPct: number;
}
export interface Report {
  kind: "weekly" | "monthly";
  date: string;
  month?: string;
  prevDate: string | null;
  prevMonth?: string | null;
  avgWeeks?: number;
  avgMonths?: number;
  totals: {
    kg: number;
    money: number;
    prevKg: number;
    prevMoney: number;
    avgKg: number;
    avgMoney: number;
    vsPrev: { kg: Delta; money: Delta };
    vsAvg: { kg: Delta; money: Delta };
  };
  tips: ReportNode[];
  movers: { grew: Mover[]; fell: Mover[] };
}

export interface Break {
  value: string;
  money: number;
  kg: number;
  sharePct: number;
}
export interface ScopeChild {
  key: string;
  label: string;
  level: string;
  money: number;
  kg: number;
  prevMoney: number;
  avgMoney: number;
  vsPrev: { money: Delta; kg: Delta };
  vsAvg: { money: Delta; kg: Delta };
  sharePct: number;
  hasChildren: boolean;
}
export interface ScopeReport {
  kind: "weekly" | "monthly";
  scope: { tip?: string; vid?: string; grp?: string };
  label: string;
  childLabel: string | null;
  target: string;
  targetMonth?: string;
  prevDate: string | null;
  avgCount: number;
  totals: {
    money: number;
    kg: number;
    prevMoney: number;
    avgMoney: number;
    vsPrev: { money: Delta; kg: Delta };
    vsAvg: { money: Delta; kg: Delta };
  };
  children: ScopeChild[];
  history: { date: string; month?: string; money: number; kg: number }[];
  movers: { grew: Mover[]; fell: Mover[] };
}

export interface Competitive {
  dim: "manager" | "counterparty" | "subcategory";
  scope: any;
  childLabel: string | null;
  cur: string;
  prevDate: string | null;
  avgCount: number;
  now: Break[];
  prev: Break[];
  avg: Break[];
  seriesValues: string[];
  series: Record<string, { date: string; money: number; kg: number }[]>;
  scopeHistory: { date: string; money: number; kg: number }[];
}

export interface PriceRow {
  vid: string;
  price: number;
  kg: number;
  money: number;
  tip: string;
}
export interface GeneralSettings {
  currency: string;
  expiryWarnDays: number;
  /** Шаг сравнения «прошлый период», дней. */
  compareOffsetDays: number;
  currentDate: string;
  passwordSet: boolean;
  uploads: string[];
}

// ---- endpoints ----

// ---- разрезы и сроки годности ----
export interface TipPoint {
  date: string;
  tip: string;
  kg: number;
  money: number;
}
export interface Breakdown {
  tip: string | null;
  expiry: ExpiryBucket[];
  topManagers: DimAgg[];
  topCounterparties: DimAgg[];
}
export interface ExpiryBatch {
  series: string | null;
  kg: number;
  money: number;
  bestBefore: string | null;
  manufactured: string | null;
  manager: string | null;
  counterparty: string | null;
  daysLeft: number | null;
  bucket: string;
}
export interface ExpiryRow {
  id: string;
  name: string;
  tip: string;
  vid: string;
  grp: string;
  kg: number;
  money: number;
  batches: number;
  nearest: string | null;
  daysLeft: number | null;
  bucket: string;
  overdueKg: number;
  noDateKg: number;
  items: ExpiryBatch[];
}
export type ExpirySort = "nearest" | "kg" | "money" | "batches" | "name";

export interface ExpiryReport {
  date: string;
  filter: {
    tip: string | null;
    bucket: string | null;
    withinDays: number | null;
    sort: ExpirySort;
    dir: "asc" | "desc";
  };
  /** Сколько позиций убрано из отчёта в Настройках → Исключения. */
  excluded: number;
  buckets: ExpiryBucket[];
  tips: string[];
  totals: { positions: number; kg: number; money: number; batches: number; overdueKg: number };
  truncated: boolean;
  rows: ExpiryRow[];
}

// ---- «Годен до»: плоский список партий ----
/** По какой дате смотрим партию: срок годности или дата изготовления. */
export type ShelfBasis = "best_before" | "manufactured";
export type ShelfSort = "date" | "name" | "left" | "kg" | "money" | "series";

export interface ShelfRow {
  positionId: string;
  name: string;
  tip: string;
  vid: string;
  series: string | null;
  kg: number;
  money: number;
  manager: string | null;
  counterparty: string | null;
  bestBefore: string | null;
  manufactured: string | null;
  daysLeft: number | null;
  ageDays: number | null;
  bucket: string;
}

export interface ShelfReport {
  date: string;
  basis: ShelfBasis;
  filter: {
    tip: string | null;
    vid: string | null;
    grp: string | null;
    bucket: string | null;
    q: string | null;
    sort: ShelfSort;
    dir: "asc" | "desc";
  };
  excluded: number;
  /** Уровни дерева как в каталоге: категория -> группа -> вид. */
  tips: string[];
  vids: string[];
  grps: string[];
  buckets: ExpiryBucket[];
  totals: { batches: number; positions: number; kg: number; money: number; noDateKg: number };
  truncated: boolean;
  rows: ShelfRow[];
}

// ---- исключения из отчётов по срокам ----
export interface ExcludedPosition {
  id: string;
  name: string;
  tip: string;
  vid: string;
  at: string;
}
export interface Exclusions {
  total: number;
  ids: string[];
  items: ExcludedPosition[];
}

// ---- источник 1С ----
export interface ScheduleState {
  enabled: boolean;
  hour: number;
  mode: "compare" | "import";
  lastRunDate: string | null;
  lastRunAt: string | null;
  lastStatus: string | null;
  nextRunAt: string | null;
  running: boolean;
}
export interface SourceConfig {
  url: string;
  login: string;
  passwordSet: boolean;
  enabled: boolean;
  mode: "compare" | "import";
  hour: number;
  timeoutSec: number;
  retentionDays: number;
  schedule: ScheduleState;
  exampleUrl: string;
}
export interface SyncLogRow {
  id: number;
  started_at: string;
  finished_at: string | null;
  trigger: string;
  mode: string;
  ask_date: string | null;
  url: string | null;
  http_status: number | null;
  duration_ms: number | null;
  status: "ok" | "diff" | "imported" | "error";
  rows: number | null;
  positions: number | null;
  new_positions: number | null;
  gone_positions: number | null;
  changed_positions: number | null;
  src_kg: number | null;
  src_money: number | null;
  db_kg: number | null;
  db_money: number | null;
  message: string | null;
  sample: string | null;
}
export interface SyncResult {
  id: number;
  status: "ok" | "diff" | "imported" | "error";
  askDate: string;
  snapshotDate: string | null;
  url: string;
  httpStatus: number;
  durationMs: number;
  rows: number;
  positions: number;
  newPositions: string[];
  gonePositions: string[];
  changedPositions: number;
  src: { kg: number; money: number };
  dbBefore: { kg: number; money: number };
  message: string;
  sample: string;
  diag?: {
    format: string;
    mappedColumns: Record<string, string>;
    unmapped: string[];
    skipped: number;
  };
}
export interface SourceProbe {
  url: string;
  ok: boolean;
  httpStatus: number;
  contentType: string;
  bytes: number;
  durationMs: number;
  error: string | null;
  bodyHead: string;
  parsed: { snapshotDate: string; rows: number; diag: any; firstRows: any[] } | null;
  parseError: string | null;
}
export interface StorageStats {
  factRows: number;
  aggRows: number;
  batchRows: number;
  positions: number;
  detailDates: number;
  aggDates: number;
  currentDate: string;
  firstDate: string | null;
  lastDate: string | null;
  months: number;
  dbBytes: number;
  retentionDays: number;
  /** Смоделированные (не реальные) точки истории. */
  modeledDates: number;
  modeledFrom: string | null;
  modeledTo: string | null;
}

export interface PurgeResult {
  dates: string[];
  from: string | null;
  to: string | null;
  factRowsDeleted: number;
  aggRowsDeleted: number;
  stats: StorageStats;
}

export interface AppLogRow {
  id: number;
  at: string;
  level: "error" | "warn" | "info";
  source: string;
  message: string;
  detail: string | null;
}
export interface BackfillResult {
  requested: string[];
  loaded: string[];
  failed: { date: string; error: string }[];
  skipped: string[];
}

export const api = {
  login: (password: string) =>
    req<{ ok: boolean }>("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) }),
  logout: () => req<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  me: () => req<{ authenticated: boolean }>("/api/auth/me"),

  meta: () => req<Meta>("/api/meta"),
  tree: (p: { tip?: string; vid?: string; grp?: string }) => {
    const q = new URLSearchParams();
    if (p.tip) q.set("tip", p.tip);
    if (p.vid) q.set("vid", p.vid);
    if (p.grp !== undefined) q.set("grp", p.grp);
    return req<TreeResp>("/api/catalog/tree?" + q.toString());
  },
  position: (id: string) => req<PositionCard>("/api/catalog/position/" + encodeURIComponent(id)),
  search: (q: string) => req<any[]>("/api/catalog/search?q=" + encodeURIComponent(q)),

  dashboard: () => req<Dashboard>("/api/dashboard"),
  breakdown: (tip?: string) =>
    req<Breakdown>("/api/dashboard/breakdown" + (tip ? "?tip=" + encodeURIComponent(tip) : "")),

  weeks: () => req<string[]>("/api/reports/weeks"),
  months: () => req<{ month: string; date: string }[]>("/api/reports/months"),
  weekly: (date?: string) => req<Report>("/api/reports/weekly" + (date ? "?date=" + date : "")),
  monthly: (month?: string) =>
    req<Report>("/api/reports/monthly" + (month ? "?month=" + month : "")),
  scopeReport: (p: {
    tip?: string;
    vid?: string;
    grp?: string;
    kind: "weekly" | "monthly";
    period?: string;
  }) => {
    const q = new URLSearchParams();
    q.set("kind", p.kind);
    if (p.tip) q.set("tip", p.tip);
    if (p.vid) q.set("vid", p.vid);
    if (p.grp) q.set("grp", p.grp);
    if (p.period) q.set("period", p.period);
    return req<ScopeReport>("/api/reports/scope?" + q.toString());
  },
  competitive: (p: {
    type: "position" | "category";
    id?: string;
    tip?: string;
    vid?: string;
    grp?: string;
    dim: "manager" | "counterparty" | "subcategory";
  }) => {
    const q = new URLSearchParams();
    q.set("type", p.type);
    q.set("dim", p.dim);
    if (p.id) q.set("id", p.id);
    if (p.tip) q.set("tip", p.tip);
    if (p.vid) q.set("vid", p.vid);
    if (p.grp) q.set("grp", p.grp);
    return req<Competitive>("/api/reports/competitive?" + q.toString());
  },
  expiryReport: (
    p: {
      tip?: string;
      bucket?: string;
      withinDays?: number;
      limit?: number;
      sort?: ExpirySort;
      dir?: "asc" | "desc";
    } = {},
  ) => {
    const q = new URLSearchParams();
    if (p.tip) q.set("tip", p.tip);
    if (p.bucket) q.set("bucket", p.bucket);
    if (p.withinDays != null) q.set("withinDays", String(p.withinDays));
    if (p.limit != null) q.set("limit", String(p.limit));
    if (p.sort) q.set("sort", p.sort);
    if (p.dir) q.set("dir", p.dir);
    return req<ExpiryReport>("/api/reports/expiry?" + q.toString());
  },
  shelfReport: (
    p: {
      basis?: ShelfBasis;
      tip?: string;
      vid?: string;
      grp?: string;
      bucket?: string;
      q?: string;
      sort?: ShelfSort;
      dir?: "asc" | "desc";
      limit?: number;
    } = {},
  ) => {
    const q = new URLSearchParams();
    if (p.basis) q.set("basis", p.basis);
    if (p.tip) q.set("tip", p.tip);
    if (p.vid) q.set("vid", p.vid);
    if (p.grp) q.set("grp", p.grp);
    if (p.bucket) q.set("bucket", p.bucket);
    if (p.q) q.set("q", p.q);
    if (p.sort) q.set("sort", p.sort);
    if (p.dir) q.set("dir", p.dir);
    if (p.limit != null) q.set("limit", String(p.limit));
    return req<ShelfReport>("/api/reports/shelf?" + q.toString());
  },

  exclusions: () => req<Exclusions>("/api/settings/exclusions"),
  setExclusions: (p: { add?: string[]; remove?: string[] }) =>
    req<{ ok: boolean; added: number; removed: number; total: number }>(
      "/api/settings/exclusions",
      { method: "POST", body: JSON.stringify(p) },
    ),
  setExclusionScope: (p: { tip: string; vid?: string; grp?: string; excluded: boolean }) =>
    req<{ ok: boolean; added?: number; removed?: number; total: number }>(
      "/api/settings/exclusions/scope",
      { method: "POST", body: JSON.stringify(p) },
    ),

  expiryPdfUrl: (p: { tip?: string; bucket?: string; withinDays?: number } = {}) => {
    const q = new URLSearchParams();
    if (p.tip) q.set("tip", p.tip);
    if (p.bucket) q.set("bucket", p.bucket);
    if (p.withinDays != null) q.set("withinDays", String(p.withinDays));
    return "/api/reports/expiry.pdf?" + q.toString();
  },
  pdfUrl: (kind: "weekly" | "monthly", key?: string) =>
    `/api/reports/${kind}.pdf` + (key ? `?${kind === "weekly" ? "date" : "month"}=${key}` : ""),
  scopePdfUrl: (p: { tip?: string; vid?: string; grp?: string }) => {
    const q = new URLSearchParams();
    if (p.tip) q.set("tip", p.tip);
    if (p.vid) q.set("vid", p.vid);
    if (p.grp) q.set("grp", p.grp);
    return "/api/reports/scope.pdf?" + q.toString();
  },
  positionPdfUrl: (id: string) => "/api/reports/position.pdf?id=" + encodeURIComponent(id),

  prices: () => req<PriceRow[]>("/api/settings/prices"),
  savePrices: (prices: { vid: string; price: number }[]) =>
    req<{ ok: boolean }>("/api/settings/prices", {
      method: "PUT",
      body: JSON.stringify({ prices }),
    }),
  general: () => req<GeneralSettings>("/api/settings/general"),
  saveGeneral: (
    b: Partial<{
      currency: string;
      expiryWarnDays: number;
      compareOffsetDays: number;
      password: string;
    }>,
  ) =>
    req<{ ok: boolean }>("/api/settings/general", { method: "PUT", body: JSON.stringify(b) }),

  // источник 1С
  sourceConfig: () => req<SourceConfig>("/api/source/config"),
  saveSourceConfig: (b: Partial<Omit<SourceConfig, "schedule" | "exampleUrl" | "passwordSet">> & { password?: string | null }) =>
    req<{ ok: boolean; exampleUrl: string; schedule: ScheduleState }>("/api/source/config", {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  sourceCheck: (b: { date?: string; mode?: "compare" | "import" } = {}) =>
    req<SyncResult>("/api/source/check", { method: "POST", body: JSON.stringify(b) }),
  sourceProbe: (date?: string) =>
    req<SourceProbe>("/api/source/probe" + (date ? "?date=" + date : "")),
  sourceLog: (limit = 50) => req<SyncLogRow[]>("/api/source/log?limit=" + limit),

  // хранение истории
  storageStats: () => req<StorageStats>("/api/storage/stats"),
  storageCompact: (retentionDays?: number) =>
    req<{ ok: boolean; cutoff: string; aggregated: string[]; factRowsDeleted: number; batchRowsDeleted: number; stats: StorageStats }>(
      "/api/storage/compact",
      { method: "POST", body: JSON.stringify({ retentionDays }) },
    ),
  storageBackfill: (b: { from: string; to: string; step?: "day" | "week" | "month"; maxPoints?: number }) =>
    req<BackfillResult>("/api/storage/backfill", { method: "POST", body: JSON.stringify(b) }),
  storagePurgeModeled: () =>
    req<PurgeResult>("/api/storage/purge-modeled", { method: "POST", body: "{}" }),

  // журнал ошибок приложения
  appLog: (limit = 100) => req<AppLogRow[]>("/api/logs?limit=" + limit),
  appLogClear: () => req<{ ok: boolean; deleted: number }>("/api/logs/clear", { method: "POST", body: "{}" }),
};
