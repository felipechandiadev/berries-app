/**
 * Serialización de los filtros del reporte de Recepciones a la URL, para poder
 * recargar o compartir un reporte con el mismo rango y filtros.
 *
 * Usa parámetros con prefijo `r_` para no chocar con los del resto de reportes
 * (`tab`, `period`, `start`, `end`, `seasonId`, `unitId`).
 */

import { isRangePreset } from './dateRange';
import {
  CurrencyFilter,
  EMPTY_RECEPTIONS_FILTERS,
  ReceptionsReportFilters,
  SettlementFilter,
} from './receptionsReport';

export type ReceptionsTab = 'summary' | 'producers' | 'evolution' | 'financial';

export const RECEPTIONS_TABS: ReceptionsTab[] = ['summary', 'producers', 'evolution', 'financial'];

type ParamReader = { get(name: string): string | null };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseList(value: string | null): string[] {
  return value ? value.split(',').map((s) => s.trim()).filter(Boolean) : [];
}

function parseIntList(value: string | null): number[] {
  return parseList(value)
    .map(Number)
    .filter((n) => Number.isInteger(n));
}

export function filtersFromParams(params: ParamReader | null): ReceptionsReportFilters {
  if (!params) return { ...EMPTY_RECEPTIONS_FILTERS };

  const preset = params.get('r_range');
  const seasonId = params.get('r_season') || undefined;
  const start = params.get('r_start');
  const end = params.get('r_end');

  const filters: ReceptionsReportFilters = { ...EMPTY_RECEPTIONS_FILTERS };

  if (isRangePreset(preset)) {
    filters.preset = preset;
  } else if (seasonId) {
    filters.preset = undefined;
    filters.seasonId = seasonId;
  } else if (start && end && DATE_RE.test(start) && DATE_RE.test(end)) {
    filters.preset = undefined;
    filters.startDate = start;
    filters.endDate = end;
  }

  const producerIds = parseList(params.get('r_producers'));
  const varietyIds = parseIntList(params.get('r_varieties'));
  const formatIds = parseIntList(params.get('r_formats'));
  if (producerIds.length) filters.producerIds = producerIds;
  if (varietyIds.length) filters.varietyIds = varietyIds;
  if (formatIds.length) filters.formatIds = formatIds;

  const settlement = params.get('r_settlement');
  if (settlement === 'pending' || settlement === 'settled') {
    filters.settlement = settlement as SettlementFilter;
  }
  const currency = params.get('r_currency');
  if (currency === 'CLP' || currency === 'USD') filters.currency = currency as CurrencyFilter;

  const impurity = Number(params.get('r_impurity'));
  if (Number.isFinite(impurity) && impurity > 0) filters.minImpurityPercent = impurity;

  const search = params.get('r_q');
  if (search) filters.search = search;

  if (params.get('r_compare') === '1') filters.compare = true;

  return filters;
}

export function tabFromParams(params: ParamReader | null): ReceptionsTab {
  const tab = params?.get('r_tab');
  return RECEPTIONS_TABS.includes(tab as ReceptionsTab) ? (tab as ReceptionsTab) : 'summary';
}

/** Aplica los filtros sobre `params` (borra antes los `r_*` anteriores). */
export function writeFiltersToParams(
  params: URLSearchParams,
  filters: ReceptionsReportFilters,
  tab: ReceptionsTab
): URLSearchParams {
  Array.from(params.keys())
    .filter((k) => k.startsWith('r_'))
    .forEach((k) => params.delete(k));

  if (filters.preset) params.set('r_range', filters.preset);
  else if (filters.seasonId) params.set('r_season', filters.seasonId);
  else if (filters.startDate && filters.endDate) {
    params.set('r_start', filters.startDate);
    params.set('r_end', filters.endDate);
  }

  if (filters.producerIds?.length) params.set('r_producers', filters.producerIds.join(','));
  if (filters.varietyIds?.length) params.set('r_varieties', filters.varietyIds.join(','));
  if (filters.formatIds?.length) params.set('r_formats', filters.formatIds.join(','));
  if (filters.settlement && filters.settlement !== 'all') {
    params.set('r_settlement', filters.settlement);
  }
  if (filters.currency && filters.currency !== 'all') params.set('r_currency', filters.currency);
  if (filters.minImpurityPercent) params.set('r_impurity', String(filters.minImpurityPercent));
  if (filters.search) params.set('r_q', filters.search);
  if (filters.compare) params.set('r_compare', '1');
  if (tab !== 'summary') params.set('r_tab', tab);

  return params;
}
