/**
 * Agregación del reporte de Recepciones.
 *
 * Funciones puras: reciben filas planas (una por pack de recepción) y devuelven
 * los KPIs, series y rankings. Sin DB ni React, para poder probarlas y
 * reutilizarlas desde el servidor y el cliente.
 *
 * Reglas de cálculo (ver propuesta del reporte):
 *  - Precio promedio y % de merma son SIEMPRE ponderados por kg.
 *  - CLP y USD nunca se suman directo: el total en CLP convierte los packs en
 *    USD con el tipo de cambio guardado en cada recepción.
 *  - Los packs sin precio cuentan en kg pero no en el precio promedio.
 *  - La fecha de referencia es la de la recepción (transacción).
 */

import {
  DateInterval,
  Granularity,
  RangePreset,
  parseLocalDateKey,
  pickGranularity,
  previousInterval,
  rangeDays,
  startOfDay,
  toLocalDateKey,
} from './dateRange';

// ---------- Filtros (compartidos cliente / servidor) ----------

export type SettlementFilter = 'all' | 'pending' | 'settled';
export type CurrencyFilter = 'all' | 'CLP' | 'USD';

export interface ReceptionsReportFilters {
  /** Rango predefinido. Si no viene, se usa seasonId o startDate/endDate. */
  preset?: RangePreset;
  seasonId?: string;
  /** YYYY-MM-DD, rango personalizado. */
  startDate?: string;
  endDate?: string;
  producerIds?: string[];
  varietyIds?: number[];
  formatIds?: number[];
  settlement?: SettlementFilter;
  currency?: CurrencyFilter;
  /** Solo packs con impureza >= este porcentaje. */
  minImpurityPercent?: number;
  /** Folio, guía o nombre del productor. */
  search?: string;
  /** Incluir variación vs. el período anterior de igual duración. */
  compare?: boolean;
}

export const EMPTY_RECEPTIONS_FILTERS: ReceptionsReportFilters = {
  preset: 'this_month',
  settlement: 'all',
  currency: 'all',
};

// ---------- Datos de entrada ----------

export interface ReceptionPackRow {
  packId: number;
  transactionId: string;
  folio: number | null;
  createdAt: Date;
  producerId: string | null;
  producerName: string;
  productiveUnitName: string | null;
  guideNumber: string | null;
  exchangeRate: number;
  isSettled: boolean;
  varietyId: number;
  varietyName: string;
  formatId: number;
  formatName: string;
  traysQuantity: number;
  grossWeight: number;
  netWeightBeforeImpurities: number;
  impurityPercent: number;
  netWeight: number;
  pricePerKg: number;
  currency: 'CLP' | 'USD';
  totalToPay: number;
}

// ---------- Salida ----------

export interface ReceptionsSummary {
  receptions: number;
  packs: number;
  netKg: number;
  grossKg: number;
  trays: number;
  impurityKg: number;
  /** Merma ponderada: kg descontados / kg netos antes de impurezas. */
  mermaPercent: number;
  totalClp: number;
  /** Monto nativo en CLP (packs pagados en CLP). */
  totalNativeClp: number;
  /** Monto nativo en USD (packs pagados en USD). */
  totalNativeUsd: number;
  /** CLP por kg ponderado, solo packs con precio. */
  avgPricePerKgClp: number;
  pendingClp: number;
  settledClp: number;
  pendingReceptions: number;
  settledReceptions: number;
  /** Recepciones con al menos un pack sin precio. */
  unpricedReceptions: number;
  /** Packs en USD cuyo tipo de cambio es 0 (no se pueden convertir a CLP). */
  usdPacksWithoutRate: number;
}

export interface ReceptionsComparison {
  receptions: number | null;
  netKg: number | null;
  trays: number | null;
  totalClp: number | null;
  avgPricePerKgClp: number | null;
  mermaPercent: number | null;
}

