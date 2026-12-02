"use client";

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import type { ReceptionsGridTotals } from '@/app/actions/receptions';

type Preset = 'today' | 'yesterday' | 'week' | 'month';

const PRESETS: Array<{ id: Preset; label: string }> = [
  { id: 'today', label: 'Hoy' },
  { id: 'yesterday', label: 'Ayer' },
  { id: 'week', label: 'Esta semana' },
  { id: 'month', label: 'Último mes' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};

function resolvePreset(preset: Preset, now = new Date()): { from: string; to: string } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (preset) {
    case 'today':
      return { from: toKey(today), to: toKey(today) };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { from: toKey(y), to: toKey(y) };
    }
    case 'week': {
      // La semana empieza el lunes.
      const offset = (today.getDay() + 6) % 7;
      return { from: toKey(addDays(today, -offset)), to: toKey(today) };
    }
    case 'month':
      return { from: toKey(addDays(today, -29)), to: toKey(today) };
  }
}

const num = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

interface Props {
  dateFrom?: string;
  dateTo?: string;
  totals?: ReceptionsGridTotals;
}

export default function ReceptionsDateBar({ dateFrom, dateTo, totals }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const apply = (from: string, to: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (from) params.set('dateFrom', from); else params.delete('dateFrom');
    if (to) params.set('dateTo', to); else params.delete('dateTo');
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  };

  const activePreset = PRESETS.find((p) => {
    const r = resolvePreset(p.id);
    return r.from === dateFrom && r.to === dateTo;
  })?.id;

  const hasRange = Boolean(dateFrom || dateTo);

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm transition-colors ${
      active ? 'border-green-700 bg-green-700 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
    }`;

  const stats = totals
    ? [
        { label: 'Recepciones', value: num.format(totals.receptions) },
        { label: 'Bandejas', value: num.format(totals.totalTrays) },
        { label: 'Kg brutos', value: num.format(totals.grossWeightKg) },
        { label: 'Kg netos', value: num.format(totals.netWeightKg) },
        { label: 'Total CLP', value: clp.format(totals.totalCLP) },
      ]
    : [];

  return (
    <div className="mb-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={chip(activePreset === p.id)}
            onClick={() => {
              const r = resolvePreset(p.id);
              apply(r.from, r.to);
            }}
          >
            {p.label}
          </button>
        ))}
        <span className="ml-2 text-sm text-gray-500">Personalizado:</span>
        <input
          type="date"
          aria-label="Desde"
          className="rounded border border-gray-300 px-2 py-1 text-sm"
          value={dateFrom || ''}
          max={dateTo || undefined}
          onChange={(e) => apply(e.target.value, dateTo || '')}
        />
        <input
          type="date"
          aria-label="Hasta"
          className="rounded border border-gray-300 px-2 py-1 text-sm"
          value={dateTo || ''}
          min={dateFrom || undefined}
          onChange={(e) => apply(dateFrom || '', e.target.value)}
        />
        {hasRange && (
          <button type="button" className={chip(false)} onClick={() => apply('', '')}>
            Limpiar
          </button>
        )}
      </div>

      {stats.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg border border-gray-200 bg-white px-3 py-2">
              <div className="text-xs text-gray-500">{s.label}</div>
              <div className="text-base font-semibold text-gray-900">{s.value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
