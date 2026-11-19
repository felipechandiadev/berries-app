'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ReceptionsReportOptions } from '../../../../../../actions/receptionsReport';
import type {
  CurrencyFilter,
  ReceptionsReportFilters,
  SettlementFilter,
} from '../../../../lib/receptionsReport';

interface ReceptionsFiltersProps {
  filters: ReceptionsReportFilters;
  options: ReceptionsReportOptions | null;
  onChange: (patch: Partial<ReceptionsReportFilters>) => void;
  onClear: () => void;
}

interface MultiOption<T extends string | number> {
  id: T;
  name: string;
}

function MultiSelect<T extends string | number>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: MultiOption<T>[];
  selected: T[];
  onChange: (next: T[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const visible = options.filter((o) => o.name.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (id: T) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm ${
          selected.length > 0
            ? 'border-[color:var(--dash-accent,#5A8A00)] bg-[color:var(--dash-soft,#F0F2EA)] text-gray-900'
            : 'border-gray-300 bg-white text-gray-700'
        }`}
      >
        {label}
        {selected.length > 0 && (
          <span className="rounded-full bg-[color:var(--dash-ink,#1A1C18)] px-1.5 text-xs text-white">
            {selected.length}
          </span>
        )}
        <span className="material-symbols-outlined text-base">expand_more</span>
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-64 rounded-lg border border-gray-200 bg-white p-2 shadow-lg">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Buscar ${label.toLowerCase()}…`}
            className="mb-2 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          />
          <div className="max-h-56 overflow-y-auto">
            {visible.length === 0 && (
              <p className="px-2 py-3 text-center text-sm text-gray-500">Sin resultados</p>
            )}
            {visible.map((o) => (
              <label
                key={String(o.id)}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(o.id)}
                  onChange={() => toggle(o.id)}
                />
                <span className="truncate">{o.name}</span>
              </label>
            ))}
          </div>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-2 w-full rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              Quitar selección
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SegmentedSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; name: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-gray-700">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

const SETTLEMENT_OPTIONS: Array<{ id: SettlementFilter; name: string }> = [
  { id: 'all', name: 'Todas' },
  { id: 'pending', name: 'Pendientes de liquidar' },
  { id: 'settled', name: 'Liquidadas' },
];

const CURRENCY_OPTIONS: Array<{ id: CurrencyFilter; name: string }> = [
  { id: 'all', name: 'Todas' },
  { id: 'CLP', name: 'CLP' },
  { id: 'USD', name: 'USD' },
];

export default function ReceptionsFilters({
  filters,
  options,
  onChange,
  onClear,
}: ReceptionsFiltersProps) {
  const [searchText, setSearchText] = useState(filters.search ?? '');

  // Debounce de la búsqueda para no consultar en cada tecla.
  useEffect(() => {
    if ((filters.search ?? '') === searchText) return;
    const t = setTimeout(() => onChange({ search: searchText.trim() || undefined }), 350);
    return () => clearTimeout(t);
  }, [searchText, filters.search, onChange]);

  // Si el filtro se limpia desde afuera, refleja el texto vacío.
  useEffect(() => {
    if (!filters.search) setSearchText('');
  }, [filters.search]);

  const producers = options?.producers ?? [];
  const varieties = options?.varieties ?? [];
  const formats = options?.formats ?? [];

  const chips: Array<{ key: string; label: string; remove: () => void }> = [];
  filters.producerIds?.forEach((id) =>
    chips.push({
      key: `p-${id}`,
      label: producers.find((p) => p.id === id)?.name ?? 'Productor',
      remove: () => onChange({ producerIds: filters.producerIds!.filter((x) => x !== id) }),
    })
  );
  filters.varietyIds?.forEach((id) =>
    chips.push({
      key: `v-${id}`,
      label: varieties.find((v) => v.id === id)?.name ?? 'Variedad',
      remove: () => onChange({ varietyIds: filters.varietyIds!.filter((x) => x !== id) }),
    })
  );
  filters.formatIds?.forEach((id) =>
    chips.push({
      key: `f-${id}`,
      label: formats.find((f) => f.id === id)?.name ?? 'Formato',
      remove: () => onChange({ formatIds: filters.formatIds!.filter((x) => x !== id) }),
    })
  );
  if (filters.settlement && filters.settlement !== 'all') {
    chips.push({
      key: 'settlement',
      label: SETTLEMENT_OPTIONS.find((o) => o.id === filters.settlement)?.name ?? '',
      remove: () => onChange({ settlement: 'all' }),
    });
  }
  if (filters.currency && filters.currency !== 'all') {
    chips.push({
      key: 'currency',
      label: `Moneda ${filters.currency}`,
      remove: () => onChange({ currency: 'all' }),
    });
  }
  if (filters.minImpurityPercent) {
    chips.push({
      key: 'impurity',
      label: `Impureza ≥ ${filters.minImpurityPercent}%`,
      remove: () => onChange({ minImpurityPercent: undefined }),
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <span className="material-symbols-outlined pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-base text-gray-400">
            search
          </span>
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Folio, guía o productor"
            className="w-56 rounded-md border border-gray-300 py-1.5 pl-8 pr-3 text-sm"
          />
        </div>

        <MultiSelect
          label="Productor"
          options={producers}
          selected={filters.producerIds ?? []}
          onChange={(producerIds) => onChange({ producerIds })}
        />
        <MultiSelect
          label="Variedad"
          options={varieties}
          selected={filters.varietyIds ?? []}
          onChange={(varietyIds) => onChange({ varietyIds })}
        />
        <MultiSelect
          label="Formato"
          options={formats}
          selected={filters.formatIds ?? []}
          onChange={(formatIds) => onChange({ formatIds })}
        />

        <SegmentedSelect
          label="Liquidación"
          value={filters.settlement ?? 'all'}
          options={SETTLEMENT_OPTIONS}
          onChange={(settlement) => onChange({ settlement })}
        />
        <SegmentedSelect
          label="Moneda"
          value={filters.currency ?? 'all'}
          options={CURRENCY_OPTIONS}
          onChange={(currency) => onChange({ currency })}
        />

        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
          <span className="text-xs font-medium text-gray-500">Impureza ≥</span>
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={filters.minImpurityPercent ?? ''}
            onChange={(e) => {
              const n = e.target.value === '' ? undefined : Number(e.target.value);
              onChange({ minImpurityPercent: n && n > 0 ? n : undefined });
            }}
            className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          />
          <span className="text-xs text-gray-500">%</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={Boolean(filters.compare)}
            onChange={(e) => onChange({ compare: e.target.checked })}
          />
          Comparar con período anterior
        </label>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex items-center gap-1 rounded-full bg-[color:var(--dash-soft,#F0F2EA)] py-1 pl-3 pr-1.5 text-xs font-medium text-gray-800"
            >
              {c.label}
              <button
                type="button"
                onClick={c.remove}
                aria-label={`Quitar filtro ${c.label}`}
                className="rounded-full p-0.5 hover:bg-gray-200"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-gray-600 underline hover:text-gray-900"
          >
            Limpiar filtros
          </button>
        </div>
      )}
    </div>
  );
}
