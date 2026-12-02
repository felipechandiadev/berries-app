/**
 * Rangos de fecha predefinidos para reportes.
 *
 * Módulo puro (sin acceso a DB ni a React) para poder usarse igual en el
 * servidor (resolver el rango real) y en el cliente (mostrar etiquetas).
 * Todas las funciones reciben `now` para que sean deterministas y testeables.
 */

export type RangePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'last_7_days'
  | 'this_month'
  | 'last_month'
  | 'last_30_days';

export interface PresetOption {
  id: RangePreset;
  label: string;
}

export const RANGE_PRESETS: PresetOption[] = [
  { id: 'today', label: 'Hoy' },
  { id: 'yesterday', label: 'Ayer' },
  { id: 'this_week', label: 'Esta semana' },
  { id: 'last_week', label: 'Semana pasada' },
  { id: 'last_7_days', label: 'Últimos 7 días' },
  { id: 'this_month', label: 'Este mes' },
  { id: 'last_month', label: 'Mes pasado' },
  { id: 'last_30_days', label: 'Últimos 30 días' },
];

export const RANGE_PRESET_IDS: RangePreset[] = RANGE_PRESETS.map((p) => p.id);

export function isRangePreset(value: unknown): value is RangePreset {
  return typeof value === 'string' && (RANGE_PRESET_IDS as string[]).includes(value);
}

export interface DateInterval {
  start: Date;
  end: Date;
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Lunes de la semana de `date` (semana lunes-domingo, como en Chile). */
function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  const dayFromMonday = (d.getDay() + 6) % 7;
  return addDays(d, -dayFromMonday);
}

export function resolvePresetRange(preset: RangePreset, now: Date = new Date()): DateInterval {
  const today = startOfDay(now);

  switch (preset) {
    case 'today':
      return { start: today, end: endOfDay(today) };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { start: y, end: endOfDay(y) };
    }
    case 'this_week': {
      const start = startOfWeek(today);
      return { start, end: endOfDay(addDays(start, 6)) };
    }
    case 'last_week': {
      const start = addDays(startOfWeek(today), -7);
      return { start, end: endOfDay(addDays(start, 6)) };
    }
    case 'last_7_days':
      return { start: addDays(today, -6), end: endOfDay(today) };
    case 'this_month':
      return {
        start: new Date(today.getFullYear(), today.getMonth(), 1),
        end: endOfDay(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
      };
    case 'last_month':
      return {
        start: new Date(today.getFullYear(), today.getMonth() - 1, 1),
        end: endOfDay(new Date(today.getFullYear(), today.getMonth(), 0)),
      };
    case 'last_30_days':
      return { start: addDays(today, -29), end: endOfDay(today) };
  }
}

/**
 * Período inmediatamente anterior y de igual duración, para comparar
 * ("esta semana" vs. los 7 días previos).
 */
export function previousInterval(range: DateInterval): DateInterval {
  const duration = range.end.getTime() - range.start.getTime() + 1;
  const end = new Date(range.start.getTime() - 1);
  const start = new Date(end.getTime() - duration + 1);
  return { start, end };
}

export type Granularity = 'day' | 'week' | 'month';

/** Cuántos días abarca el rango (inclusive). */
export function rangeDays(range: DateInterval): number {
  const ms = startOfDay(range.end).getTime() - startOfDay(range.start).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

/** Agrupación automática de la serie temporal según el largo del rango. */
export function pickGranularity(range: DateInterval): Granularity {
  const days = rangeDays(range);
  if (days <= 45) return 'day';
  if (days <= 180) return 'week';
  return 'month';
}

/** Formato YYYY-MM-DD en hora local (evita el corrimiento de toISOString). */
export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}
