import { readClipStartedAt } from './adivinaCancion';

/** «¿Quién la ha puesto?» (#22): lectura de la ronda y reglas para empezarla y revelarla. */

/**
 * Tiempo máximo de la ronda mientras el Modo conductor pone el fragmento (el servidor lo limita a
 * 15–60 s). En cuanto suena quedan exactamente los 10 s que suena.
 */
export const GUESS_WHO_SECONDS = 25;
/** Con menos de 3 personas no hay a quién adivinar. */
export const GUESS_WHO_MIN_PLAYERS = 3;

export type GuessWhoOption = { id: string; label: string; avatarKind?: string; avatarValue?: string };

export type GuessWhoPayload = {
  queueId: string | null;
  title: string;
  artist: string;
  albumArtUrl: string | null;
  options: GuessWhoOption[];
  /** Cuándo empezó a sonar el fragmento en el Modo conductor (ms), o null si aún no suena. */
  clipStartedAt: number | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

/** Lee el payload de la ronda tal como lo guarda `start_guess_who`, sin fiarse de su forma. */
export function readGuessWhoPayload(payload: unknown): GuessWhoPayload {
  const data = isRecord(payload) ? payload : {};
  const options = Array.isArray(data.options)
    ? data.options.flatMap((item): GuessWhoOption[] => {
        if (!isRecord(item)) return [];
        const id = text(item.id);
        const label = text(item.label);
        if (!id || !label) return [];
        return [{ id, label, avatarKind: text(item.avatarKind), avatarValue: text(item.avatarValue) }];
      })
    : [];
  return {
    queueId: text(data.queueId) ?? null,
    title: text(data.title) ?? '',
    artist: text(data.artist) ?? '',
    albumArtUrl: text(data.albumArtUrl) ?? null,
    options,
    clipStartedAt: readClipStartedAt(data),
  };
}

/** La persona de la solución (`{ option: user_id }`), o null si aún no se puede ver. */
export function readSolutionOption(solution: unknown): string | null {
  return isRecord(solution) ? (text(solution.option) ?? null) : null;
}

export type GuessWhoBlocker = 'not_enough_players';

/**
 * Por qué no se puede empezar una ronda ahora, o null si se puede. La canción la elige el servidor
 * entre las del viaje que aún no han salido (con la música en pausa durante la partida, ya no hace
 * falta esperar a que cambie la que suena).
 */
export function guessWhoBlocker(input: { players: number }): GuessWhoBlocker | null {
  return input.players < GUESS_WHO_MIN_PLAYERS ? 'not_enough_players' : null;
}

export const GUESS_WHO_BLOCKER_MESSAGES: Record<GuessWhoBlocker, string> = {
  not_enough_players: 'Hacen falta al menos 3 personas en el coche.',
};

/**
 * Cuántas respuestas hacen falta para revelar antes de tiempo: todos menos quien puso la
 * canción (si sigue en el coche).
 */
export function expectedAnswers(memberIds: readonly string[], adderId: string | null): number {
  return memberIds.filter((id) => id !== adderId).length;
}
