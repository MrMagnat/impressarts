import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ShelfBasis, ShelfRow, ShelfSort } from "../api";
import { Card, ErrorBox, Loading, useAsync } from "../ui";
import { fmtDate, fmtNum, money, tipColors, weight } from "../format";

const BUCKET_COLORS: Record<string, string> = {
  overdue: "#d63b3b",
  d30: "#e08a1e",
  d60: "#f0b429",
  d90: "#8fb0ff",
  ok: "#123454",
  no_date: "#c7cfdd",
};

/**
 * Переключатель даты. Меняет только показываемую колонку и порядок строк:
 * корзины срока годности в обоих режимах считаются по «годен до», иначе
 * «просрочено» потеряло бы смысл.
 */
const BASIS: { k: ShelfBasis; label: string; hint: string }[] = [
  { k: "best_before", label: "Годен до", hint: "дата окончания срока годности партии" },
  { k: "manufactured", label: "Сделан в", hint: "дата изготовления партии" },
];

function DaysLeft({ days }: { days: number | null }) {
  if (days == null) return <span className="text-ink-faint">без срока</span>;
  if (days < 0) return <span className="text-down font-semibold num">просрочено {-days} дн.</span>;
  const cls = days <= 30 ? "text-down" : days <= 60 ? "text-amber-700" : "text-ink-soft";
  return <span className={cls + " num"}>{days} дн.</span>;
}

