import { useEffect, useMemo, useRef, useState } from 'react';

import { kmAboard, stayOf, tripShares, type ExtraExpense, type Stay, type TrackPoint } from '@/lib/stretches';
import { getTripPoints } from '@/services/supabase/trip';

import { useNow } from './useNow';
import { useSession } from './useSession';
import { useTripMetrics } from './useTripMetrics';

/**
 * Reparto por tramos en vivo: lo que le tocaría a cada uno si el viaje terminara ahora, con la
 * gasolina repartida por los km que lleva cada uno en el coche. Los puntos GPS se piden de nuevo
 * (solo los nuevos) cada vez que el conductor sube un lote.
 */
export function useTripShares(fuelCents: number, extras: readonly ExtraExpense[]) {
  const { sessionId, session, members } = useSession();
  const metrics = useTripMetrics();
  const now = useNow(15_000);
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const lastId = useRef(0);
  const updatedAt = metrics?.updated_at ?? null;
  const running = session?.status === 'en_curso';

  useEffect(() => {
    if (!running) return;
    let active = true;
    getTripPoints(sessionId, lastId.current)
      .then((rows) => {
        // Si otra petición ya trajo estos puntos, no se repiten.
        const first = rows[0];
        const last = rows[rows.length - 1];
        if (!active || !first || !last || first.id <= lastId.current) return;
        lastId.current = last.id;
        const fresh = rows.map((row) => ({ lat: row.lat, lon: row.lon, accuracy: row.accuracy_m, at: Date.parse(row.recorded_at) }));
        setPoints((list) => [...list, ...fresh]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [sessionId, running, updatedAt]);

  const startedAt = session?.startedAt ? Date.parse(session.startedAt) : null;
  const stays = useMemo<Stay[]>(() => {
    if (startedAt === null) return [];
    return members
      .map((member) =>
        stayOf(
          { userId: member.user_id, status: member.status, joinedAt: Date.parse(member.joined_at), leftAt: member.left_at ? Date.parse(member.left_at) : null },
          startedAt,
          now,
        ),
      )
      .filter((stay): stay is Stay => stay !== null);
  }, [members, startedAt, now]);

  return useMemo(
    () => ({
      shares: tripShares({ fuelCents, extras, points, stays }),
      km: kmAboard(points, stays),
      stays,
    }),
    [fuelCents, extras, points, stays],
  );
}
