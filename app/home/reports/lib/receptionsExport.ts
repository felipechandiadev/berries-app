import * as XLSX from 'xlsx';
import type { ReceptionsGroupRow, ReceptionsReportData } from './receptionsReport';

function groupSheet(rows: ReceptionsGroupRow[], nameHeader: string) {
  return rows.map((r) => ({
    [nameHeader]: r.name,
    'Unidad productiva': r.subtitle ?? '',
    Recepciones: r.receptions,
    'Kg netos': r.netKg,
    '% del total': r.sharePercent,
    Bandejas: r.trays,
    'Merma %': r.mermaPercent,
    'Precio prom. CLP/kg': r.avgPricePerKgClp,
    'Total CLP': r.totalClp,
    'Pendiente CLP': r.pendingClp,
  }));
}

/** Excel con una hoja por sección del reporte, respetando los filtros aplicados. */
export function exportReceptionsReportToExcel(data: ReceptionsReportData, filename: string) {
  const wb = XLSX.utils.book_new();
  const s = data.summary;

  const summaryRows: Array<[string, string | number]> = [
    ['Período', data.range.label],
    ['Recepciones', s.receptions],
    ['Kg netos', s.netKg],
    ['Kg brutos', s.grossKg],
    ['Bandejas', s.trays],
    ['Kg descontados por impurezas', s.impurityKg],
    ['Merma ponderada %', s.mermaPercent],
    ['Monto total CLP (USD convertido)', s.totalClp],
    ['Monto nativo CLP', s.totalNativeClp],
    ['Monto nativo USD', s.totalNativeUsd],
    ['Precio promedio CLP/kg', s.avgPricePerKgClp],
    ['Pendiente de liquidar CLP', s.pendingClp],
    ['Liquidado CLP', s.settledClp],
    ['Recepciones pendientes', s.pendingReceptions],
    ['Recepciones sin precio', s.unpricedReceptions],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Indicador', 'Valor'], ...summaryRows]), 'Resumen');

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(groupSheet(data.byProducer, 'Productor')),
    'Productores'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(groupSheet(data.byVariety, 'Variedad')),
    'Variedades'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(groupSheet(data.byFormat, 'Formato')),
    'Formatos'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      data.series.map((p) => ({
        Período: p.label,
        Recepciones: p.receptions,
        'Kg netos': p.netKg,
        'Total CLP': p.totalClp,
        ...p.byVariety,
      }))
    ),
    'Evolución'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      data.aging.map((a) => ({
        Antigüedad: a.label,
        Recepciones: a.receptions,
        'Monto pendiente CLP': a.amountClp,
      }))
    ),
    'Antigüedad pendiente'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      data.receptions.map((r) => ({
        Folio: r.folio ?? '',
        Fecha: new Date(r.createdAt).toLocaleString('es-CL'),
        Productor: r.producerName,
        Guía: r.guideNumber ?? '',
        Variedades: r.varieties.join(', '),
        Bandejas: r.trays,
        'Kg brutos': r.grossKg,
        'Kg netos': r.netKg,
        'Merma %': r.mermaPercent,
        'Total CLP': r.totalClp,
        Monedas: r.currencies.join('/'),
        Liquidada: r.isSettled ? 'Sí' : 'No',
      }))
    ),
    'Recepciones'
  );

  XLSX.writeFile(wb, `${filename}.xlsx`);
}