export interface ReceptionsGroupRow {
  id: string;
  name: string;
  subtitle: string | null;
  receptions: number;
  netKg: number;
  /** % de los kg netos del total filtrado. */
  sharePercent: number;
  trays: number;
  mermaPercent: number;
  avgPricePerKgClp: number;
  totalClp: number;
  pendingClp: number;
}

export interface ReceptionsSeriesPoint {
  key: string;
  label: string;
  receptions: number;
  netKg: number;
  totalClp: number;
  /** kg netos por variedad, para barras apiladas. */
  byVariety: Record<string, number>;
}

export interface ReceptionsAgingBucket {
  id: 'd0_7' | 'd8_30' | 'd31_plus';
  label: string;
  receptions: number;
  amountClp: number;
}

export interface ReceptionsListItem {
  id: string;
  folio: number | null;
  createdAt: string;
  producerName: string;
  guideNumber: string | null;
  varieties: string[];
  trays: number;
  grossKg: number;
  netKg: number;
  mermaPercent: number;
  totalClp: number;
  currencies: string[];
  isSettled: boolean;
}

export interface ReceptionsReportData {
  range: { start: string; end: string; label: string };
  granularity: Granularity;
  summary: ReceptionsSummary;
  comparison: ReceptionsComparison | null;
  previousRange: { start: string; end: string } | null;
  /** Promedio diario de kg netos (sobre los días transcurridos del rango). */
  avgNetKgPerDay: number;
  avgReceptionsPerDay: number;
  peak: { label: string; netKg: number } | null;
  concentration: { top1Percent: number; top1Name: string | null; top5Percent: number };
  series: ReceptionsSeriesPoint[];
  varietyNames: string[];
  byProducer: ReceptionsGroupRow[];
  byVariety: ReceptionsGroupRow[];
  byFormat: ReceptionsGroupRow[];
  aging: ReceptionsAgingBucket[];
  pendingByProducer: ReceptionsGroupRow[];
  receptions: ReceptionsListItem[];
  receptionsTruncated: boolean;
}

export const MAX_RECEPTIONS_LISTED = 500;