export default function ShelfLife() {
  const [params, setParams] = useSearchParams();
  const basis = (params.get("basis") ?? "best_before") as ShelfBasis;
  const tip = params.get("tip") ?? "";
  const vid = params.get("vid") ?? "";
  const grp = params.get("grp") ?? "";
  const bucket = params.get("bucket") ?? "";
  const sort = (params.get("sort") ?? "date") as ShelfSort;
  const dir = (params.get("dir") ?? "asc") as "asc" | "desc";
  const q = params.get("q") ?? "";

  // Поле поиска набирается локально, а в адрес уходит по Enter или кнопке:
  // иначе каждый символ дёргал бы сервер на выборке в сорок тысяч партий.
  const [draft, setDraft] = React.useState(q);
  React.useEffect(() => setDraft(q), [q]);

  const { data, loading, error } = useAsync(
    () =>
      api.shelfReport({
        basis,
        tip: tip || undefined,
        vid: vid || undefined,
        grp: grp || undefined,
        bucket: bucket || undefined,
        q: q || undefined,
        sort,
        dir,
        limit: 500,
      }),
    [basis, tip, vid, grp, bucket, q, sort, dir],
  );

  const patch = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const sortBy = (col: ShelfSort) => {
    if (col === sort) patch({ dir: dir === "asc" ? "desc" : "asc" });
    else patch({ sort: col, dir: col === "date" || col === "name" || col === "series" ? "asc" : "desc" });
  };

  if (loading) return <Loading />;
  if (error) return <ErrorBox msg={error} />;
  if (!data) return null;

  const colors = tipColors(data.tips);
  const active = data.buckets.filter((b) => b.batches > 0);
  const maxKg = Math.max(...active.map((b) => b.kg), 1);
  const dateLabel = basis === "manufactured" ? "Сделан в" : "Годен до";

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold">Годен до</h1>
          <p className="text-ink-mut text-sm">
            Партии на складе по состоянию на {fmtDate(data.date)} — по датам, построчно
          </p>
        </div>
        <div className="flex gap-1 bg-white rounded-lg border border-line p-1">
          {BASIS.map((b) => (
            <button
              key={b.k}
              title={b.hint}
              onClick={() => patch({ basis: b.k === "best_before" ? "" : b.k })}
              className={
                "px-3.5 py-1.5 rounded-md text-sm font-medium transition " +
                (basis === b.k ? "bg-brand-500 text-white" : "text-ink-mut hover:bg-black/5")
              }
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile label="Партий" value={fmtNum(data.totals.batches)} sub={fmtNum(data.totals.positions) + " позиций"} />
        <Tile label="Остаток" value={weight(data.totals.kg)} />
        <Tile label="Заморожено" value={money(data.totals.money)} />
        <Tile
          label={basis === "manufactured" ? "Без даты изготовления" : "Без срока годности"}
          value={weight(data.totals.noDateKg)}
          accent={data.totals.noDateKg > 0 ? "#c7cfdd" : undefined}
        />
      </div>

      {/* фильтры */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-white rounded-lg border border-line p-1 flex-wrap">
          <Chip
            label="Все категории"
            active={tip === ""}
            onClick={() => patch({ tip: "", vid: "", grp: "" })}
          />
          {data.tips.map((t) => (
            <Chip
              key={t}
              label={t}
              color={colors[t]}
              active={tip === t}
              onClick={() => patch({ tip: t, vid: "", grp: "" })}
            />
          ))}
        </div>

        {data.vids.length > 0 && (
          <select
            className="inp w-56"
            value={vid}
            onChange={(e) => patch({ vid: e.target.value, grp: "" })}
          >
            <option value="">Все группы</option>
            {data.vids.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}

        {data.grps.length > 0 && (
          <select className="inp w-56" value={grp} onChange={(e) => patch({ grp: e.target.value })}>
            <option value="">Все виды</option>
            {data.grps.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            patch({ q: draft.trim() });
          }}
        >
          <input
            className="inp w-64"
            placeholder="Номенклатура или серия"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="btn-line" type="submit">
            Найти
          </button>
          {q && (
            <button className="btn-line" type="button" onClick={() => patch({ q: "" })}>
              Сбросить
            </button>
          )}
        </form>
      </div>

      <div className="flex gap-1 bg-white rounded-lg border border-line p-1 flex-wrap">
        <Chip label="Любой срок" active={bucket === ""} onClick={() => patch({ bucket: "" })} />
        {data.buckets.map((b) => (
          <Chip
            key={b.bucket}
            label={b.label}
            color={BUCKET_COLORS[b.bucket]}
            active={bucket === b.bucket}
            onClick={() => patch({ bucket: b.bucket })}
            disabled={b.batches === 0}
          />
        ))}
      </div>

      {/* сводка по срокам — всегда по «годен до», независимо от переключателя */}
      <Card className="p-4" title="Сводка по срокам годности">
        <div className="space-y-2.5 mt-1">
          {active.map((b) => (
            <button
              key={b.bucket}
              onClick={() => patch({ bucket: bucket === b.bucket ? "" : b.bucket })}
              className="w-full flex items-center gap-3 text-left"
            >
              <span className="w-24 text-sm text-ink-soft shrink-0">{b.label}</span>
              <span className="flex-1 h-5 rounded-md bg-line/50 overflow-hidden block">
                <span
                  className="h-full rounded-md block"
                  style={{
                    width: Math.max(1.5, (b.kg / maxKg) * 100) + "%",
                    background: BUCKET_COLORS[b.bucket],
                  }}
                />
              </span>
              <span className="w-24 text-right text-sm num font-semibold shrink-0">{weight(b.kg)}</span>
              <span className="w-20 text-right text-xs text-ink-mut num shrink-0">
                {fmtNum(b.batches)} парт.
              </span>
              <span className="w-28 text-right text-sm num shrink-0">{money(b.money)}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card
        title={`Партии · показано ${fmtNum(data.rows.length)}`}
        right={<span className="text-xs text-ink-faint">щёлкните по заголовку, чтобы отсортировать</span>}
        className="overflow-hidden"
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-mut text-xs bg-bg/60">
              <SortTh col="name" sort={sort} dir={dir} onSort={sortBy}>Номенклатура</SortTh>
              <th className="px-4 py-2.5 font-semibold w-44">Категория / группа</th>
              <SortTh col="series" sort={sort} dir={dir} onSort={sortBy} className="w-44">Серия</SortTh>
              <SortTh col="date" sort={sort} dir={dir} onSort={sortBy} className="w-28">{dateLabel}</SortTh>
              <SortTh col="left" sort={sort} dir={dir} onSort={sortBy} className="w-32">Осталось</SortTh>
              <SortTh col="kg" sort={sort} dir={dir} onSort={sortBy} align="right" className="w-24">Остаток</SortTh>
              <SortTh col="money" sort={sort} dir={dir} onSort={sortBy} align="right" className="w-28">Заморожено</SortTh>
            </tr>
          </thead>
          <tbody>
            {data.rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                  Под фильтр ничего не попало
                </td>
              </tr>
            )}
            {data.rows.map((r, i) => (
              <Row key={r.positionId + "/" + (r.series ?? "") + "/" + i} row={r} basis={basis} colors={colors} />
            ))}
          </tbody>
        </table>
      </Card>

      {data.truncated && (
        <p className="text-xs text-ink-faint">
          Показаны первые {fmtNum(data.rows.length)} партий в выбранном порядке, всего под фильтр
          попало {fmtNum(data.totals.batches)}. Сузьте фильтр или воспользуйтесь поиском.
        </p>
      )}

      <p className="text-xs text-ink-faint">
        {data.excluded > 0 ? (
          <>
            Из отчёта убрано {fmtNum(data.excluded)}{" "}
            {plural(data.excluded, "позиция", "позиции", "позиций")} — в общей аналитике склад
            считается целиком. Список:{" "}
            <Link className="link" to="/settings?tab=exclusions">Настройки → Исключения</Link>.{" "}
          </>
        ) : null}
        Отчёт считается по партиям текущего снимка, поэтому он всегда про «сейчас на складе».
      </p>
    </div>
  );
}

function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

function Row({ row, basis, colors }: { row: ShelfRow; basis: ShelfBasis; colors: Record<string, string> }) {
  const date = basis === "manufactured" ? row.manufactured : row.bestBefore;
  return (
    <tr className={"border-t border-line/70 " + (row.bucket === "overdue" ? "bg-red-50/40" : "")}>
      <td className="px-4 py-2.5 font-medium max-w-md">
        {row.name}
      </td>
      <td className="px-4 py-2.5 text-xs text-ink-mut">
        <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colors[row.tip] }} />
        {row.tip} · {row.vid}
      </td>
      <td className="px-4 py-2.5 text-xs text-ink-mut truncate">{row.series || "—"}</td>
      <td className="px-4 py-2.5 num">{date ? fmtDate(date) : "—"}</td>
      <td className="px-4 py-2.5"><DaysLeft days={row.daysLeft} /></td>
      <td className="px-4 py-2.5 text-right num">{weight(row.kg)}</td>
      <td className="px-4 py-2.5 text-right num font-semibold">{money(row.money)}</td>
    </tr>
  );
}

function SortTh({
  col,
  sort,
  dir,
  onSort,
  align = "left",
  className = "",
  children,
}: {
  col: ShelfSort;
  sort: ShelfSort;
  dir: "asc" | "desc";
  onSort: (c: ShelfSort) => void;
  align?: "left" | "right";
  className?: string;
  children: React.ReactNode;
}) {
  const on = sort === col;
  return (
    <th className={"px-4 py-2.5 font-semibold " + (align === "right" ? "text-right " : "") + className}>
      <button
        onClick={() => onSort(col)}
        className={"inline-flex items-center gap-1 hover:text-ink transition " + (on ? "text-brand-600" : "")}
      >
        {children}
        <span className={on ? "" : "opacity-0"}>{on ? (dir === "asc" ? "▲" : "▼") : "▲"}</span>
      </button>
    </th>
  );
}

function Tile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="card p-4 relative overflow-hidden">
      {accent && <div className="absolute left-0 top-0 h-full w-1" style={{ background: accent }} />}
      <div className="text-ink-mut text-xs font-medium uppercase tracking-wide">{label}</div>
      <div className="text-2xl font-bold mt-1.5 num">{value}</div>
      {sub && <div className="text-xs text-ink-faint mt-1">{sub}</div>}
    </div>
  );
}

function Chip({
  label,
  color,
  active,
  disabled,
  onClick,
}: {
  label: string;
  color?: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={
        "px-3 py-1 rounded-md text-sm font-medium transition flex items-center gap-1.5 " +
        (active ? "bg-brand-500 text-white" : "text-ink-mut hover:bg-black/5") +
        (disabled ? " opacity-40 pointer-events-none" : "")
      }
    >
      {color && <span className="w-2 h-2 rounded-full" style={{ background: active ? "#fff" : color }} />}
      {label}
    </button>
  );
}
