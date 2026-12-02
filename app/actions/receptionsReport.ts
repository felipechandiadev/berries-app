'use server';

import { IsNull } from 'typeorm';
import type { DataSource } from 'typeorm';
import { getDb } from '../../data/db';
import { Transaction, TransactionType } from '../../data/entities/Transaction';
import { TransactionRelationType } from '../../data/entities/TransactionRelation';
import { ReceptionPack } from '../../data/entities/ReceptionPack';
import { Producer } from '../../data/entities/Producer';
import { ProductiveUnit } from '../../data/entities/ProductiveUnit';
import { Season } from '../../data/entities/Season';
import { Variety } from '../../data/entities/Variety';
import { Format } from '../../data/entities/Format';
import {
  DateInterval,
  RANGE_PRESETS,
  endOfDay,
  isRangePreset,
  parseLocalDateKey,
  previousInterval,
  resolvePresetRange,
  startOfDay,
} from '../home/reports/lib/dateRange';
import {
  ReceptionPackRow,
  ReceptionsReportData,
  ReceptionsReportFilters,
  buildReceptionsReport,
} from '../home/reports/lib/receptionsReport';

export interface ReceptionsReportOptions {
  producers: Array<{ id: string; name: string }>;
  varieties: Array<{ id: number; name: string }>;
  formats: Array<{ id: number; name: string; varietyId: number | null }>;
}

interface ResolvedRange {
  range: DateInterval;
  label: string;
}

