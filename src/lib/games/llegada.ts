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

/** Si el mapa no da la hora, quien empieza parte de esta: dentro de media hora, a los 5 min. */
export const ARRIVAL_DEFAULT_AHEAD_MS = 30 * MINUTE;
/** A menos de esto del destino (por la ruta), el Modo conductor da el viaje por llegado. */
export const ARRIVAL_RADIUS_M = 150;

/** Hora de partida para elegir a ojo: dentro de media hora, redondeada a 5 minutos. */
export function defaultArrivalGuess(now: number): number {
  const five = 5 * MINUTE;
  return Math.ceil((now + ARRIVAL_DEFAULT_AHEAD_MS) / five) * five;
}

/**
 * De dónde sale la hora de referencia al empezar:
 * - `mapa`: hay ruta y el mapa la propone;
 * - `calculando`: hay destino y aún se está calculando;
 * - `a_ojo`: sin destino o sin ruta (sin ubicación, sin conexión…), la pone quien empieza.
 */
export type ArrivalSource = 'mapa' | 'calculando' | 'a_ojo';

export function arrivalSource(input: { hasDestination: boolean; eta: number | null; problem: string | null; waited: boolean }): ArrivalSource {
  if (input.eta !== null) return 'mapa';
  if (!input.hasDestination || input.problem !== null || input.waited) return 'a_ojo';
  return 'calculando';
}

/** Lo que explica la preparación según de dónde sale la hora. */
export function arrivalSourceText(source: ArrivalSource, destination: string | null, problem: string | null): string {
  if (source === 'mapa') return `Hora que propone el mapa para llegar a ${destination ?? 'el destino'}. Puedes ajustarla antes de empezar.`;
  if (source === 'calculando') return `Calculando la ruta hasta ${destination ?? 'el destino'}…`;
  if (destination === null) return 'Sin destino puesto: elige a ojo a qué hora creéis que llegaréis. Lo resolverá el conductor o el copiloto con «¡Hemos llegado!».';
  return `${problem ?? 'El mapa no da la ruta ahora mismo'}. Elige la hora a ojo; el juego funciona igual.`;
}

/**
 * ¿Da el Modo conductor el viaje por llegado? Con la ronda activa, las apuestas ya cerradas y el
 * coche a menos de ARRIVAL_RADIUS_M del destino por la ruta.
 */
export function shouldAutoArrive(input: { active: boolean; endsAt: number | null; now: number; remainingM: number | null }): boolean {
  if (!input.active || input.remainingM === null) return false;
  if (input.endsAt !== null && input.now < input.endsAt) return false;
  return input.remainingM <= ARRIVAL_RADIUS_M;
}
