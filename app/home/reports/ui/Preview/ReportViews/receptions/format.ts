export function formatClp(value: number): string {
  return `$${Math.round(value).toLocaleString('es-CL')}`;
}

export function formatUsd(value: number): string {
  return `US$${value.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`;
}

export function formatKg(value: number): string {
  return `${value.toLocaleString('es-CL', { maximumFractionDigits: 1 })} kg`;
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString('es-CL', { maximumFractionDigits: 1 })}%`;
}

export function formatInt(value: number): string {
  return Math.round(value).toLocaleString('es-CL');
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