function formatDay(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${date.getFullYear()}`;
}

async function resolveRange(
  filters: ReceptionsReportFilters,
  db: DataSource
): Promise<ResolvedRange> {
  if (isRangePreset(filters.preset)) {
    const label = RANGE_PRESETS.find((p) => p.id === filters.preset)?.label ?? 'Período';
    return { range: resolvePresetRange(filters.preset), label };
  }

  if (filters.seasonId) {
    const season = await db.getRepository(Season).findOne({
      where: { id: filters.seasonId, deletedAt: IsNull() },
    });
    if (season) {
      return {
        range: {
          start: startOfDay(new Date(season.startDate)),
          end: endOfDay(new Date(season.endDate)),
        },
        label: season.name,
      };
    }
  }

  const start = filters.startDate ? parseLocalDateKey(filters.startDate) : null;
  const end = filters.endDate ? parseLocalDateKey(filters.endDate) : null;
  if (start && end && start.getTime() <= end.getTime()) {
    return {
      range: { start: startOfDay(start), end: endOfDay(end) },
      label: `${formatDay(start)} – ${formatDay(end)}`,
    };
  }

  return { range: resolvePresetRange('this_month'), label: 'Este mes' };
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

const SETTLED_SQL = `EXISTS (
  SELECT 1 FROM transaction_relations tr
  WHERE tr.parentTransactionId = t.id
    AND tr.relationType = :settlementRel
    AND tr.deletedAt IS NULL
)`;

async function fetchRows(
  db: DataSource,
  filters: ReceptionsReportFilters,
  interval: DateInterval
): Promise<ReceptionPackRow[]> {
  const qb = db
    .getRepository(ReceptionPack)
    .createQueryBuilder('rp')
    .innerJoin(Transaction, 't', 't.id = rp.receptionTransactionId')
    .leftJoin(Producer, 'p', 'p.id = t.producerId')
    .leftJoin(ProductiveUnit, 'pu', 'pu.id = p.productiveUnitId')
    .select('rp.id', 'packId')
    .addSelect('t.id', 'transactionId')
    .addSelect('t.folio', 'folio')
    .addSelect('t.createdAt', 'createdAt')
    .addSelect('t.producerId', 'producerId')
    .addSelect(
      "COALESCE(p.name, JSON_UNQUOTE(JSON_EXTRACT(t.metadata, '$.producerName')), 'Sin productor')",
      'producerName'
    )
    .addSelect('pu.name', 'productiveUnitName')
    .addSelect("JSON_UNQUOTE(JSON_EXTRACT(t.metadata, '$.guideNumber'))", 'guideNumber')
    .addSelect("COALESCE(JSON_EXTRACT(t.metadata, '$.exchangeRate'), 0)", 'exchangeRate')
    .addSelect(`(${SETTLED_SQL})`, 'isSettled')
    .addSelect('rp.varietyId', 'varietyId')
    .addSelect('rp.varietyName', 'varietyName')
    .addSelect('rp.formatId', 'formatId')
    .addSelect('rp.formatName', 'formatName')
    .addSelect('rp.traysQuantity', 'traysQuantity')
    .addSelect('rp.grossWeight', 'grossWeight')
    .addSelect('rp.netWeightBeforeImpurities', 'netWeightBeforeImpurities')
    .addSelect('rp.impurityPercent', 'impurityPercent')
    .addSelect('rp.netWeight', 'netWeight')
    .addSelect('rp.pricePerKg', 'pricePerKg')
    .addSelect('rp.currency', 'currency')
    .addSelect('rp.totalToPay', 'totalToPay')
    .where('rp.deletedAt IS NULL')
    .andWhere('t.deletedAt IS NULL')
    .andWhere('t.type = :type', { type: TransactionType.RECEPTION })
    .andWhere('t.createdAt BETWEEN :start AND :end', { start: interval.start, end: interval.end })
    .setParameter('settlementRel', TransactionRelationType.RECEPTION_TO_SETTLEMENT);

  if (filters.producerIds?.length) {
    qb.andWhere('t.producerId IN (:...producerIds)', { producerIds: filters.producerIds });
  }
  if (filters.varietyIds?.length) {
    qb.andWhere('rp.varietyId IN (:...varietyIds)', { varietyIds: filters.varietyIds });
  }
  if (filters.formatIds?.length) {
    qb.andWhere('rp.formatId IN (:...formatIds)', { formatIds: filters.formatIds });
  }
  if (filters.currency === 'CLP' || filters.currency === 'USD') {
    qb.andWhere('rp.currency = :currency', { currency: filters.currency });
  }
  if (filters.settlement === 'pending') {
    qb.andWhere(`NOT ${SETTLED_SQL}`);
  } else if (filters.settlement === 'settled') {
    qb.andWhere(SETTLED_SQL);
  }
  if (filters.minImpurityPercent && filters.minImpurityPercent > 0) {
    qb.andWhere('rp.impurityPercent >= :minImpurity', {
      minImpurity: filters.minImpurityPercent,
    });
  }
  const search = filters.search?.trim();
  if (search) {
    qb.andWhere(
      `(CAST(t.folio AS CHAR) LIKE :search
        OR JSON_UNQUOTE(JSON_EXTRACT(t.metadata, '$.guideNumber')) LIKE :search
        OR COALESCE(p.name, JSON_UNQUOTE(JSON_EXTRACT(t.metadata, '$.producerName')), '') LIKE :search)`,
      { search: `%${search}%` }
    );
  }

  const raw = await qb.orderBy('t.createdAt', 'ASC').getRawMany<Record<string, unknown>>();

  return raw.map((r) => ({
    packId: toNumber(r.packId),
    transactionId: String(r.transactionId),
    folio: r.folio != null ? toNumber(r.folio) : null,
    createdAt: new Date(r.createdAt as string | Date),
    producerId: r.producerId ? String(r.producerId) : null,
    producerName: String(r.producerName ?? 'Sin productor'),
    productiveUnitName: r.productiveUnitName ? String(r.productiveUnitName) : null,
    guideNumber: r.guideNumber ? String(r.guideNumber) : null,
    exchangeRate: toNumber(r.exchangeRate),
    isSettled: Boolean(toNumber(r.isSettled)),
    varietyId: toNumber(r.varietyId),
    varietyName: String(r.varietyName ?? 'Sin variedad'),
    formatId: toNumber(r.formatId),
    formatName: String(r.formatName ?? 'Sin formato'),
    traysQuantity: toNumber(r.traysQuantity),
    grossWeight: toNumber(r.grossWeight),
    netWeightBeforeImpurities: toNumber(r.netWeightBeforeImpurities),
    impurityPercent: toNumber(r.impurityPercent),
    netWeight: toNumber(r.netWeight),
    pricePerKg: toNumber(r.pricePerKg),
    currency: r.currency === 'USD' ? 'USD' : 'CLP',
    totalToPay: toNumber(r.totalToPay),
  }));
}

export async function getReceptionsReport(
  filters: ReceptionsReportFilters
): Promise<ReceptionsReportData> {
  const db = await getDb();
  const { range, label } = await resolveRange(filters, db);

  const rows = await fetchRows(db, filters, range);
  const previousRows = filters.compare
    ? await fetchRows(db, filters, previousInterval(range))
    : null;

  return buildReceptionsReport({ rows, previousRows, range, rangeLabel: label });
}

export async function getReceptionsReportOptions(): Promise<ReceptionsReportOptions> {
  const db = await getDb();

  const [producers, varieties, formats] = await Promise.all([
    db.getRepository(Producer).find({ where: { deletedAt: IsNull() }, order: { name: 'ASC' } }),
    db.getRepository(Variety).find({ where: { deletedAt: IsNull() }, order: { name: 'ASC' } }),
    db.getRepository(Format).find({ where: { deletedAt: IsNull() }, order: { name: 'ASC' } }),
  ]);

  return {
    producers: producers.map((p) => ({ id: String(p.id), name: p.name })),
    varieties: varieties.map((v) => ({ id: Number(v.id), name: v.name })),
    formats: formats.map((f) => ({
      id: Number(f.id),
      name: f.name,
      varietyId: (f as { varietyId?: number | null }).varietyId ?? null,
    })),
  };
}
