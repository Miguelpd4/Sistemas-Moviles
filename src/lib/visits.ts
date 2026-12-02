/**
 * Plan de redes: de qué red viene quien abre la web. Los enlaces de las bios llevan
 * `?utm_source=<red>`; la web lo lee una vez y lo apunta (`track_visit`). Funciones puras.
 */

export const VISIT_SOURCES = ['tiktok', 'instagram', 'linkedin', 'whatsapp', 'qr'] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number] | 'otro';

/** La red del `?utm_source=` de la dirección (o null si no hay). Las desconocidas cuentan como «otro». */
export function readUtmSource(search: string): VisitSource | null {
  const query = search.startsWith('?') ? search.slice(1) : search;
  for (const part of query.split('&')) {
    const [key, value = ''] = part.split('=');
    if (key !== 'utm_source') continue;
    let source: string;
    try {
      source = decodeURIComponent(value.replace(/\+/g, ' ')).trim().toLowerCase();
    } catch {
      return 'otro';
    }
    if (source === '') return null;
    return (VISIT_SOURCES as readonly string[]).includes(source) ? (source as VisitSource) : 'otro';
  }
  return null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** ¿Es un identificador de visitante válido (UUID v4)? */
export function isVisitorId(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** Un identificador al azar para este navegador (no es la cuenta ni la IP). */
export function newVisitorId(random: () => number = Math.random): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(random() * 16).toString(16)).join('');
  const variant = '89ab'.charAt(Math.floor(random() * 4));
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}
