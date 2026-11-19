'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import KPICard from '../../../components/KPICard';
import ChartContainer from '../../../components/ChartContainer';
import type {
  ReceptionsGroupRow,
  ReceptionsListItem,
  ReceptionsReportData,
  ReceptionsReportFilters,
} from '../../../../lib/receptionsReport';
import {
  formatClp,
  formatDateTime,
  formatInt,
  formatKg,
  formatPercent,
  formatUsd,
} from './format';

const PALETTE = ['#5A8A00', '#2F6F9F', '#C9822B', '#8A4F9E', '#B23A48', '#3E8E7E', '#7A7F3A', '#555B6E'];

interface ViewProps {
  data: ReceptionsReportData;
  filters: ReceptionsReportFilters;
}

// ---------- Piezas compartidas ----------

function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="border-b border-gray-200 px-5 py-4">
        <h3 className="text-lg font-medium text-gray-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <span className="material-symbols-outlined text-base">warning</span>
      <div>{children}</div>
    </div>
  );
}

const th = 'px-4 py-3 text-xs font-medium uppercase text-gray-500';

function GroupTable({
  rows,
  nameHeader,
  showSubtitle,
  highlightPending,
}: {
  rows: ReceptionsGroupRow[];
  nameHeader: string;
  showSubtitle?: boolean;
  highlightPending?: boolean;
}) {
  if (rows.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-gray-500">Sin datos para mostrar.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className={`${th} text-left`}>{nameHeader}</th>
            <th className={`${th} text-right`}>Recepc.</th>
            <th className={`${th} text-right`}>Kg netos</th>
            <th className={`${th} text-right`}>% total</th>
            <th className={`${th} text-right`}>Bandejas</th>
            <th className={`${th} text-right`}>Merma</th>
            <th className={`${th} text-right`}>Precio/kg</th>
            <th className={`${th} text-right`}>Total</th>
            <th className={`${th} text-right`}>Pendiente</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 text-sm">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <div className="font-medium text-gray-900">{r.name}</div>
                {showSubtitle && r.subtitle && <div className="text-xs text-gray-500">{r.subtitle}</div>}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{formatInt(r.receptions)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatKg(r.netKg)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatPercent(r.sharePercent)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatInt(r.trays)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatPercent(r.mermaPercent)}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {r.avgPricePerKgClp > 0 ? formatClp(r.avgPricePerKgClp) : '—'}
              </td>
              <td className="px-4 py-3 text-right font-medium tabular-nums">{formatClp(r.totalClp)}</td>
              <td
                className={`px-4 py-3 text-right tabular-nums ${
                  highlightPending && r.pendingClp > 0 ? 'font-semibold text-amber-700' : ''
                }`}
              >
                {formatClp(r.pendingClp)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReceptionsTable({ rows, truncated }: { rows: ReceptionsListItem[]; truncated: boolean }) {
  if (rows.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-gray-500">Sin recepciones.</p>;
  }
  return (
    <>
      <div className="max-h-[480px] overflow-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="sticky top-0 bg-gray-50">
            <tr>
              <th className={`${th} text-left`}>Folio</th>
              <th className={`${th} text-left`}>Fecha</th>
              <th className={`${th} text-left`}>Productor</th>
              <th className={`${th} text-left`}>Guía</th>
              <th className={`${th} text-left`}>Variedades</th>
              <th className={`${th} text-right`}>Bandejas</th>
              <th className={`${th} text-right`}>Kg netos</th>
              <th className={`${th} text-right`}>Merma</th>
              <th className={`${th} text-right`}>Total</th>
              <th className={`${th} text-center`}>Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 tabular-nums">{r.folio ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatDateTime(r.createdAt)}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{r.producerName}</td>
                <td className="px-4 py-3">{r.guideNumber || '—'}</td>
                <td className="px-4 py-3">{r.varieties.join(', ')}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatInt(r.trays)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatKg(r.netKg)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatPercent(r.mermaPercent)}</td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">
                  {formatClp(r.totalClp)}
                  {r.currencies.includes('USD') && <span className="ml-1 text-xs text-gray-500">(USD)</span>}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.isSettled ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {r.isSettled ? 'Liquidada' : 'Pendiente'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {truncated && (
        <p className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
          Se muestran las {rows.length} recepciones más recientes. Acota el rango o usa filtros para ver el resto;
          la exportación a Excel tiene el mismo límite.
        </p>
      )}
    </>
  );
}

function StackedVarietyChart({
  data,
  title,
  metric,
}: {
  data: ReceptionsReportData;
  title: string;
  metric: 'kg' | 'clp';
}) {
  const granularityLabel = { day: 'por día', week: 'por semana', month: 'por mes' }[data.granularity];
  const hasData = data.series.some((p) => p.netKg > 0);

  if (!hasData) {
    return (
      <Panel title={title} subtitle={granularityLabel}>
        <p className="px-5 py-10 text-center text-sm text-gray-500">Sin recepciones en el período.</p>
      </Panel>
    );
  }

  const chartData =
    metric === 'kg'
      ? data.series.map((p) => ({ label: p.label, ...p.byVariety }))
      : data.series.map((p) => ({ label: p.label, 'Monto CLP': p.totalClp }));

  return (
    <Panel title={title} subtitle={granularityLabel}>
      <div className="h-72 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis
              tick={{ fontSize: 12 }}
              tickFormatter={(v: number) =>
                metric === 'kg' ? v.toLocaleString('es-CL') : `$${(v / 1_000_000).toLocaleString('es-CL', { maximumFractionDigits: 1 })}M`
              }
            />
            <Tooltip
              formatter={(value: unknown) =>
                metric === 'kg' ? formatKg(Number(value)) : formatClp(Number(value))
              }
            />
            {metric === 'kg' ? (
              <>
                <Legend />
                {data.varietyNames.map((name, i) => (
                  <Bar key={name} dataKey={name} stackId="kg" fill={PALETTE[i % PALETTE.length]} />
                ))}
              </>
            ) : (
              <Bar dataKey="Monto CLP" fill={PALETTE[1]} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

// ---------- Vista: Resumen ----------

export function SummaryView({ data, filters }: ViewProps) {
  const s = data.summary;
  const c = data.comparison;
  const singleVariety = (filters.varietyIds?.length ?? 0) === 1;

  return (
    <>
      {s.unpricedReceptions > 0 && (
        <Alert>
          {s.unpricedReceptions} recepción(es) tienen packs sin precio: cuentan en kg pero no en el precio
          promedio ni en el monto a pagar.
        </Alert>
      )}
      {s.usdPacksWithoutRate > 0 && (
        <Alert>
          {s.usdPacksWithoutRate} pack(s) en USD no tienen tipo de cambio y no están incluidos en los montos
          en CLP.
        </Alert>
      )}

      <KpiGrid>
        <KPICard title="Recepciones" value={formatInt(s.receptions)} icon="inventory_2" trend={c?.receptions ?? undefined} />
        <KPICard
          title="Kg netos"
          value={formatKg(s.netKg)}
          icon="scale"
          subtitle={`Brutos: ${formatKg(s.grossKg)}`}
          trend={c?.netKg ?? undefined}
        />
        <KPICard
          title="Merma por impurezas"
          value={formatPercent(s.mermaPercent)}
          icon="filter_alt"
          subtitle={`${formatKg(s.impurityKg)} descontados`}
        />
        <KPICard title="Bandejas" value={formatInt(s.trays)} icon="grid_view" trend={c?.trays ?? undefined} />
        <KPICard
          title="Monto a pagar"
          value={formatClp(s.totalClp)}
          icon="payments"
          subtitle={s.totalNativeUsd > 0 ? `Incluye ${formatUsd(s.totalNativeUsd)} en USD` : undefined}
          trend={c?.totalClp ?? undefined}
        />
        <KPICard
          title="Precio promedio / kg"
          value={s.avgPricePerKgClp > 0 ? formatClp(s.avgPricePerKgClp) : '—'}
          icon="sell"
          subtitle="Ponderado por kg"
        />
        <KPICard
          title="Pendiente de liquidar"
          value={formatClp(s.pendingClp)}
          icon="hourglass_top"
          subtitle={`${s.pendingReceptions} recepción(es)`}
        />
        <KPICard
          title="Liquidado"
          value={formatClp(s.settledClp)}
          icon="task_alt"
          subtitle={`${s.settledReceptions} recepción(es)`}
        />
      </KpiGrid>

      <div className="mb-8 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <StackedVarietyChart data={data} title="Kg netos recibidos" metric="kg" />
        {!singleVariety && (
          <ChartContainer
            title="Kg netos por variedad"
            data={data.byVariety.map((v) => ({ name: v.name, value: v.netKg }))}
            type="bar"
            dataKey="value"
            nameKey="name"
          />
        )}
      </div>

      <Panel title="Detalle de recepciones" subtitle={`${data.receptions.length} mostradas`}>
        <ReceptionsTable rows={data.receptions} truncated={data.receptionsTruncated} />
      </Panel>
    </>
  );
}

// ---------- Vista: Productores ----------

export function ProducersView({ data, filters }: ViewProps) {
  const s = data.summary;
  const singleProducer = (filters.producerIds?.length ?? 0) === 1;

  if (singleProducer) {
    const name = data.byProducer[0]?.name ?? 'Productor';
    return (
      <>
        <KpiGrid>
          <KPICard title="Recepciones" value={formatInt(s.receptions)} icon="inventory_2" />
          <KPICard title="Kg netos" value={formatKg(s.netKg)} icon="scale" />
          <KPICard title="Merma por impurezas" value={formatPercent(s.mermaPercent)} icon="filter_alt" />
          <KPICard
            title="Pendiente de liquidar"
            value={formatClp(s.pendingClp)}
            icon="hourglass_top"
            subtitle={`Total: ${formatClp(s.totalClp)}`}
          />
        </KpiGrid>
        <div className="space-y-6">
          <Panel title={`${name}: por variedad`}>
            <GroupTable rows={data.byVariety} nameHeader="Variedad" />
          </Panel>
          <Panel title={`${name}: por formato`}>
            <GroupTable rows={data.byFormat} nameHeader="Formato" />
          </Panel>
        </div>
      </>
    );
  }

  const avgKgPerReception = s.receptions > 0 ? s.netKg / s.receptions : 0;

  return (
    <>
      <KpiGrid>
        <KPICard title="Productores activos" value={formatInt(data.byProducer.length)} icon="agriculture" />
        <KPICard
          title="Mayor productor"
          value={data.concentration.top1Name ?? '—'}
          icon="emoji_events"
          subtitle={`${formatPercent(data.concentration.top1Percent)} de los kg`}
        />
        <KPICard
          title="Concentración Top 5"
          value={formatPercent(data.concentration.top5Percent)}
          icon="donut_small"
          subtitle="Kg netos de los 5 mayores"
        />
        <KPICard title="Kg promedio por recepción" value={formatKg(avgKgPerReception)} icon="scale" />
      </KpiGrid>

      <Panel title="Ranking de productores" subtitle="Ordenado por kg netos">
        <GroupTable rows={data.byProducer} nameHeader="Productor" showSubtitle highlightPending />
      </Panel>
    </>
  );
}

// ---------- Vista: Evolución ----------

export function EvolutionView({ data }: ViewProps) {
  const s = data.summary;
  const startDay = new Date(data.range.start).toDateString();
  const endDay = new Date(data.range.end).toDateString();
  const singleDay = startDay === endDay;

  return (
    <>
      <KpiGrid>
        <KPICard title="Kg netos del período" value={formatKg(s.netKg)} icon="scale" trend={data.comparison?.netKg ?? undefined} />
        <KPICard title="Promedio diario" value={formatKg(data.avgNetKgPerDay)} icon="calendar_view_day" subtitle="Sobre días transcurridos" />
        <KPICard
          title="Recepciones por día"
          value={data.avgReceptionsPerDay.toLocaleString('es-CL', { maximumFractionDigits: 1 })}
          icon="inventory_2"
        />
        <KPICard
          title="Punto más alto"
          value={data.peak ? formatKg(data.peak.netKg) : '—'}
          icon="trending_up"
          subtitle={data.peak ? data.peak.label : 'Sin recepciones'}
        />
      </KpiGrid>

      {singleDay ? (
        <Panel title="Recepciones del día" subtitle="Con un solo día no hay serie temporal que graficar">
          <ReceptionsTable rows={data.receptions} truncated={data.receptionsTruncated} />
        </Panel>
      ) : (
        <div className="space-y-6">
          <StackedVarietyChart data={data} title="Kg netos por variedad" metric="kg" />
          <StackedVarietyChart data={data} title="Monto a pagar (CLP)" metric="clp" />
        </div>
      )}
    </>
  );
}

// ---------- Vista: Financiero ----------

export function FinancialView({ data, filters }: ViewProps) {
  const s = data.summary;
  const onlyPending = filters.settlement === 'pending';
  const usdFirst = filters.currency === 'USD';

  const totalCards = usdFirst
    ? [
        <KPICard key="usd" title="Total en USD" value={formatUsd(s.totalNativeUsd)} icon="payments" />,
        <KPICard key="clp" title="Equivalente en CLP" value={formatClp(s.totalClp)} icon="currency_exchange" />,
      ]
    : [
        <KPICard key="clp" title="Total a pagar (CLP)" value={formatClp(s.totalClp)} icon="payments" trend={data.comparison?.totalClp ?? undefined} />,
        <KPICard key="usd" title="De los cuales en USD" value={formatUsd(s.totalNativeUsd)} icon="currency_exchange" subtitle={`CLP nativo: ${formatClp(s.totalNativeClp)}`} />,
      ];

  const pendingTotal = data.aging.reduce((sum, a) => sum + a.amountClp, 0);

  return (
    <>
      {s.usdPacksWithoutRate > 0 && (
        <Alert>
          {s.usdPacksWithoutRate} pack(s) en USD no tienen tipo de cambio y no suman al total en CLP.
        </Alert>
      )}

      <KpiGrid>
        {totalCards}
        <KPICard
          title="Pendiente de liquidar"
          value={formatClp(s.pendingClp)}
          icon="hourglass_top"
          subtitle={`${s.pendingReceptions} recepción(es)`}
        />
        {onlyPending ? (
          <KPICard title="Sin precio" value={formatInt(s.unpricedReceptions)} icon="money_off" subtitle="Recepciones por revisar" />
        ) : (
          <KPICard
            title="Liquidado"
            value={formatClp(s.settledClp)}
            icon="task_alt"
            subtitle={`${s.settledReceptions} recepción(es)`}
          />
        )}
      </KpiGrid>

      <div className="space-y-6">
        <Panel title="Antigüedad de lo pendiente" subtitle="Días desde la recepción, solo recepciones sin liquidar">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className={`${th} text-left`}>Antigüedad</th>
                  <th className={`${th} text-right`}>Recepciones</th>
                  <th className={`${th} text-right`}>Monto pendiente</th>
                  <th className={`${th} text-right`}>% del pendiente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {data.aging.map((a) => (
                  <tr key={a.id} className={a.id === 'd31_plus' && a.amountClp > 0 ? 'bg-amber-50' : ''}>
                    <td className="px-4 py-3 font-medium text-gray-900">{a.label}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatInt(a.receptions)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatClp(a.amountClp)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {pendingTotal > 0 ? formatPercent((a.amountClp / pendingTotal) * 100) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Pendiente por productor" subtitle="Ordenado por monto pendiente">
          <GroupTable rows={data.pendingByProducer} nameHeader="Productor" showSubtitle highlightPending />
        </Panel>
      </div>
    </>
  );
}
