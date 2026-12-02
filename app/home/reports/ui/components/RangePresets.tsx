'use client';

import React, { useEffect, useState } from 'react';
import { getSeasonsSimpleList } from '../../../../actions/seasons';
import { RANGE_PRESETS, RangePreset } from '../../lib/dateRange';

export interface RangeValue {
  preset?: RangePreset;
  seasonId?: string;
  startDate?: string;
  endDate?: string;
}

interface RangePresetsProps {
  value: RangeValue;
  onChange: (value: RangeValue) => void;
}

interface SeasonOption {
  id: string;
  name: string;
}

const chipBase = 'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors';
const chipActive =
  'border-[color:var(--dash-ink,#1A1C18)] bg-[color:var(--dash-ink,#1A1C18)] text-white';
const chipIdle =
  'border-gray-300 bg-white text-gray-700 hover:border-[color:var(--dash-accent,#5A8A00)]';

/**
 * Selector de rango reutilizable: atajos (hoy, esta semana, último mes...),
 * temporada y rango personalizado.
 */
export default function RangePresets({ value, onChange }: RangePresetsProps) {
  const [seasons, setSeasons] = useState<SeasonOption[]>([]);
  const isCustom = !value.preset && !value.seasonId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await getSeasonsSimpleList();
        if (!cancelled && result.success && result.data) {
          setSeasons(result.data.map((s: { id: string; name: string }) => ({ id: s.id, name: s.name })));
        }
      } catch (error) {
        console.error('[RangePresets] No se pudieron cargar las temporadas', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Rango de fechas">
        {RANGE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={value.preset === p.id}
            onClick={() => onChange({ preset: p.id })}
            className={`${chipBase} ${value.preset === p.id ? chipActive : chipIdle}`}
          >
            {p.label}
          </button>
        ))}

        {seasons.length > 0 && (
          <select
            aria-label="Temporada"
            value={value.seasonId ?? ''}
            onChange={(e) => {
              const seasonId = e.target.value;
              if (seasonId) onChange({ seasonId });
            }}
            className={`${chipBase} ${value.seasonId ? chipActive : chipIdle} pr-7`}
          >
            <option value="">Temporada…</option>
            {seasons.map((s) => (
              <option key={s.id} value={s.id} className="text-gray-900">
                {s.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          aria-pressed={isCustom}
          onClick={() => {
            if (isCustom) return;
            const today = new Date();
            const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            onChange({ startDate: key, endDate: key });
          }}
          className={`${chipBase} ${isCustom ? chipActive : chipIdle}`}
        >
          Personalizado
        </button>
      </div>

      {isCustom && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-gray-700">
            <span className="mb-1 block text-xs font-medium text-gray-500">Desde</span>
            <input
              type="date"
              value={value.startDate ?? ''}
              max={value.endDate || undefined}
              onChange={(e) => onChange({ startDate: e.target.value, endDate: value.endDate })}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
          </label>
          <label className="text-sm text-gray-700">
            <span className="mb-1 block text-xs font-medium text-gray-500">Hasta</span>
            <input
              type="date"
              value={value.endDate ?? ''}
              min={value.startDate || undefined}
              onChange={(e) => onChange({ startDate: value.startDate, endDate: e.target.value })}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
          </label>
        </div>
      )}
    </div>
  );
}
