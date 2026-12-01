/** «Adivina la canción» (#21): lectura de la ronda y del fragmento, y cómo volver a la cola. */

/**
 * Tiempo máximo de la ronda mientras el Modo conductor pone el fragmento. En cuanto suena, el
 * conductor lo avisa (`song_clip_started`) y quedan exactamente los 10 s que suena.
 */
export const SONG_QUIZ_SECONDS = 25;
/** Segundos para responder desde que suena el fragmento. */
export const CLIP_SECONDS = 10;
/** Puntos por acertar al instante y en el último segundo (5 menos por segundo). */
export const MAX_SPEED_POINTS = 100;
export const MIN_SPEED_POINTS = 50;
/** Duración del fragmento si el servidor no dice otra cosa. */
export const DEFAULT_CLIP_MS = 10_000;
/** Tras volver a la canción de la cola, YouTube tarda un poco en cargarla y volver a sonar. */
export const RESUME_GRACE_MS = 4000;

export type SongOption = { id: string; label: string; detail?: string };
/** Con qué canciones se juega: las del viaje o canciones famosas de un género. */
export type SongQuizMode = 'viaje' | 'genero';
export type SongQuizPayload = {
  options: SongOption[];
  clipSeconds: number;
  mode: SongQuizMode;
  /** Solo en el modo «genero»: el id (reggaeton…) y el nombre para enseñar. */
  genre: string | null;
  genreLabel: string | null;
  /** Cuándo empezó a sonar el fragmento en el Modo conductor (ms), o null si aún no suena. */
  clipStartedAt: number | null;
};
export type SongClip = { trackId: string; positionMs: number; clipMs: number };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);
const count = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined;

/** Lee el payload de la ronda tal como lo guarda `start_song_quiz`. */
export function readSongQuizPayload(payload: unknown): SongQuizPayload {
  const data = isRecord(payload) ? payload : {};
  const options = Array.isArray(data.options)
    ? data.options.flatMap((item): SongOption[] => {
        if (!isRecord(item)) return [];
        const id = text(item.id);
        const label = text(item.label);
        return id && label ? [{ id, label, detail: text(item.detail) }] : [];
      })
    : [];
  const mode: SongQuizMode = data.mode === 'genero' ? 'genero' : 'viaje';
  return {
    options,
    clipSeconds: count(data.clipSeconds) ?? DEFAULT_CLIP_MS / 1000,
    mode,
    genre: mode === 'genero' ? (text(data.genre) ?? null) : null,
    genreLabel: mode === 'genero' ? (text(data.genreLabel) ?? null) : null,
    clipStartedAt: readClipStartedAt(data),
  };
}

/** Lee lo que devuelve `get_song_clip`, o null si no tiene forma. */
export function readSongClip(value: unknown): SongClip | null {
  if (!isRecord(value)) return null;
  const trackId = text(value.trackId);
  const positionMs = count(value.positionMs);
  if (!trackId || positionMs === undefined) return null;
  return { trackId, positionMs, clipMs: count(value.clipMs) || DEFAULT_CLIP_MS };
}

export type Playback = { trackId: string | null; progressMs: number; isPlaying: boolean };
export type ResumePlan = { kind: 'resume'; trackId: string; positionMs: number } | { kind: 'pause' };

/**
 * Qué hacer al acabar el fragmento: volver a la canción que sonaba por donde iba, o parar si no
 * sonaba nada (el reproductor de la cola seguirá después).
 */
export function resumePlan(before: Playback | null): ResumePlan {
  if (before === null || before.trackId === null || !before.isPlaying) return { kind: 'pause' };
  return { kind: 'resume', trackId: before.trackId, positionMs: Math.max(0, before.progressMs) };
}

/** Cuánto se enseña la respuesta antes de pasar sola a la siguiente canción si nadie la acierta. */
export const NEXT_SONG_DELAY_MS = 5000;

/** ¿Pasa sola a la siguiente? Cuando ya se vio la respuesta y nadie la acertó (nadie puntúa). */
export function nobodyGuessed(answers: readonly { points: number }[]): boolean {
  return answers.every((answer) => answer.points <= 0);
}

/** Cuándo empezó a sonar el fragmento (lo apunta `song_clip_started`), en ms, o null. */
export function readClipStartedAt(payload: unknown): number | null {
  const value = isRecord(payload) ? payload.clipStartedAt : undefined;
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Puntos por acertar según lo rápido que se respondió desde que sonó el fragmento: 100 al instante
 * y 5 menos por segundo, hasta 50 (igual que reveal_round en SQL).
 */
export function speedPoints(answeredAt: number, startedAt: number): number {
  const seconds = Math.max(0, (answeredAt - startedAt) / 1000);
  return Math.max(MIN_SPEED_POINTS, Math.min(MAX_SPEED_POINTS, Math.round(MAX_SPEED_POINTS - 5 * seconds)));
}
