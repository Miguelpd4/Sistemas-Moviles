import { aboardAt, kmAboard, splitByWeights, stayOf, stretchWeights, tripShares, type Stay, type TrackPoint } from '../stretches';

const MIN = 60_000;
const ANA = '11111111-1111-1111-1111-111111111111';
const BEA = '22222222-2222-2222-2222-222222222222';
const CARLOS = '33333333-3333-3333-3333-333333333333';

/** Una hora en línea recta hacia el norte, un punto por minuto (unos 1000 m cada tramo). */
const route: TrackPoint[] = Array.from({ length: 61 }, (_, i) => ({ lat: 37.88 + i * 0.009, lon: -4.78, at: i * MIN }));

describe('stayOf', () => {
  const start = 10 * MIN;
  const end = 70 * MIN;

  it('quien estaba antes de salir cuenta desde la salida hasta el final', () => {
    expect(stayOf({ userId: ANA, status: 'dentro', joinedAt: 0, leftAt: null }, start, end)).toEqual({ userId: ANA, from: start, to: end });
  });

  it('quien se sube a mitad cuenta desde que entra', () => {
    expect(stayOf({ userId: BEA, status: 'dentro', joinedAt: 40 * MIN, leftAt: null }, start, end)?.from).toBe(40 * MIN);
  });

  it('quien se baja a mitad cuenta hasta que sale', () => {
    expect(stayOf({ userId: BEA, status: 'fuera', joinedAt: 0, leftAt: 30 * MIN }, start, end)?.to).toBe(30 * MIN);
  });

  it('quien se fue antes de salir, o está pendiente, no cuenta', () => {
    expect(stayOf({ userId: BEA, status: 'fuera', joinedAt: 0, leftAt: 5 * MIN }, start, end)).toBeNull();
    expect(stayOf({ userId: BEA, status: 'pendiente', joinedAt: 0, leftAt: null }, start, end)).toBeNull();
    expect(stayOf({ userId: BEA, status: 'rechazado', joinedAt: 0, leftAt: null }, start, end)).toBeNull();
  });
});

describe('stretchWeights', () => {
  it('cada tramo se divide entre los que iban', () => {
    const stays: Stay[] = [
      { userId: ANA, from: 0, to: 60 * MIN },
      { userId: BEA, from: 30 * MIN, to: 60 * MIN },
    ];
    const weights = stretchWeights(route, stays);
    // 30 tramos solo Ana y 30 tramos a medias: Ana 3/4 del recorrido y Bea 1/4.
    const ana = weights[ANA] ?? 0;
    expect(ana / (ana + (weights[BEA] ?? 0))).toBeCloseTo(0.75, 6);
  });

  it('se salta los puntos con mala precisión', () => {
    const noisy = [...route.slice(0, 2), { lat: 40, lon: 0, at: 1.5 * MIN, accuracy: 900 }];
    const weights = stretchWeights(noisy, [{ userId: ANA, from: 0, to: 60 * MIN }]);
    expect(weights[ANA]).toBeCloseTo(1000, -1);
  });
});

describe('splitByWeights', () => {
  it('reparte en proporción y la suma cuadra al céntimo', () => {
    const parts = splitByWeights(1000, [ANA, BEA, CARLOS], { [ANA]: 1, [BEA]: 1, [CARLOS]: 1 });
    expect(parts).toEqual({ [ANA]: 334, [BEA]: 333, [CARLOS]: 333 });
  });

  it('el céntimo que sobra va al resto más grande', () => {
    // 100 × 2/3 = 66,67 y 100 × 1/3 = 33,33: el céntimo es para el primero.
    expect(splitByWeights(100, [ANA, BEA], { [ANA]: 2, [BEA]: 1 })).toEqual({ [ANA]: 67, [BEA]: 33 });
  });

  it('sin pesos, a partes iguales', () => {
    expect(splitByWeights(1001, [ANA, BEA, CARLOS], {})).toEqual({ [ANA]: 334, [BEA]: 334, [CARLOS]: 333 });
  });

  it('quien no tiene peso paga 0', () => {
    expect(splitByWeights(500, [ANA, BEA], { [ANA]: 3 })).toEqual({ [ANA]: 500, [BEA]: 0 });
  });
});

describe('tripShares', () => {
  const stays: Stay[] = [
    { userId: ANA, from: 0, to: 60 * MIN },
    { userId: BEA, from: 30 * MIN, to: 60 * MIN },
    { userId: CARLOS, from: 0, to: 60 * MIN },
  ];

  it('quien se sube a mitad paga solo sus km', () => {
    // Primera media hora Ana y Carlos (1/2 cada uno), la segunda los tres (1/3):
    // Ana 15 + 10 = 25, Carlos 25 y Bea 10 de 60 → 250, 250 y 100 de 6 €.
    expect(tripShares({ fuelCents: 600, extras: [], points: route, stays })).toEqual({ [ANA]: 250, [BEA]: 100, [CARLOS]: 250 });
  });

  it('el peaje se reparte entre los que iban cuando se apuntó', () => {
    const shares = tripShares({ fuelCents: 0, extras: [{ amountCents: 300, at: 10 * MIN }], points: route, stays });
    expect(shares).toEqual({ [ANA]: 150, [BEA]: 0, [CARLOS]: 150 });
  });

  it('sin puntos GPS, la gasolina a partes iguales (como antes)', () => {
    expect(tripShares({ fuelCents: 1001, extras: [], points: [], stays })).toEqual({ [ANA]: 334, [BEA]: 334, [CARLOS]: 333 });
  });

  it('un gasto fuera del viaje se reparte entre todos', () => {
    const shares = tripShares({ fuelCents: 0, extras: [{ amountCents: 90, at: 120 * MIN }], points: route, stays });
    expect(shares).toEqual({ [ANA]: 30, [BEA]: 30, [CARLOS]: 30 });
  });

  it('la suma es siempre el total', () => {
    for (const fuel of [1, 599, 1234, 99_999]) {
      const shares = tripShares({ fuelCents: fuel, extras: [{ amountCents: 77, at: 45 * MIN }], points: route, stays });
      expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(fuel + 77);
    }
  });
});

describe('aboardAt y kmAboard', () => {
  const stays: Stay[] = [
    { userId: BEA, from: 30 * MIN, to: 60 * MIN },
    { userId: ANA, from: 0, to: 60 * MIN },
  ];

  it('quién iba en un instante, por id', () => {
    expect(aboardAt(stays, 10 * MIN)).toEqual([ANA]);
    expect(aboardAt(stays, 45 * MIN)).toEqual([ANA, BEA]);
  });

  it('los km que fue cada uno', () => {
    const km = kmAboard(route, stays);
    expect(km[ANA]).toBeGreaterThan(59_000);
    expect((km[BEA] ?? 0) / (km[ANA] ?? 1)).toBeCloseTo(0.5, 2);
  });
});