// ---------- Helpers numéricos ----------

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function pct(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

/** Monto del pack en CLP; los packs USD sin tipo de cambio devuelven 0. */
export function packClp(row: ReceptionPackRow): number {
  if (row.currency === 'USD') {
    return row.exchangeRate > 0 ? row.totalToPay * row.exchangeRate : 0;
  }
  return row.totalToPay;
}

function round(value: number, decimals = 2): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

// ---------- Resumen ----------

export function summarize(rows: ReceptionPackRow[]): ReceptionsSummary {
  const txIds = new Set<string>();
  const pendingTx = new Set<string>();
  const settledTx = new Set<string>();
  const unpricedTx = new Set<string>();

  let netKg = 0;
  let grossKg = 0;
  let trays = 0;
  let netBefore = 0;
  let totalClp = 0;
  let totalNativeClp = 0;
  let totalNativeUsd = 0;
  let pricedKg = 0;
  let pricedClp = 0;
  let pendingClp = 0;
  let settledClp = 0;
  let usdWithoutRate = 0;

  for (const r of rows) {
    txIds.add(r.transactionId);
    (r.isSettled ? settledTx : pendingTx).add(r.transactionId);

    const clp = packClp(r);
    netKg += r.netWeight;
    grossKg += r.grossWeight;
    trays += r.traysQuantity;
    netBefore += r.netWeightBeforeImpurities;
    totalClp += clp;

    if (r.currency === 'USD') {
      totalNativeUsd += r.totalToPay;
      if (r.exchangeRate <= 0 && r.totalToPay > 0) usdWithoutRate += 1;
    } else {
      totalNativeClp += r.totalToPay;
    }

    if (r.pricePerKg > 0) {
      pricedKg += r.netWeight;
      pricedClp += clp;
    } else {
      unpricedTx.add(r.transactionId);
    }

    if (r.isSettled) settledClp += clp;
    else pendingClp += clp;
  }

  const impurityKg = Math.max(0, netBefore - netKg);

  return {
    receptions: txIds.size,
    packs: rows.length,
    netKg: round(netKg),
    grossKg: round(grossKg),
    trays,
    impurityKg: round(impurityKg),
    mermaPercent: round(pct(impurityKg, netBefore)),
    totalClp: Math.round(totalClp),
    totalNativeClp: Math.round(totalNativeClp),
    totalNativeUsd: round(totalNativeUsd),
    avgPricePerKgClp: pricedKg > 0 ? round(pricedClp / pricedKg) : 0,
    pendingClp: Math.round(pendingClp),
    settledClp: Math.round(settledClp),
    pendingReceptions: pendingTx.size,
    settledReceptions: settledTx.size,
    unpricedReceptions: unpricedTx.size,
    usdPacksWithoutRate: usdWithoutRate,
  };
}

function deltaPercent(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return round(((current - previous) / previous) * 100, 1);
}

export function compareSummaries(
  current: ReceptionsSummary,
  previous: ReceptionsSummary
): ReceptionsComparison {
  return {
    receptions: deltaPercent(current.receptions, previous.receptions),
    netKg: deltaPercent(current.netKg, previous.netKg),
    trays: deltaPercent(current.trays, previous.trays),
    totalClp: deltaPercent(current.totalClp, previous.totalClp),
    avgPricePerKgClp: deltaPercent(current.avgPricePerKgClp, previous.avgPricePerKgClp),
    mermaPercent: deltaPercent(current.mermaPercent, previous.mermaPercent),
  };
}

// ---------- Agrupaciones (productor / variedad / formato) ----------

function groupRows(
  rows: ReceptionPackRow[],
  keyOf: (r: ReceptionPackRow) => string,
  nameOf: (r: ReceptionPackRow) => string,
  subtitleOf: (r: ReceptionPackRow) => string | null
): ReceptionsGroupRow[] {
  const groups = new Map<string, { name: string; subtitle: string | null; rows: ReceptionPackRow[] }>();
  for (const r of rows) {
    const key = keyOf(r);
    const g = groups.get(key);
    if (g) g.rows.push(r);
    else groups.set(key, { name: nameOf(r), subtitle: subtitleOf(r), rows: [r] });
  }

  const totalKg = rows.reduce((s, r) => s + r.netWeight, 0);

  return Array.from(groups.entries())
    .map(([id, g]) => {
      const s = summarize(g.rows);
      return {
        id,
        name: g.name,
        subtitle: g.subtitle,
        receptions: s.receptions,
        netKg: s.netKg,
        sharePercent: round(pct(s.netKg, totalKg), 1),
        trays: s.trays,
        mermaPercent: s.mermaPercent,
        avgPricePerKgClp: s.avgPricePerKgClp,
        totalClp: s.totalClp,
        pendingClp: s.pendingClp,
      };
    })
    .sort((a, b) => b.netKg - a.netKg);
}

// ---------- Serie temporal ----------

function startOfWeekMonday(date: Date): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

function bucketStart(date: Date, granularity: Granularity): Date {
  if (granularity === 'day') return startOfDay(date);
  if (granularity === 'week') return startOfWeekMonday(date);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function bucketKey(start: Date, granularity: Granularity): string {
  if (granularity === 'month') {
    return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
  }
  return toLocalDateKey(start);
}

function bucketLabel(start: Date, granularity: Granularity): string {
  const dd = String(start.getDate()).padStart(2, '0');
  const mm = String(start.getMonth() + 1).padStart(2, '0');
  if (granularity === 'month') return `${mm}/${start.getFullYear()}`;
  return `${dd}/${mm}`;
}

function nextBucket(start: Date, granularity: Granularity): Date {
  const d = new Date(start);
  if (granularity === 'day') d.setDate(d.getDate() + 1);
  else if (granularity === 'week') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return d;
}

export function buildSeries(
  rows: ReceptionPackRow[],
  range: DateInterval,
  granularity: Granularity
): { series: ReceptionsSeriesPoint[]; varietyNames: string[] } {
  const points = new Map<string, ReceptionsSeriesPoint & { tx: Set<string> }>();
  const varietyTotals = new Map<string, number>();

  // Pre-llena los buckets vacíos para que la serie no tenga "huecos".
  let cursor = bucketStart(range.start, granularity);
  const last = range.end.getTime();
  let guard = 0;
  while (cursor.getTime() <= last && guard < 1000) {
    const key = bucketKey(cursor, granularity);
    points.set(key, {
      key,
      label: bucketLabel(cursor, granularity),
      receptions: 0,
      netKg: 0,
      totalClp: 0,
      byVariety: {},
      tx: new Set(),
    });
    cursor = nextBucket(cursor, granularity);
    guard += 1;
  }

  for (const r of rows) {
    const start = bucketStart(r.createdAt, granularity);
    const key = bucketKey(start, granularity);
    let p = points.get(key);
    if (!p) {
      p = {
        key,
        label: bucketLabel(start, granularity),
        receptions: 0,
        netKg: 0,
        totalClp: 0,
        byVariety: {},
        tx: new Set(),
      };
      points.set(key, p);
    }
    p.tx.add(r.transactionId);
    p.netKg += r.netWeight;
    p.totalClp += packClp(r);
    p.byVariety[r.varietyName] = (p.byVariety[r.varietyName] ?? 0) + r.netWeight;
    varietyTotals.set(r.varietyName, (varietyTotals.get(r.varietyName) ?? 0) + r.netWeight);
  }

  const series = Array.from(points.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ tx, ...p }) => ({
      ...p,
      receptions: tx.size,
      netKg: round(p.netKg),
      totalClp: Math.round(p.totalClp),
      byVariety: Object.fromEntries(
        Object.entries(p.byVariety).map(([name, kg]) => [name, round(kg)])
      ),
    }));

  const varietyNames = Array.from(varietyTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  return { series, varietyNames };
}

// ---------- Antigüedad de lo pendiente ----------

export function buildAging(rows: ReceptionPackRow[], now: Date): ReceptionsAgingBucket[] {
  const buckets: ReceptionsAgingBucket[] = [
    { id: 'd0_7', label: '0 a 7 días', receptions: 0, amountClp: 0 },
    { id: 'd8_30', label: '8 a 30 días', receptions: 0, amountClp: 0 },
    { id: 'd31_plus', label: 'Más de 30 días', receptions: 0, amountClp: 0 },
  ];

  const perTx = new Map<string, { createdAt: Date; clp: number }>();
  for (const r of rows) {
    if (r.isSettled) continue;
    const t = perTx.get(r.transactionId);
    if (t) t.clp += packClp(r);
    else perTx.set(r.transactionId, { createdAt: r.createdAt, clp: packClp(r) });
  }

  const today = startOfDay(now).getTime();
  for (const { createdAt, clp } of perTx.values()) {
    const ageDays = Math.max(0, Math.round((today - startOfDay(createdAt).getTime()) / 86_400_000));
    const bucket = ageDays <= 7 ? buckets[0] : ageDays <= 30 ? buckets[1] : buckets[2];
    bucket.receptions += 1;
    bucket.amountClp += clp;
  }

  return buckets.map((b) => ({ ...b, amountClp: Math.round(b.amountClp) }));
}

// ---------- Listado de recepciones ----------

export function buildReceptionList(rows: ReceptionPackRow[]): ReceptionsListItem[] {
  const byTx = new Map<string, ReceptionPackRow[]>();
  for (const r of rows) {
    const list = byTx.get(r.transactionId);
    if (list) list.push(r);
    else byTx.set(r.transactionId, [r]);
  }

  return Array.from(byTx.entries())
    .map(([id, packs]) => {
      const s = summarize(packs);
      const first = packs[0];
      return {
        id,
        folio: first.folio,
        createdAt: first.createdAt.toISOString(),
        producerName: first.producerName,
        guideNumber: first.guideNumber,
        varieties: Array.from(new Set(packs.map((p) => p.varietyName))),
        trays: s.trays,
        grossKg: s.grossKg,
        netKg: s.netKg,
        mermaPercent: s.mermaPercent,
        totalClp: s.totalClp,
        currencies: Array.from(new Set(packs.map((p) => p.currency))),
        isSettled: first.isSettled,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ---------- Orquestador ----------

export interface BuildReportInput {
  rows: ReceptionPackRow[];
  previousRows?: ReceptionPackRow[] | null;
  range: DateInterval;
  rangeLabel: string;
  now?: Date;
}

export function buildReceptionsReport(input: BuildReportInput): ReceptionsReportData {
  const { rows, previousRows, range, rangeLabel } = input;
  const now = input.now ?? new Date();

  const summary = summarize(rows);
  const granularity = pickGranularity(range);
  const { series, varietyNames } = buildSeries(rows, range, granularity);

  // Los días futuros del rango (ej. "esta semana") no deben diluir el promedio.
  const effectiveEnd = range.end.getTime() > now.getTime() ? now : range.end;
  const elapsedDays = Math.max(
    1,
    Math.min(
      rangeDays(range),
      rangeDays({ start: range.start, end: effectiveEnd.getTime() < range.start.getTime() ? range.start : effectiveEnd })
    )
  );

  const byProducer = groupRows(
    rows,
    (r) => r.producerId ?? `name:${r.producerName}`,
    (r) => r.producerName,
    (r) => r.productiveUnitName
  );
  const byVariety = groupRows(rows, (r) => String(r.varietyId), (r) => r.varietyName, () => null);
  const byFormat = groupRows(rows, (r) => String(r.formatId), (r) => r.formatName, () => null);

  const pendingByProducer = groupRows(
    rows.filter((r) => !r.isSettled),
    (r) => r.producerId ?? `name:${r.producerName}`,
    (r) => r.producerName,
    (r) => r.productiveUnitName
  ).sort((a, b) => b.pendingClp - a.pendingClp);

  const peakPoint = series.reduce<ReceptionsSeriesPoint | null>(
    (best, p) => (p.netKg > 0 && (!best || p.netKg > best.netKg) ? p : best),
    null
  );

  const top5Kg = byProducer.slice(0, 5).reduce((s, p) => s + p.netKg, 0);

  const list = buildReceptionList(rows);

  let comparison: ReceptionsComparison | null = null;
  let previousRange: ReceptionsReportData['previousRange'] = null;
  if (previousRows) {
    comparison = compareSummaries(summary, summarize(previousRows));
    const prev = previousInterval(range);
    previousRange = { start: prev.start.toISOString(), end: prev.end.toISOString() };
  }

  return {
    range: { start: range.start.toISOString(), end: range.end.toISOString(), label: rangeLabel },
    granularity,
    summary,
    comparison,
    previousRange,
    avgNetKgPerDay: round(summary.netKg / elapsedDays),
    avgReceptionsPerDay: round(summary.receptions / elapsedDays),
    peak: peakPoint ? { label: peakPoint.label, netKg: peakPoint.netKg } : null,
    concentration: {
      top1Percent: byProducer[0]?.sharePercent ?? 0,
      top1Name: byProducer[0]?.name ?? null,
      top5Percent: round(pct(top5Kg, summary.netKg), 1),
    },
    series,
    varietyNames,
    byProducer,
    byVariety,
    byFormat,
    aging: buildAging(rows, now),
    pendingByProducer,
    receptions: list.slice(0, MAX_RECEPTIONS_LISTED),
    receptionsTruncated: list.length > MAX_RECEPTIONS_LISTED,
  };
}

// Re-export para que la UI solo importe de un lugar.
export { parseLocalDateKey };
