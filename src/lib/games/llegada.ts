import type { Json } from '@/types/database';

/**
 * «Kilómetro de oro» (#76): al salir, cada uno apuesta a qué hora llegaréis al destino y gana quien
 * más se acerque. Las apuestas se cierran a los 5 minutos y la ronda sigue abierta (sin ocupar la
 * pantalla de Juegos) hasta que el conductor o el copiloto pulsan «Hemos llegado» o se finaliza el
 * viaje. Las mismas reglas están en SQL (`bet_arrival` y `finish_arrival`, migración llegada): si
 * cambian aquí, cambian allí.
 */

/** Tiempo para apostar. */
export const ARRIVAL_BET_SECONDS = 300;
/** Puntos por puesto (los empates puntúan igual); del cuarto en adelante, 0. */
export const ARRIVAL_POINTS = [100, 60, 30] as const;
/** Una apuesta debe ser de aquí a 24 h. */
export const ARRIVAL_MAX_AHEAD_MS = 24 * 3600 * 1000;

const MINUTE = 60_000;

export type ArrivalPayload = { etaAt: number | null; destination: string | null };
export type ArrivalBet = { userId: string; at: number };
export type ArrivalResult = { userId: string; at: number; diffMs: number; place: number; points: number };

function asObject(value: Json | null | undefined): Record<string, Json | undefined> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, Json | undefined>) : null;
}

function asTime(value: Json | undefined): number | null {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function readArrivalPayload(payload: Json | null | undefined): ArrivalPayload {
  const object = asObject(payload);
  const destination = object?.destination;
  return { etaAt: asTime(object?.etaAt), destination: typeof destination === 'string' ? destination : null };
}

/** La apuesta guardada en game_answers: `{ at: ISO }`. */
export function readArrivalAnswer(answer: Json | null | undefined): number | null {
  return asTime(asObject(answer)?.at);
}

/** La hora de llegada de verdad (solución que guarda el servidor al llegar). */
export function readArrivalSolution(solution: Json | null | undefined): number | null {
  return asTime(asObject(solution)?.at);
}

/** Redondea al minuto (las apuestas van de minuto en minuto). */
export function roundToMinute(ms: number): number {
  return Math.round(ms / MINUTE) * MINUTE;
}

/** La apuesta movida `minutes` minutos, sin bajar de la hora actual. */
export function shiftBet(bet: number, minutes: number, now: number): number {
  return Math.max(roundToMinute(now), roundToMinute(bet) + minutes * MINUTE);
}

/** ¿Se puede apostar esta hora? */
export function validBet(at: number, now: number): boolean {
  return at >= now - MINUTE && at <= now + ARRIVAL_MAX_AHEAD_MS;
}

/** «18:42». */
export function clockLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** Lo lejos que se quedó una apuesta: «¡Clavada!», «3 min antes», «1 h 5 min tarde». */
export function diffLabel(bet: number, actual: number): string {
  const minutes = Math.round(Math.abs(bet - actual) / MINUTE);
  if (minutes === 0) return '¡Clavada!';
  const amount = minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${amount} ${bet < actual ? 'antes' : 'tarde'}`;
}

/**
 * Clasificación al llegar: por cercanía a la hora real; los empates comparten puesto y el siguiente
 * se salta (como `rank()` en SQL). 100, 60 y 30 puntos a los tres primeros puestos.
 */
export function rankArrival(bets: readonly ArrivalBet[], actual: number): ArrivalResult[] {
  const sorted = bets
    .map((bet) => ({ ...bet, diffMs: Math.abs(bet.at - actual) }))
    .sort((a, b) => a.diffMs - b.diffMs || (a.userId < b.userId ? -1 : 1));
  return sorted.map((bet) => {
    const place = sorted.findIndex((other) => other.diffMs === bet.diffMs) + 1;
    return { ...bet, place, points: ARRIVAL_POINTS[place - 1] ?? 0 };
  });
}
