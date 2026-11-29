import { totalDistanceM } from '../distance';
import { DEMO_SPEED_MPS, demoDurationS, pathLength, positionAlong, simulatedFix, simulatedPoints } from '../simulation';

// Unos 4 km hacia el norte en dos tramos de ~2 km.
const path = [
  { lat: 37.88, lon: -4.78 },
  { lat: 37.898, lon: -4.78 },
  { lat: 37.916, lon: -4.78 },
];
const T0 = 1_800_000_000_000;

describe('simulación del modo demo', () => {
  it('mide la ruta', () => {
    expect(pathLength(path)).toBeGreaterThan(3990);
    expect(pathLength(path)).toBeLessThan(4010);
    expect(pathLength([])).toBe(0);
  });

  it('encuentra el punto a una distancia de la salida', () => {
    expect(positionAlong(path, 0)).toEqual(path[0]);
    const half = positionAlong(path, pathLength(path) / 2);
    expect(half?.lat).toBeCloseTo(37.898, 4);
    expect(positionAlong(path, 99_999)).toEqual(path[2]);
    expect(positionAlong([], 10)).toBeNull();
  });

  it('el coche avanza con el tiempo y se para en el destino', () => {
    const fix = simulatedFix(path, T0, T0 + 50_000);
    expect(fix?.arrived).toBe(false);
    expect(fix?.speed).toBe(DEMO_SPEED_MPS);
    expect(fix?.lat).toBeCloseTo(37.88 + (2000 / pathLength(path)) * 0.036, 3);
    const end = simulatedFix(path, T0, T0 + 3_600_000);
    expect(end).toMatchObject({ arrived: true, speed: 0, lat: 37.916 });
  });

  it('genera un punto cada 2 s y para al llegar', () => {
    const points = simulatedPoints(path, T0, T0, T0 + 10_000);
    expect(points.map((p) => p.timestamp - T0)).toEqual([2000, 4000, 6000, 8000, 10_000]);
    const all = simulatedPoints(path, T0, T0, T0 + 3_600_000);
    expect(all[all.length - 1]?.arrived).toBe(true);
    expect(all.filter((p) => p.arrived)).toHaveLength(1);
    expect(all.length).toBe(Math.ceil(demoDurationS(path) / 2));
  });

  it('si se reanuda, sigue por donde iba sin repetir puntos', () => {
    const first = simulatedPoints(path, T0, T0, T0 + 9000);
    const rest = simulatedPoints(path, T0, T0 + 9000, T0 + 13_000);
    expect(first.map((p) => p.timestamp - T0)).toEqual([2000, 4000, 6000, 8000]);
    expect(rest.map((p) => p.timestamp - T0)).toEqual([10_000, 12_000]);
  });

  it('la distancia que mide la app con los puntos simulados es la de la ruta', () => {
    const points = [{ ...path[0], timestamp: T0 }, ...simulatedPoints(path, T0, T0, T0 + 3_600_000)];
    expect(Math.abs(totalDistanceM(points.map((p) => ({ lat: p.lat ?? 0, lon: p.lon ?? 0, timestamp: p.timestamp, accuracy: 5 }))) - pathLength(path))).toBeLessThan(5);
  });
});
