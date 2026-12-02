import { useCallback, useEffect, useMemo, useState } from 'react';

import { AppError } from '@/lib/errors';
import {
  ARRIVAL_BET_SECONDS,
  arrivalSource,
  rankArrival,
  readArrivalAnswer,
  readArrivalPayload,
  readArrivalSolution,
  roundToMinute,
  validBet,
} from '@/lib/games/llegada';
import { betArrival, closeRound, leaveRound, rejoinRound, revealRound, startArrival } from '@/services/supabase/games';

import { useActiveRound } from './useActiveRound';
import { useNow } from './useNow';
import { useRouteOrigin } from './useRouteOrigin';
import { useSession } from './useSession';
import { useTripMetrics } from './useTripMetrics';
import { useTripRoute } from './useTripRoute';

export type ArrivalPhase = 'none' | 'betting' | 'waiting' | 'result';

/** Lo que se espera a la ruta antes de proponer la hora a ojo. */
const ROUTE_WAIT_MS = 12_000;

/**
 * «Kilómetro de oro» (#76): la apuesta del viaje, la hora que propone el mapa y las acciones
 * (empezar, apostar, «Hemos llegado» y cerrar). La ruta solo se calcula mientras hace falta la
 * propuesta: antes de empezar y mientras se apuesta. Si no hay destino o la ruta no sale (sin
 * ubicación, sin conexión), la hora la pone a ojo quien empieza: nunca se queda bloqueado.
 */
export function useArrivalBet() {
  const { sessionId, session, myId, isAdmin, send } = useSession();
  const { round, answers, myAnswer, answeredBy, solution, markAnswered, setMyAnswerLocal, leftBy, markLeft } = useActiveRound('llegada');
  const metrics = useTripMetrics();
  const now = useNow(1000);

  const endsAt = round?.ends_at ? Date.parse(round.ends_at) : null;
  const active = round?.status === 'activa';
  const phase: ArrivalPhase =
    round === null ? 'none' : !active ? 'result' : endsAt !== null && now < endsAt ? 'betting' : 'waiting';

  const destination = session?.destination ?? null;
  const needsRoute = destination !== null && session?.status !== 'finalizada' && (phase === 'none' || phase === 'betting');
  const carLat = metrics?.last_lat ?? null;
  const carLon = metrics?.last_lon ?? null;
  const car = useMemo(() => (carLat !== null && carLon !== null ? { lat: carLat, lon: carLon } : null), [carLat, carLon]);
  const { here, error: locationError } = useRouteOrigin(car, needsRoute);
  const { remainingS, error: routeError } = useTripRoute(needsRoute ? here : null, needsRoute ? destination : null);
  const eta = remainingS !== null ? roundToMinute(now + remainingS * 1000) : null;
  // Si la ruta tarda, se pasa a poner la hora a ojo (por destino: con otro destino se vuelve a esperar).
  const destKey = destination ? `${destination.lat},${destination.lon}` : null;
  const [waitedFor, setWaitedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!needsRoute || destKey === null || eta !== null) return;
    const timer = setTimeout(() => setWaitedFor(destKey), ROUTE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [needsRoute, destKey, eta]);
  const routeProblem = needsRoute && eta === null ? (locationError ?? routeError ?? null) : null;
  const source = arrivalSource({ hasDestination: destination !== null, eta, problem: routeProblem, waited: waitedFor === destKey && destKey !== null });

  const payload = useMemo(() => readArrivalPayload(round?.payload), [round?.payload]);
  const myBet = readArrivalAnswer(myAnswer?.answer);
  const arrivedAt = readArrivalSolution(solution);
  const results = useMemo(() => {
    if (arrivedAt === null) return [];
    const bets = answers.flatMap((row) => {
      const at = readArrivalAnswer(row.answer);
      return at === null ? [] : [{ userId: row.user_id, at }];
    });
    const points = new Map(answers.map((row) => [row.user_id, row.points]));
    // Los puntos son los del servidor; el puesto y la diferencia, los mismos que calcula él.
    return rankArrival(bets, arrivedAt).map((row) => ({ ...row, points: points.get(row.userId) ?? row.points }));
  }, [answers, arrivedAt]);

  /** Empieza las apuestas con la hora de referencia elegida (la del mapa o a ojo). */
  const start = useCallback(
    async (at: number) => {
      if (session?.status === 'finalizada') throw new AppError('El viaje ya ha terminado.', { code: 'TRIP_ALREADY_ENDED' });
      const reference = roundToMinute(at);
      if (!validBet(reference, Date.now())) throw new AppError('Elige una hora de llegada de aquí a 24 horas.', { code: 'INVALID_ETA' });
      await startArrival(sessionId, reference);
    },
    [session?.status, sessionId],
  );

  const bet = useCallback(
    async (at: number) => {
      if (round === null || myId === null) return;
      if (!validBet(at, Date.now())) throw new AppError('Elige una hora de llegada de aquí a 24 horas.', { code: 'INVALID_BET' });
      await betArrival(round.id, at);
      setMyAnswerLocal({ round_id: round.id, user_id: myId, answer: { at: new Date(at).toISOString() }, points: 0, created_at: new Date().toISOString() });
      markAnswered(myId);
      send('ronda', { roundId: round.id, userId: myId });
    },
    [round, myId, setMyAnswerLocal, markAnswered, send],
  );

  const arrive = useCallback(async () => {
    if (round !== null) await revealRound(round.id);
  }, [round]);

  const close = useCallback(async () => {
    if (round !== null) await closeRound(round.id);
  }, [round]);

  /** Salir del Kilómetro de oro (se quita tu apuesta) o volver mientras siga. */
  const setLeft = useCallback(
    async (left: boolean) => {
      if (round === null || myId === null) return;
      if (left) await leaveRound(round.id);
      else await rejoinRound(round.id);
      markLeft(myId, left);
      send('ronda', { roundId: round.id, userId: myId, left });
    },
    [round, myId, markLeft, send],
  );

  return {
    round,
    phase,
    now,
    eta,
    proposedAt: payload.etaAt,
    /** Destino de la ronda (o, antes de empezar, el del viaje). */
    destinationName: round !== null ? payload.destination : (destination?.name ?? null),
    /** Antes de empezar: de dónde sale la hora y por qué no hay ruta, si no la hay. */
    source,
    routeProblem,
    tripEnded: session?.status === 'finalizada',
    myBet,
    bettors: [...answeredBy].filter((id) => !leftBy.has(id)).length,
    iLeft: myId !== null && leftBy.has(myId),
    secondsLeft: endsAt !== null ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0,
    totalSeconds: ARRIVAL_BET_SECONDS,
    arrivedAt,
    results,
    canArrive: isAdmin,
    canClose: isAdmin || (round !== null && round.created_by === myId),
    start,
    bet,
    arrive,
    close,
    leave: () => setLeft(true),
    rejoin: () => setLeft(false),
  };
}

export type ArrivalBetState = ReturnType<typeof useArrivalBet>;
