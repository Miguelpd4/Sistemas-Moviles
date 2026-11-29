import { haversineM } from './distance';
import type { LatLon } from './route';

/**
 * Modo demo (#77): el coche avanza solo por la ruta de OSRM hasta el destino. Todo depende de la
 * hora: la posición a cada instante sale de cuándo empezó la demo, así que si la app se cierra y
 * vuelve a abrir, la demo sigue por donde tocaba (y se rellenan los puntos que faltaban).
 */

/**
 * Velocidad de la demo: unos 144 km/h, para que un trayecto corto se vea en pocos minutos. Por
 * debajo de los 55 m/s que el cálculo de la distancia descarta como saltos del GPS.
 */
export const DEMO_SPEED_MPS = 40;
/** Un punto cada 2 s, como un GPS de verdad. */
export const DEMO_STEP_MS = 2000;

export type SimFix = { lat: number; lon: number; speed: number; timestamp: number; arrived: boolean };

/** Longitud de la ruta en metros. */
export function pathLength(path: readonly LatLon[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    if (a && b) total += haversineM(a, b);
  }
  return total;
}

/** El punto de la ruta a `meters` metros de la salida (el final si se pasa). */
export function positionAlong(path: readonly LatLon[], meters: number): LatLon | null {
  const first = path[0];
  if (!first) return null;
  let left = Math.max(0, meters);
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    if (!a || !b) continue;
    const d = haversineM(a, b);
    if (left <= d) {
      const t = d > 0 ? left / d : 0;
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
    }
    left -= d;
  }
  return path[path.length - 1] ?? first;
}

/** Dónde va el coche en `at`, si la demo empezó en `startedAt`. */
export function simulatedFix(path: readonly LatLon[], startedAt: number, at: number, speed = DEMO_SPEED_MPS): SimFix | null {
  const total = pathLength(path);
  const travelled = Math.max(0, ((at - startedAt) / 1000) * speed);
  const arrived = travelled >= total;
  const point = positionAlong(path, Math.min(travelled, total));
  if (point === null) return null;
  return { ...point, speed: arrived ? 0 : speed, timestamp: at, arrived };
}

/**
 * Los puntos que tocan entre `from` (sin incluir) y `to`, uno cada `step` ms. Al llegar, un último
 * punto parado en el destino (y después nada más que ese, para poder finalizar).
 */
export function simulatedPoints(
  path: readonly LatLon[],
  startedAt: number,
  from: number,
  to: number,
  step = DEMO_STEP_MS,
  speed = DEMO_SPEED_MPS,
): SimFix[] {
  const points: SimFix[] = [];
  const firstTick = Math.floor((from - startedAt) / step) + 1;
  for (let tick = Math.max(0, firstTick); startedAt + tick * step <= to; tick += 1) {
    const fix = simulatedFix(path, startedAt, startedAt + tick * step, speed);
    if (fix === null) break;
    points.push(fix);
    if (fix.arrived) break;
  }
  return points;
}

/** Cuánto dura la demo para una ruta, en segundos. */
export function demoDurationS(path: readonly LatLon[], speed = DEMO_SPEED_MPS): number {
  return Math.ceil(pathLength(path) / speed);
}
