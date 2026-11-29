import { haversineM, MAX_ACCURACY_M } from './distance';
import { splitEqually } from './split';

/**
 * Reparto por tramos: la gasolina de cada tramo del recorrido se reparte entre los que iban en el
 * coche en ese tramo, así quien se sube a mitad de camino (o se baja antes) paga solo los km que
 * ha ido dentro. Los peajes y el parking se reparten entre los que iban cuando se apuntaron.
 *
 * Debe dar lo mismo que la RPC `settle_trip` (migración `*_reparto_tramos.sql`, #75):
 * - un tramo va de un punto GPS al siguiente (se saltan los de precisión peor que 50 m) y cuenta
 *   para quien iba en su instante medio (desde <= medio < hasta);
 * - el peso de cada uno es la suma de los metros de sus tramos dividida entre los que iban;
 * - la gasolina se reparte en proporción al peso con el método del mayor resto (el céntimo que
 *   sobra va a la parte decimal más grande y, si empatan, al primero por id);
 * - sin puntos GPS, la gasolina se reparte a partes iguales entre todos los ocupantes.
 */

/** Tiempo que alguien fue en el coche, en milisegundos. */
export type Stay = { userId: string; from: number; to: number };
export type TrackPoint = { lat: number; lon: number; at: number; accuracy?: number | null };
export type ExtraExpense = { amountCents: number; at: number };

export type StayMember = {
  userId: string;
  status: string;
  joinedAt: number;
  leftAt: number | null;
};

/**
 * Cuánto fue alguien en el coche. Cuentan los que están dentro y los que se bajaron después de
 * salir; quien se fue antes de salir, o nunca entró, no cuenta.
 */
export function stayOf(member: StayMember, tripStart: number, tripEnd: number): Stay | null {
  if (member.status !== 'dentro' && member.status !== 'fuera') return null;
  if (member.status === 'fuera' && (member.leftAt === null || member.leftAt <= tripStart)) return null;
  const from = Math.max(member.joinedAt, tripStart);
  const to = member.status === 'fuera' && member.leftAt !== null ? Math.min(member.leftAt, tripEnd) : tripEnd;
  return { userId: member.userId, from, to };
}

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Los que iban en el coche en un instante (ordenados por id). */
export function aboardAt(stays: readonly Stay[], at: number): string[] {
  return stays
    .filter((stay) => stay.from <= at && at <= stay.to)
    .map((stay) => stay.userId)
    .sort(byId);
}

type Segment = { meters: number; mid: number };

/** Tramos entre puntos válidos seguidos (sin los de precisión peor que 50 m), con su instante medio. */
function segments(points: readonly TrackPoint[]): Segment[] {
  const valid = points
    .filter((point) => point.accuracy == null || point.accuracy <= MAX_ACCURACY_M)
    .slice()
    .sort((a, b) => a.at - b.at);
  return valid.slice(1).map((b, i) => {
    const a = valid[i] ?? b;
    return { meters: haversineM(a, b), mid: a.at + (b.at - a.at) / 2 };
  });
}

/** Peso de cada uno: metros de los tramos que fue dentro, divididos entre los que iban en cada tramo. */
export function stretchWeights(points: readonly TrackPoint[], stays: readonly Stay[]): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const { meters, mid } of segments(points)) {
    if (meters <= 0) continue;
    const inside = stays.filter((stay) => stay.from <= mid && mid < stay.to);
    for (const stay of inside) weights[stay.userId] = (weights[stay.userId] ?? 0) + meters / inside.length;
  }
  return weights;
}

/**
 * Reparte `totalCents` en proporción a los pesos (método del mayor resto). `order` es la lista de
 * personas ordenada por id; quien no tiene peso paga 0.
 */
export function splitByWeights(totalCents: number, order: readonly string[], weights: Record<string, number>): Record<string, number> {
  if (!Number.isInteger(totalCents) || totalCents < 0) throw new RangeError(`Importe no válido: ${totalCents}`);
  const result: Record<string, number> = {};
  const total = order.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  if (total <= 0) return splitEqually(totalCents, order);

  const fractions: { id: string; index: number; frac: number }[] = [];
  let given = 0;
  order.forEach((id, index) => {
    const exact = (totalCents * (weights[id] ?? 0)) / total;
    const whole = Math.floor(exact);
    result[id] = whole;
    given += whole;
    fractions.push({ id, index, frac: exact - whole });
  });
  fractions
    .sort((a, b) => b.frac - a.frac || a.index - b.index)
    .slice(0, totalCents - given)
    .forEach(({ id }) => {
      result[id] = (result[id] ?? 0) + 1;
    });
  return result;
}

export type TripSharesInput = {
  fuelCents: number;
  extras: readonly ExtraExpense[];
  points: readonly TrackPoint[];
  stays: readonly Stay[];
};

/** Lo que le toca pagar a cada ocupante (gasolina por tramos más su parte de los extras). */
export function tripShares({ fuelCents, extras, points, stays }: TripSharesInput): Record<string, number> {
  const order = [...new Set(stays.map((stay) => stay.userId))].sort(byId);
  const shares: Record<string, number> = Object.fromEntries(order.map((id) => [id, 0]));
  if (order.length === 0) return shares;

  const fuel = splitByWeights(fuelCents, order, stretchWeights(points, stays));
  for (const id of order) shares[id] = (shares[id] ?? 0) + (fuel[id] ?? 0);

  for (const extra of extras) {
    const inside = aboardAt(stays, extra.at);
    const part = splitEqually(extra.amountCents, inside.length > 0 ? inside : order);
    for (const [id, cents] of Object.entries(part)) shares[id] = (shares[id] ?? 0) + cents;
  }
  return shares;
}

/** Km que fue cada uno en el coche (para explicar el reparto), en metros. */
export function kmAboard(points: readonly TrackPoint[], stays: readonly Stay[]): Record<string, number> {
  const meters: Record<string, number> = {};
  for (const { meters: d, mid } of segments(points)) {
    for (const stay of stays) if (stay.from <= mid && mid < stay.to) meters[stay.userId] = (meters[stay.userId] ?? 0) + d;
  }
  return Object.fromEntries(Object.entries(meters).map(([id, m]) => [id, Math.round(m)]));
}
