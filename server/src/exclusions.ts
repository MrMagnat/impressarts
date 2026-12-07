/**
 * Позиции, исключённые из отчётов по срокам годности.
 *
 * Смысл такой: номенклатура остаётся в общей аналитике — дашборд, каталог,
 * недельные и месячные отчёты считают её как раньше, — но в разрезах «что
 * горит по срокам» её не видно. Так из отчёта убирают то, у чего срок годности
 * формальный или неприменим, и что иначе засоряет верх списка.
 *
 * Список хранится в базе, поэтому переживает перезапуск и одинаков для всех,
 * кто открывает дашборд.
 */
import { db } from "./db.js";
import { bumpDataVersion } from "./cache.js";

const D = () => db();

export interface ExcludedPosition {
  id: string;
  name: string;
  tip: string;
  vid: string;
  at: string;
}

/**
 * Условие для SQL: «позиция не в списке исключённых».
 *
 * Отдаётся готовым фрагментом, а не набором плейсхолдеров: список может быть
 * любой длины, а подзапрос по первичному ключу стоит дёшево.
 */
export function notExcludedSql(column = "b.position_id"): string {
  return `${column} NOT IN (SELECT position_id FROM excluded_position)`;
}

export function exclusionCount(): number {
  return (D().prepare("SELECT COUNT(*) c FROM excluded_position").get() as { c: number }).c;
}

export function exclusionIds(): string[] {
  return (
    D().prepare("SELECT position_id FROM excluded_position").all() as { position_id: string }[]
  ).map((r) => r.position_id);
}

/** Исключённые позиции с названием и местом в дереве — для списка в Настройках. */
export function listExclusions(): ExcludedPosition[] {
  return D()
    .prepare(
      `SELECT e.position_id AS id, e.at,
              COALESCE(p.name, '(позиции больше нет в каталоге)') AS name,
              COALESCE(p.tip, '—') AS tip, COALESCE(p.vid, '—') AS vid
       FROM excluded_position e
       LEFT JOIN position p ON p.position_id = e.position_id
       ORDER BY p.tip, p.vid, p.name`,
    )
    .all() as unknown as ExcludedPosition[];
}

/**
 * Изменить список: добавить и/или убрать. Возвращает фактическое число
 * изменений — интерфейсу это нужно, чтобы не рапортовать об успехе там, где
 * позиция уже была в списке.
 */
export function updateExclusions(add: string[] = [], remove: string[] = []): {
  added: number;
  removed: number;
  total: number;
} {
  const d = D();
  let added = 0;
  let removed = 0;
  const at = new Date().toISOString();

  const ins = d.prepare(
    "INSERT INTO excluded_position(position_id, at) VALUES(?, ?) ON CONFLICT(position_id) DO NOTHING",
  );
  const del = d.prepare("DELETE FROM excluded_position WHERE position_id = ?");

  d.exec("BEGIN");
  try {
    for (const id of add) {
      if (!id) continue;
      added += Number(ins.run(String(id), at).changes);
    }
    for (const id of remove) {
      if (!id) continue;
      removed += Number(del.run(String(id)).changes);
    }
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }

  // Отчёты по срокам лежат в кэше — после правки списка их надо пересчитать.
  if (added || removed) bumpDataVersion();
  return { added, removed, total: exclusionCount() };
}

/**
 * Позиции внутри ветки дерева. Уровни те же, что в каталоге:
 * категория (tip) -> группа (vid) -> вид (grp) -> позиция.
 */
function scopePositions(tip: string, vid?: string, grp?: string): string[] {
  const where = ["tip = ?"];
  const args: string[] = [tip];
  if (vid) {
    where.push("vid = ?");
    args.push(vid);
  }
  if (grp) {
    where.push("grp = ?");
    args.push(grp);
  }
  return (
    D()
      .prepare("SELECT position_id FROM position WHERE " + where.join(" AND "))
      .all(...args) as { position_id: string }[]
  ).map((r) => r.position_id);
}

/** Исключить всё содержимое ветки дерева. */
export function excludeScope(
  tip: string,
  vid?: string,
  grp?: string,
): { added: number; total: number } {
  const r = updateExclusions(scopePositions(tip, vid, grp), []);
  return { added: r.added, total: r.total };
}

/** Вернуть в отчёт всё содержимое ветки дерева. */
export function includeScope(
  tip: string,
  vid?: string,
  grp?: string,
): { removed: number; total: number } {
  const r = updateExclusions([], scopePositions(tip, vid, grp));
  return { removed: r.removed, total: r.total };
}
