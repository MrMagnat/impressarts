import React, { useEffect, useState } from "react";
import { api, TreeNode } from "../api";
import { Card, Loading, Spinner, useAsync } from "../ui";
import { fmtNum, money, weight } from "../format";

/**
 * Позиции, убранные из отчётов по срокам годности.
 *
 * Список действует на вкладки «Сроки годности» и «Годен до» и на их PDF.
 * Дашборд, каталог, недельные и месячные отчёты считают склад целиком — это
 * и есть смысл исключений: позиция остаётся в деньгах и тоннаже, но не мешает
 * смотреть, что горит по срокам.
 */

interface Path {
  tip?: string;
  vid?: string;
  grp?: string;
}

/** Уровни те же, что в каталоге: категория → группа → вид → позиция. */
const LEVEL_LABEL: Record<string, string> = {
  tip: "Категория",
  vid: "Группа",
  grp: "Вид",
  position: "Позиция",
};

/** Чем является текущая ветка — для подписи кнопок «исключить / вернуть». */
function scopeWord(p: Path): string {
  if (p.grp) return "весь вид";
  if (p.vid) return "всю группу";
  return "всю категорию";
}

export default function ExclusionsTab() {
  const { data, loading, reload } = useAsync(() => api.exclusions(), []);
  const [path, setPath] = useState<Path>({});
  const tree = useAsync(() => api.tree(path), [path.tip, path.vid, path.grp]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setFound(null);
      return;
    }
    const t = setTimeout(() => api.search(q).then(setFound).catch(() => setFound([])), 250);
    return () => clearTimeout(t);
  }, [q]);

  if (loading || !data) return <Loading />;

  const excluded = new Set(data.ids);

  // Сервер сам проскакивает уровни, где ветка одна (у готовой продукции группа
  // и вид совпадают с категорией), и возвращает фактический путь. Хлебные
  // крошки и кнопки ветки берём оттуда, иначе они разойдутся с содержимым.
  const here: Path = tree.data?.path ?? path;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      reload();
      tree.reload();
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) =>
    run(() => api.setExclusions(excluded.has(id) ? { remove: [id] } : { add: [id] }));

  const scope = (excl: boolean) =>
    run(() =>
      api.setExclusionScope({ tip: here.tip!, vid: here.vid, grp: here.grp, excluded: excl }),
    );

  const open = (n: TreeNode) => {
    if (n.level === "tip") setPath({ tip: n.key });
    else if (n.level === "vid") setPath({ tip: here.tip, vid: n.key });
    else if (n.level === "grp") setPath({ tip: here.tip, vid: here.vid, grp: n.key });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <p className="text-sm text-ink-mut max-w-3xl">
          Позиции из этого списка не попадают во вкладки <b>«Сроки годности»</b> и{" "}
          <b>«Годен до»</b> — ни в таблицу, ни в итоги, ни в сводку по корзинам. В общей аналитике
          они остаются: дашборд, каталог и отчёты за период считают их как раньше.
        </p>
        <div className="text-right shrink-0">
          <div className="text-ink-mut text-xs font-medium uppercase tracking-wide">Исключено</div>
          <div className="text-2xl font-bold num">{fmtNum(data.total)}</div>
        </div>
      </div>

      {/* --- поиск --- */}
      <Card className="p-4" title="Найти позицию">
        <div className="flex gap-2 mt-1">
          <input
            className="inp flex-1"
            placeholder="Часть названия номенклатуры, минимум 2 символа"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button className="btn-line" onClick={() => setQ("")}>
              Очистить
            </button>
          )}
        </div>
        {found && (
          <div className="mt-3 border-t border-line/70">
            {found.length === 0 && (
              <div className="py-6 text-center text-sm text-ink-faint">Ничего не нашлось</div>
            )}
            {found.map((r) => (
              <PositionLine
                key={r.id}
                name={r.name}
                sub={[r.tip, r.vid, r.grp].filter(Boolean).join(" · ")}
                kg={r.kg}
                money={r.money}
                excluded={excluded.has(r.id)}
                busy={busy}
                onToggle={() => toggle(r.id)}
              />
            ))}
          </div>
        )}
      </Card>

      {/* --- дерево --- */}
      <Card
        className="p-4"
        title="Выбрать из каталога"
        right={
          here.tip ? (
            <div className="flex gap-2">
              <button className="btn-line text-xs" disabled={busy} onClick={() => scope(true)}>
                Исключить {scopeWord(here)}
              </button>
              <button className="btn-line text-xs" disabled={busy} onClick={() => scope(false)}>
                Вернуть {scopeWord(here)}
              </button>
            </div>
          ) : null
        }
      >
        <div className="flex items-center gap-1.5 text-sm mt-1 mb-3 flex-wrap">
          <Crumb label="Все категории" onClick={() => setPath({})} last={!here.tip} />
          {here.tip && (
            <>
              <span className="text-ink-faint">›</span>
              <Crumb
                label={here.tip}
                onClick={() => setPath({ tip: here.tip })}
                last={!here.vid}
              />
            </>
          )}
          {here.vid && (
            <>
              <span className="text-ink-faint">›</span>
              <Crumb
                label={here.vid}
                onClick={() => setPath({ tip: here.tip, vid: here.vid })}
                last={!here.grp}
              />
            </>
          )}
          {here.grp && (
            <>
              <span className="text-ink-faint">›</span>
              <Crumb label={here.grp} onClick={() => {}} last />
            </>
          )}
        </div>

        {tree.loading && <Loading />}
        {tree.data && (
          <div className="border-t border-line/70">
            <div className="py-2 text-xs text-ink-faint">
              {LEVEL_LABEL[tree.data.children[0]?.level ?? "position"]} ·{" "}
              {fmtNum(tree.data.children.length)}
            </div>
            {tree.data.children.length === 0 && (
              <div className="py-6 text-center text-sm text-ink-faint">Пусто</div>
            )}
            {tree.data.children.map((n: TreeNode) =>
              n.level === "position" ? (
                <PositionLine
                  key={n.key}
                  name={n.label}
                  sub={n.batches ? n.batches + " партий" : ""}
                  kg={n.kg}
                  money={n.money}
                  excluded={excluded.has(n.key)}
                  busy={busy}
                  onToggle={() => toggle(n.key)}
                />
              ) : (
                <button
                  key={n.key}
                  onClick={() => open(n)}
                  className="w-full flex items-center gap-3 px-1 py-2.5 border-b border-line/50 text-left hover:bg-brand-50/40"
                >
                  <span className="flex-1 text-sm font-medium">{n.label}</span>
                  <span className="text-xs text-ink-mut num w-24 text-right">
                    {fmtNum(n.positions)} поз.
                  </span>
                  <span className="text-xs text-ink-mut num w-24 text-right">{weight(n.kg)}</span>
                  <span className="text-sm num w-28 text-right">{money(n.money)}</span>
                  <span className="text-ink-faint">›</span>
                </button>
              ),
            )}
          </div>
        )}
      </Card>

      {/* --- текущий список --- */}
      <Card
        className="p-4"
        title={`Исключено сейчас · ${fmtNum(data.total)}`}
        right={
          data.total > 0 ? (
            <button
              className="btn-line text-xs"
              disabled={busy}
              onClick={() => run(() => api.setExclusions({ remove: data.ids }))}
            >
              Вернуть все
            </button>
          ) : null
        }
      >
        {data.items.length === 0 ? (
          <div className="py-6 text-center text-sm text-ink-faint">
            Список пуст — отчёты по срокам показывают весь склад
          </div>
        ) : (
          <div className="mt-1 border-t border-line/70">
            {data.items.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-3 px-1 py-2.5 border-b border-line/50"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{it.name}</div>
                  <div className="text-xs text-ink-mut">
                    {it.tip} · {it.vid}
                  </div>
                </div>
                <button
                  className="btn-line text-xs shrink-0"
                  disabled={busy}
                  onClick={() => run(() => api.setExclusions({ remove: [it.id] }))}
                >
                  Вернуть в отчёт
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {busy && (
        <div className="flex items-center gap-2 text-sm text-ink-mut">
          <Spinner /> Сохраняю…
        </div>
      )}
    </div>
  );
}

function PositionLine({
  name,
  sub,
  kg,
  money: m,
  excluded,
  busy,
  onToggle,
}: {
  name: string;
  sub: string;
  kg: number;
  money: number;
  excluded: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <label
      className={
        "flex items-center gap-3 px-1 py-2.5 border-b border-line/50 cursor-pointer hover:bg-brand-50/40 " +
        (excluded ? "opacity-60" : "")
      }
    >
      <input
        type="checkbox"
        className="w-4 h-4 accent-brand-500 shrink-0"
        checked={excluded}
        disabled={busy}
        onChange={onToggle}
      />
      <div className="flex-1 min-w-0">
        <div className={"text-sm font-medium truncate " + (excluded ? "line-through" : "")}>
          {name}
        </div>
        {sub && <div className="text-xs text-ink-mut">{sub}</div>}
      </div>
      <span className="text-xs text-ink-mut num w-24 text-right shrink-0">{weight(kg)}</span>
      <span className="text-sm num w-28 text-right shrink-0">{money(m)}</span>
      <span className="text-xs w-24 text-right shrink-0 text-ink-faint">
        {excluded ? "не в отчёте" : ""}
      </span>
    </label>
  );
}

function Crumb({ label, onClick, last }: { label: string; onClick: () => void; last: boolean }) {
  return last ? (
    <span className="font-semibold">{label}</span>
  ) : (
    <button className="link" onClick={onClick}>
      {label}
    </button>
  );
}
