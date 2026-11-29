import {
  diffLabel,
  rankArrival,
  readArrivalAnswer,
  readArrivalPayload,
  readArrivalSolution,
  roundToMinute,
  shiftBet,
  validBet,
} from '../llegada';

const MIN = 60_000;
const T0 = Date.UTC(2026, 10, 29, 17, 0, 0);

describe('Kilómetro de oro', () => {
  it('lee la propuesta del mapa y las apuestas', () => {
    expect(readArrivalPayload({ etaAt: new Date(T0).toISOString(), destination: 'Sevilla' })).toEqual({ etaAt: T0, destination: 'Sevilla' });
    expect(readArrivalPayload(null)).toEqual({ etaAt: null, destination: null });
    expect(readArrivalAnswer({ at: '2026-11-29T17:00:00+00:00' })).toBe(T0);
    expect(readArrivalAnswer({ at: 'mañana' })).toBeNull();
    expect(readArrivalSolution({ at: new Date(T0).toISOString() })).toBe(T0);
  });

  it('las apuestas van de minuto en minuto y nunca antes de ahora', () => {
    expect(roundToMinute(T0 + 29_000)).toBe(T0);
    expect(roundToMinute(T0 + 31_000)).toBe(T0 + MIN);
    expect(shiftBet(T0 + 20 * MIN, 5, T0)).toBe(T0 + 25 * MIN);
    expect(shiftBet(T0 + 2 * MIN, -5, T0)).toBe(T0);
  });

  it('solo vale apostar de aquí a 24 h', () => {
    expect(validBet(T0 + 30 * MIN, T0)).toBe(true);
    expect(validBet(T0 - 10 * MIN, T0)).toBe(false);
    expect(validBet(T0 + 25 * 3600_000, T0)).toBe(false);
  });

  it('dice lo lejos que se quedó cada uno', () => {
    expect(diffLabel(T0, T0 + 20_000)).toBe('¡Clavada!');
    expect(diffLabel(T0 - 3 * MIN, T0)).toBe('3 min antes');
    expect(diffLabel(T0 + 65 * MIN, T0)).toBe('1 h 5 min tarde');
  });

  it('gana el más cercano: 100, 60 y 30, y los empates comparten puesto', () => {
    const actual = T0 + 42 * MIN;
    const results = rankArrival(
      [
        { userId: 'carlos', at: T0 + 30 * MIN },
        { userId: 'ana', at: T0 + 45 * MIN },
        { userId: 'bea', at: T0 + 39 * MIN },
        { userId: 'dani', at: T0 + 60 * MIN },
        { userId: 'eva', at: T0 + 45 * MIN },
      ],
      actual,
    );
    expect(results.map((r) => [r.userId, r.place, r.points])).toEqual([
      ['ana', 1, 100],
      ['bea', 1, 100],
      ['eva', 1, 100],
      ['carlos', 4, 0],
      ['dani', 5, 0],
    ]);
  });

  it('sin empates, los tres primeros puntúan', () => {
    const results = rankArrival(
      [
        { userId: 'a', at: T0 + MIN },
        { userId: 'b', at: T0 + 2 * MIN },
        { userId: 'c', at: T0 + 3 * MIN },
        { userId: 'd', at: T0 + 4 * MIN },
      ],
      T0,
    );
    expect(results.map((r) => r.points)).toEqual([100, 60, 30, 0]);
  });
});
