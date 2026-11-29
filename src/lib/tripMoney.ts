import { splitEqually } from './split';

/** Resumen del dinero de un viaje (#25) a partir de los gastos y los pagos que crea end_trip. */

export type MoneyExpense = { kind: string; amount_cents: number; paid_by: string };
export type MoneyPayment = { id?: string; from_user: string; to_user: string; amount_cents: number; status: string };

export type TripMoney = {
  totalCents: number;
  fuelCents: number;
  extrasCents: number;
  /**
   * Lo que le toca a cada uno. Con el reparto hecho sale de los pagos (lo que pagó, menos lo que
   * cobra, más lo que paga), así coincide siempre con settle_trip, también con el reparto por
   * tramos. Antes del reparto, a partes iguales.
   */
  shares: Record<string, number>;
  /** Todos los pagos del viaje (quién paga a quién). */
  payments: MoneyPayment[];
  /** Lo que yo tengo que pagar y a quién (pendiente o ya pagado). */
  iPay: MoneyPayment[];
  /** Lo que me tienen que pagar. */
  iReceive: MoneyPayment[];
};

/**
 * `participants`: los que iban al final del viaje. Sin pagos, el reparto usa el mismo orden que
 * end_trip (por id) para que el céntimo que sobra caiga en las mismas personas.
 */
export function tripMoney(
  expenses: readonly MoneyExpense[],
  payments: readonly MoneyPayment[],
  participants: readonly string[],
  myId: string | null,
): TripMoney {
  const fuelCents = expenses.filter((e) => e.kind === 'combustible').reduce((sum, e) => sum + e.amount_cents, 0);
  const totalCents = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
  const people = [
    ...new Set([...participants, ...expenses.map((e) => e.paid_by), ...payments.flatMap((p) => [p.from_user, p.to_user])]),
  ].sort();
  return {
    totalCents,
    fuelCents,
    extrasCents: totalCents - fuelCents,
    shares: payments.length > 0 ? sharesFromPayments(expenses, payments, people) : splitEqually(totalCents, people),
    payments: [...payments],
    iPay: myId === null ? [] : payments.filter((p) => p.from_user === myId),
    iReceive: myId === null ? [] : payments.filter((p) => p.to_user === myId),
  };
}

/** Lo que le tocó a cada uno según los pagos del reparto: pagado − cobrado + pagado a otros. */
function sharesFromPayments(
  expenses: readonly MoneyExpense[],
  payments: readonly MoneyPayment[],
  people: readonly string[],
): Record<string, number> {
  const shares: Record<string, number> = Object.fromEntries(people.map((id) => [id, 0]));
  const add = (id: string, cents: number) => {
    shares[id] = (shares[id] ?? 0) + cents;
  };
  for (const expense of expenses) add(expense.paid_by, expense.amount_cents);
  for (const payment of payments) {
    add(payment.to_user, -payment.amount_cents);
    add(payment.from_user, payment.amount_cents);
  }
  return shares;
}
