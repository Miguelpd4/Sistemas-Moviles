import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LatLon } from '@/lib/route';
import { simulatedPoints, DEMO_STEP_MS } from '@/lib/simulation';

import { flushTrip } from './tripFlush';
import { appendPoints } from './tripStorage';

/**
 * Modo demo (#77) en el móvil del conductor: en vez del GPS, cada 2 s se calculan los puntos de la
 * ruta que tocan y se guardan y suben igual que los de verdad (tripStorage y flushTrip), así el
 * mapa, los km, la hora de llegada y el reparto funcionan como en un viaje real en todos los
 * móviles. Funciona con la app abierta (Android y web); al volver a abrirla se rellena lo que falta.
 */

type DemoPlan = { path: LatLon[]; startedAt: number; lastAt: number; arrived: boolean };

const planKey = (sessionId: string) => `copi:demo:${sessionId}`;
/** Subidas más seguidas que con el GPS (cada 5 s), para que el coche se vea avanzar. */
const FLUSH_MS = 5000;

let timer: ReturnType<typeof setInterval> | null = null;
let running: string | null = null;
let lastFlush = 0;
let ticking = false;

async function readPlan(sessionId: string): Promise<DemoPlan | null> {
  const raw = await AsyncStorage.getItem(planKey(sessionId));
  if (!raw) return null;
  try {
    const plan = JSON.parse(raw) as DemoPlan;
    return Array.isArray(plan.path) && plan.path.length > 1 ? plan : null;
  } catch {
    return null;
  }
}

async function tick(sessionId: string): Promise<void> {
  const plan = await readPlan(sessionId);
  if (plan === null || plan.arrived) return;
  const now = Date.now();
  const points = simulatedPoints(plan.path, plan.startedAt, plan.lastAt, now);
  if (points.length === 0) return;
  await appendPoints(
    sessionId,
    points.map((point) => ({ lat: point.lat, lon: point.lon, accuracy: 5, speed: point.speed, timestamp: point.timestamp })),
  );
  const last = points[points.length - 1];
  const arrived = last?.arrived === true;
  await AsyncStorage.setItem(planKey(sessionId), JSON.stringify({ ...plan, lastAt: last?.timestamp ?? now, arrived }));
  if (arrived || now - lastFlush >= FLUSH_MS) {
    lastFlush = now;
    await flushTrip(sessionId, true).catch(() => null);
  }
}

function run(sessionId: string): void {
  if (running === sessionId && timer !== null) return;
  if (timer !== null) clearInterval(timer);
  running = sessionId;
  timer = setInterval(() => {
    // Un paso cada vez: si uno tarda (sin red), el siguiente espera.
    if (ticking) return;
    ticking = true;
    void tick(sessionId)
      .catch(() => undefined)
      .finally(() => {
        ticking = false;
      });
  }, DEMO_STEP_MS);
}

/** Empieza la demo por esta ruta (el primer punto es la salida). */
export async function startDemo(sessionId: string, path: readonly LatLon[]): Promise<void> {
  const now = Date.now();
  const first = path[0];
  if (first) await appendPoints(sessionId, [{ lat: first.lat, lon: first.lon, accuracy: 5, speed: 0, timestamp: now }]);
  await AsyncStorage.setItem(planKey(sessionId), JSON.stringify({ path, startedAt: now, lastAt: now, arrived: false }));
  run(sessionId);
}

/** Si la app se reinicia a mitad de la demo, sigue por donde tocaba. */
export async function resumeDemo(sessionId: string): Promise<boolean> {
  if ((await readPlan(sessionId)) === null) return false;
  run(sessionId);
  return true;
}

export async function stopDemo(sessionId: string): Promise<void> {
  if (running === sessionId && timer !== null) {
    clearInterval(timer);
    timer = null;
    running = null;
  }
  await AsyncStorage.removeItem(planKey(sessionId));
}
