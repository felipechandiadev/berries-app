'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  getReceptionsReport,
  getReceptionsReportOptions,
  type ReceptionsReportOptions,
} from '../../../../../actions/receptionsReport';
import {
  EMPTY_RECEPTIONS_FILTERS,
  type ReceptionsReportData,
  type ReceptionsReportFilters,
} from '../../../lib/receptionsReport';
import {
  filtersFromParams,
  tabFromParams,
  writeFiltersToParams,
  type ReceptionsTab,
} from '../../../lib/receptionsUrl';
import { exportReceptionsReportToExcel } from '../../../lib/receptionsExport';
import RangePresets, { type RangeValue } from '../../components/RangePresets';
import ExportButtons from '../../components/ExportButtons';
import ReceptionsFilters from './receptions/ReceptionsFilters';
import {
  EvolutionView,
  FinancialView,
  ProducersView,
  SummaryView,
} from './receptions/ReceptionsViews';

const TABS: Array<{ id: ReceptionsTab; label: string; icon: string }> = [
  { id: 'summary', label: 'Resumen', icon: 'dashboard' },
  { id: 'producers', label: 'Productores', icon: 'agriculture' },
  { id: 'evolution', label: 'Evolución', icon: 'show_chart' },
  { id: 'financial', label: 'Financiero', icon: 'account_balance_wallet' },
];

function formatRangeLabel(data: ReceptionsReportData): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${data.range.label} · ${fmt(data.range.start)} – ${fmt(data.range.end)}`;
}

export default function ReceptionsReport() {
  const searchParams = useSearchParams();

  // Se inicializa una sola vez desde la URL; después la fuente de verdad es el estado.
  const [filters, setFilters] = useState<ReceptionsReportFilters>(() => filtersFromParams(searchParams));
  const [tab, setTab] = useState<ReceptionsTab>(() => tabFromParams(searchParams));
  const [options, setOptions] = useState<ReceptionsReportOptions | null>(null);
  const [data, setData] = useState<ReceptionsReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const printContentRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    getReceptionsReportOptions()
      .then((result) => {
        if (!cancelled) setOptions(result);
      })
      .catch((err) => console.error('[ReceptionsReport] No se pudieron cargar los filtros', err));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const current = ++requestId.current;
    setLoading(true);
    getReceptionsReport(filters)
      .then((result) => {
        if (current !== requestId.current) return; // llegó una respuesta más nueva
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (current !== requestId.current) return;
        console.error('[ReceptionsReport]', err);
        setError('No se pudo cargar el reporte de recepciones.');
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });
  }, [filters, refreshKey]);

  // Mantiene la URL sincronizada sin recargar ni apilar historial.
  useEffect(() => {
    const params = writeFiltersToParams(new URLSearchParams(window.location.search), filters, tab);
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, [filters, tab]);

  const patchFilters = useCallback((patch: Partial<ReceptionsReportFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleRangeChange = useCallback((range: RangeValue) => {
    // El rango reemplaza por completo a los anteriores (preset / temporada / fechas).
    setFilters((prev) => ({
      ...prev,
      preset: range.preset,
      seasonId: range.seasonId,
      startDate: range.startDate,
      endDate: range.endDate,
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters((prev) => ({
      preset: prev.preset,
      seasonId: prev.seasonId,
      startDate: prev.startDate,
      endDate: prev.endDate,
      compare: prev.compare,
      settlement: 'all',
      currency: 'all',
    }));
  }, []);

  const rangeValue: RangeValue = useMemo(
    () => ({
      preset: filters.preset,
      seasonId: filters.seasonId,
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
    [filters.preset, filters.seasonId, filters.startDate, filters.endDate]
  );

  const singleProducer = (filters.producerIds?.length ?? 0) === 1;
  const tabs = TABS.map((t) =>
    t.id === 'producers' && singleProducer ? { ...t, label: 'Productor' } : t
  );

  const empty = data ? data.summary.receptions === 0 : false;

  return (
    <div className="p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Recepciones</h2>
          <p className="mt-1 text-gray-600">
            {data ? formatRangeLabel(data) : 'Fruta recibida de productores'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
            Actualizar
          </button>
          {data && (
            <ExportButtons
              data={data}
              filename="reporte-recepciones"
              title="Reporte de recepciones"
              printContentRef={printContentRef}
              onExcelExport={() => exportReceptionsReportToExcel(data, 'reporte-recepciones')}
            />
          )}
        </div>
      </div>

      <div className="mb-6 space-y-4 rounded-xl border border-gray-200 bg-white p-4">
        <RangePresets value={rangeValue} onChange={handleRangeChange} />
        <div className="border-t border-gray-100 pt-4">
          <ReceptionsFilters
            filters={filters}
            options={options}
            onChange={patchFilters}
            onClear={clearFilters}
          />
        </div>
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-gray-200" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'border-[color:var(--dash-accent,#5A8A00)] text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <span className="material-symbols-outlined text-base">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      {error && !data ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 px-6 py-16 text-center">
          <span className="material-symbols-outlined mb-3 text-4xl text-amber-600">warning</span>
          <h3 className="text-lg font-medium text-gray-900">No se pudo cargar el reporte</h3>
          <p className="mt-1 text-gray-500">{error}</p>
        </div>
      ) : !data ? (
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-gray-200" />
            ))}
          </div>
          <div className="h-64 rounded-xl bg-gray-200" />
        </div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={loading}>
          {error && (
            <p className="mb-4 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>
          )}
          <div ref={printContentRef}>
            {empty ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
                <span className="material-symbols-outlined mb-3 text-4xl text-gray-400">inventory_2</span>
                <h3 className="text-lg font-medium text-gray-900">Sin recepciones con estos filtros</h3>
                <p className="mt-1 max-w-md text-sm text-gray-500">
                  Prueba con otro rango de fechas o quita algún filtro.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters({ ...EMPTY_RECEPTIONS_FILTERS, preset: 'last_30_days' })}
                  className="mt-4 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Ver últimos 30 días sin filtros
                </button>
              </div>
            ) : (
              <>
                {tab === 'summary' && <SummaryView data={data} filters={filters} />}
                {tab === 'producers' && <ProducersView data={data} filters={filters} />}
                {tab === 'evolution' && <EvolutionView data={data} filters={filters} />}
                {tab === 'financial' && <FinancialView data={data} filters={filters} />}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
