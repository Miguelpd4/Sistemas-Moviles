import type { YouTubeTrack } from '@/types/youtube';

/**
 * «Adivina la canción» con canciones famosas por género: cada género tiene unas cuantas búsquedas
 * de YouTube (la Edge Function youtube-search no gasta cupo si se repiten en 6 h) y de los
 * resultados se eligen las candidatas. El servidor (`start_genre_quiz`) escoge la buena entre ellas,
 * sin repetir las que ya salieron en el viaje, y el segundo del fragmento.
 */

export type MusicGenre = { id: string; label: string; queries: readonly string[] };

export const GENRES: readonly MusicGenre[] = [
  { id: 'reggaeton', label: 'Reggaetón', queries: ['reggaeton éxitos', 'reggaeton clásicos', 'reggaeton hits del momento'] },
  { id: 'pop', label: 'Pop internacional', queries: ['pop hits', 'pop internacional éxitos', 'pop songs greatest hits'] },
  { id: 'pop_es', label: 'Pop español', queries: ['pop español éxitos', 'canciones españolas famosas', 'pop español clásicos'] },
  { id: 'rock', label: 'Rock', queries: ['rock clásico éxitos', 'rock en español éxitos', 'classic rock hits'] },
  { id: 'trap', label: 'Trap y rap', queries: ['trap español éxitos', 'rap hip hop hits', 'trap latino éxitos'] },
  { id: 'electronica', label: 'Electrónica', queries: ['electronic dance hits', 'música electrónica éxitos', 'edm hits'] },
  { id: 'latino', label: 'Salsa y bachata', queries: ['salsa éxitos', 'bachata éxitos', 'merengue éxitos'] },
  { id: 'flamenco', label: 'Flamenco y rumba', queries: ['rumba flamenca éxitos', 'flamenco pop éxitos', 'rumba española clásicos'] },
  { id: 'ochenta', label: 'Años 80 y 90', queries: ['éxitos años 80', 'éxitos años 90', 'canciones de los 80 en español'] },
  { id: 'indie', label: 'Indie', queries: ['indie español éxitos', 'indie rock hits', 'indie pop canciones'] },
];

/** Candidatas que se mandan al servidor: la buena y las opciones falsas salen de aquí. */
export const QUIZ_CANDIDATES = 8;
/** Lo que dura una canción «normal»: así se quitan mezclas de una hora y vídeos cortos. */
export const MIN_SONG_MS = 90_000;
export const MAX_SONG_MS = 7 * 60_000;

export type QuizTrack = { trackId: string; title: string; artist: string; durationMs: number };

export function genreById(id: string | null | undefined): MusicGenre | null {
  return GENRES.find((genre) => genre.id === id) ?? null;
}

/** Una de las búsquedas del género, al azar. */
export function pickQuery(genre: MusicGenre, random: () => number = Math.random): string {
  return genre.queries[Math.floor(random() * genre.queries.length)] ?? genre.queries[0] ?? genre.label;
}

const NOISE =
  /\s*[([](?:official|oficial|video|vídeo|videoclip|audio|lyrics?|letra|visualizer|music video|hd|hq|4k|remaster(?:ed)?|en vivo|live)[^)\]]*[)\]]/gi;

/**
 * Título y artista sin el ruido de YouTube: «Bad Bunny - Tití Me Preguntó (Video Oficial)» →
 * «Tití Me Preguntó» de «Bad Bunny». Si el título es «Artista - Canción», el artista sale de ahí
 * (los canales de discográficas no son el artista); si no, el artista es el canal.
 */
export function cleanSong(title: string, channel: string): { title: string; artist: string } {
  const clean = title.replace(NOISE, '').replace(/\s{2,}/g, ' ').trim();
  const dash = clean.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
  if (dash) {
    const left = (dash[1] ?? '').trim();
    const right = (dash[2] ?? '').replace(/\s*[-–—|]\s*$/, '').trim();
    if (right !== '') {
      const sameAsChannel = left.toLowerCase().includes(channel.toLowerCase()) || channel.toLowerCase().includes(left.toLowerCase());
      return { title: right, artist: sameAsChannel ? channel : left };
    }
  }
  return { title: clean || title.trim(), artist: channel };
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Candidatas para una ronda: canciones de duración normal, sin repetir título, desordenadas, y
 * primero las que no han salido ya en el viaje. Null si no hay al menos 4.
 */
export function buildQuizCandidates(
  tracks: readonly YouTubeTrack[],
  usedTrackIds: ReadonlySet<string>,
  random: () => number = Math.random,
  count = QUIZ_CANDIDATES,
): QuizTrack[] | null {
  const seen = new Set<string>();
  const songs: QuizTrack[] = [];
  for (const track of tracks) {
    if (track.durationMs < MIN_SONG_MS || track.durationMs > MAX_SONG_MS) continue;
    const { title, artist } = cleanSong(track.title, track.artist);
    const key = normalize(title);
    if (key === '' || seen.has(key)) continue;
    seen.add(key);
    songs.push({ trackId: track.videoId, title, artist, durationMs: track.durationMs });
  }
  if (songs.length < 4) return null;
  const shuffled = songs
    .map((song) => ({ song, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ song }) => song);
  const fresh = shuffled.filter((song) => !usedTrackIds.has(song.trackId));
  const used = shuffled.filter((song) => usedTrackIds.has(song.trackId));
  return [...fresh, ...used].slice(0, count);
}
