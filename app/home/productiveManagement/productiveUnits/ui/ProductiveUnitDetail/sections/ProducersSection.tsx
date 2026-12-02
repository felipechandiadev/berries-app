'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SectionProps } from '../types';
import AutoComplete from '@/app/baseComponents/AutoComplete/AutoComplete';
import { Button } from '@/app/baseComponents/Button/Button';
import { useAlert } from '@/app/state/hooks/useAlert';
import { usePermissions } from '@/app/state/hooks/usePermissions';
import { getProducersSimpleListWithLabel } from '@/app/actions/producers';
import { addProducerToUnit, removeProducerFromUnit } from '@/app/actions/productiveUnits';

interface ProducerOption {
  id: string;
  label: string;
  productiveUnitId?: string;
  productiveUnitName?: string;
}

export const ProducersSection: React.FC<SectionProps> = ({ data, onRefresh }) => {
  const { success, error: showError } = useAlert();
  const { has } = usePermissions();
  const canEdit = has('PRODUCTIVE_UNITS_UPDATE');

  const [adding, setAdding] = useState(false);
  const [options, setOptions] = useState<ProducerOption[]>([]);
  const [selected, setSelected] = useState<ProducerOption | null>(null);
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    if (!adding) return;
    let active = true;
    getProducersSimpleListWithLabel().then((list) => {
      if (active) setOptions(list);
    });
    return () => {
      active = false;
    };
  }, [adding]);

  // Productores que aún no están en esta unidad; el label avisa si hoy están en otra.
  const availableOptions = useMemo(
    () =>
      options
        .filter((o) => o.productiveUnitId !== data.unit.id)
        .map((o) => ({
          ...o,
          label: o.productiveUnitName ? `${o.label} (hoy en: ${o.productiveUnitName})` : o.label,
        })),
    [options, data.unit.id]
  );

  const closeAdd = () => {
    setAdding(false);
    setSelected(null);
  };

  const handleAdd = async () => {
    if (!selected || busy) return;

    if (selected.productiveUnitName) {
      const ok = window.confirm(
        `${selected.label.split(' (hoy en:')[0]} hoy pertenece a "${selected.productiveUnitName}". ` +
          `¿Moverlo a "${data.unit.name}"?`
      );
      if (!ok) return;
    }

    setBusy(true);
    try {
      const result = await addProducerToUnit(data.unit.id, selected.id);
      if (result.success) {
        success(result.message || 'Productor agregado a la unidad');
        closeAdd();
        onRefresh?.();
      } else {
        showError(result.error || 'No se pudo agregar el productor');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (producerId: string, name: string) => {
    if (removingId) return;
    const ok = window.confirm(
      `¿Quitar a "${name}" de "${data.unit.name}"?\n\n` +
        'El productor no se elimina, pero sus recepciones, anticipos y liquidaciones ' +
        'dejarán de aparecer en esta unidad.'
    );
    if (!ok) return;

    setRemovingId(producerId);
    try {
      const result = await removeProducerFromUnit(data.unit.id, producerId);
      if (result.success) {
        success(result.message || 'Productor quitado de la unidad');
        onRefresh?.();
      } else {
        showError(result.error || 'No se pudo quitar el productor');
      }
    } finally {
      setRemovingId(null);
    }
  };

  const th = 'px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider';

  return (
    <div className="h-full overflow-auto">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-medium">Productores</h3>
        {canEdit && !adding ? (
          <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
            Agregar productor
          </Button>
        ) : null}
      </div>

      {canEdit && adding ? (
        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <div className="min-w-[280px] flex-1">
            <AutoComplete<ProducerOption>
              label="Productor"
              placeholder="Busca por nombre o RUT"
              options={availableOptions}
              value={selected}
              onChange={setSelected}
              data-test-id="unit-add-producer-select"
            />
          </div>
          <Button variant="primary" size="sm" onClick={handleAdd} disabled={!selected || busy}>
            {busy ? 'Agregando...' : 'Agregar'}
          </Button>
          <Button variant="outlined" size="sm" onClick={closeAdd} disabled={busy}>
            Cancelar
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead>
            <tr>
              <th scope="col" className={th}>Nombre</th>
              <th scope="col" className={th}>RUT</th>
              <th scope="col" className={th}>Correo</th>
              <th scope="col" className={th}>Teléfono</th>
              {canEdit ? <th scope="col" className={th}></th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {data.producers.length > 0 ? (
              data.producers.map((producer) => (
                <tr key={producer.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {producer.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {producer.dni}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {producer.mail || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {producer.phone || '-'}
                  </td>
                  {canEdit ? (
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <button
                        type="button"
                        onClick={() => handleRemove(producer.id, producer.name)}
                        disabled={removingId === producer.id}
                        className="text-red-600 hover:text-red-800 disabled:opacity-50"
                      >
                        {removingId === producer.id ? 'Quitando...' : 'Quitar'}
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={canEdit ? 5 : 4} className="px-6 py-4 text-center text-sm text-gray-500">
                  No hay productores asociados a esta unidad
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
