/**
 * Utilitários de formatação compartilhados pelas telas do console.
 * Tudo em pt-BR para manter consistência com a interface.
 */

const countryNames = new Intl.DisplayNames(['pt-BR'], { type: 'region' });

/** Números compactos: 9, 1,2 mil, 3,4 mi. */
export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/** Duração legível: 45s, 12m 30s, 3h 05m. */
export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0s';

  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;

  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${rest}s`;
  return `${rest}s`;
}

/** Converte código ISO do país ("BR") no nome em português ("Brasil"). */
export function formatCountry(code?: string): string {
  if (!code) return 'Desconhecido';
  try {
    return countryNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Data e hora curtas no padrão brasileiro. */
export function formatDateTime(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
