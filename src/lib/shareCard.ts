import { formatDuration, formatKm } from './format';
import { joinNames } from './ranking';

/**
 * Tarjeta del viaje para compartir (#78): una imagen vertical (9:16, como las historias) con lo
 * mejor del viaje. Esta función decide qué sale y con qué texto; la imagen la dibuja TripShareCard.
 */

export type ShareCardInput = {
  destinationName: string | null;
  carName: string;
  /** Cuándo terminó el viaje (ISO). */
  endedAt: string | null;
  distanceM: number;
  durationS: number;
  people: number;
  co2Kg: number;
  song: { title: string; artist: string } | null;
  winners: readonly { name: string; points: number }[];
  photoUrls: readonly (string | null)[];
  isDemo?: boolean;
};

export type ShareCard = {
  overline: string;
  title: string;
  heroValue: string;
  heroLabel: string;
  stats: { label: string; value: string }[];
  song: { title: string; artist: string } | null;
  winner: string | null;
  photos: string[];
  /** Texto que acompaña a la imagen al compartir. */
  message: string;
};

/** Hasta 3 fotos del muro. */
export const SHARE_MAX_PHOTOS = 3;

function dateLabel(iso: string | null): string {
  if (iso === null) return 'Viaje en COPI';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Viaje en COPI';
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function buildShareCard(input: ShareCardInput): ShareCard {
  const title = input.destinationName ? `Rumbo a ${input.destinationName}` : `Un viaje en el ${input.carName}`;
  const winners = input.winners.filter((row) => row.points > 0);
  const lead = winners[0];
  const winner = lead
    ? winners.length > 1
      ? `Empate: ${joinNames(winners.map((row) => row.name))} (${lead.points} pts)`
      : `${lead.name} (${lead.points} pts)`
    : null;
  const co2 = `${input.co2Kg.toLocaleString('es-ES', { maximumFractionDigits: 1 })} kg`;
  const stats = [
    { label: input.people === 1 ? 'Persona en el coche' : 'Personas en el coche', value: String(input.people) },
    { label: 'CO₂ ahorrado', value: co2 },
  ];
  const parts = [
    `${title}: ${formatKm(input.distanceM)} con ${input.people} ${input.people === 1 ? 'persona' : 'personas'} y ${co2} de CO₂ ahorrado.`,
    input.song ? `Canción del viaje: «${input.song.title}» de ${input.song.artist}.` : null,
    lead ? `Ganó los juegos ${winners.length > 1 ? `un empate entre ${joinNames(winners.map((row) => row.name))}` : lead.name}.` : null,
    'Hecho con COPI · Toca. Sube. Viaja.',
  ];
  return {
    overline: `${input.isDemo ? 'Demostración · ' : ''}${dateLabel(input.endedAt)}`,
    title,
    heroValue: formatKm(input.distanceM),
    heroLabel: input.durationS > 0 ? `recorridos juntos en ${formatDuration(input.durationS)}` : 'recorridos juntos',
    stats,
    song: input.song,
    winner,
    photos: input.photoUrls.filter((url): url is string => typeof url === 'string' && url.length > 0).slice(0, SHARE_MAX_PHOTOS),
    message: parts.filter((part): part is string => part !== null).join(' '),
  };
}

/** Nombre del archivo de la imagen: «copi-sevilla-2026-11-29.png». */
export function shareFileName(destinationName: string | null, endedAt: string | null): string {
  const slug = (destinationName ?? 'viaje')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const date = endedAt ? endedAt.slice(0, 10) : '';
  return `copi-${slug || 'viaje'}${date ? `-${date}` : ''}.png`;
}
