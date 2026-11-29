import { resumeDemo, startDemo, stopDemo } from '../demo';
import { flushTrip } from '../tripFlush';
import { appendPoints } from '../tripStorage';

jest.mock('../tripStorage', () => ({ appendPoints: jest.fn(() => Promise.resolve()) }));
jest.mock('../tripFlush', () => ({ flushTrip: jest.fn(() => Promise.resolve(0)) }));

const append = appendPoints as jest.MockedFunction<typeof appendPoints>;
const flush = flushTrip as jest.MockedFunction<typeof flushTrip>;

// Unos 2 km hacia el norte: a 40 m/s, la demo dura unos 50 s.
const path = [
  { lat: 37.88, lon: -4.78 },
  { lat: 37.898, lon: -4.78 },
];

/** Avanza el reloj de 2 en 2 s dejando que terminen las promesas de cada paso. */
async function advance(ms: number) {
  for (let t = 0; t < ms; t += 2000) {
    await jest.advanceTimersByTimeAsync(2000);
  }
}

describe('servicio del modo demo', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 1_800_000_000_000 });
    append.mockClear();
    flush.mockClear();
  });
  afterEach(async () => {
    await stopDemo('viaje');
    jest.useRealTimers();
  });

  it('guarda la salida, avanza por la ruta y sube los puntos', async () => {
    await startDemo('viaje', path);
    expect(append).toHaveBeenCalledTimes(1);
    expect(append.mock.calls[0]?.[1][0]).toMatchObject({ lat: 37.88, lon: -4.78, speed: 0 });

    await advance(10_000);
    const points = append.mock.calls.slice(1).flatMap((call) => call[1]);
    expect(points.length).toBeGreaterThanOrEqual(4);
    expect(points[points.length - 1]?.lat).toBeGreaterThan(37.88);
    expect(points.every((point) => point.speed === 40)).toBe(true);
    expect(flush).toHaveBeenCalledWith('viaje', true);
  });

  it('al llegar se para en el destino y deja de generar puntos', async () => {
    await startDemo('viaje', path);
    await advance(70_000);
    const all = append.mock.calls.flatMap((call) => call[1]);
    const last = all[all.length - 1];
    expect(last).toMatchObject({ lat: 37.898, speed: 0 });
    const count = append.mock.calls.length;
    await advance(10_000);
    expect(append.mock.calls.length).toBe(count);
  });

  it('se puede reanudar si hay una demo guardada, y no si no la hay', async () => {
    expect(await resumeDemo('otro')).toBe(false);
    await startDemo('viaje', path);
    expect(await resumeDemo('viaje')).toBe(true);
  });
});
