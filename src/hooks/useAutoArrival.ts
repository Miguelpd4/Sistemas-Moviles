import { useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/lib/errors';
import { shouldAutoArrive } from '@/lib/games/llegada';
import { speak } from '@/services/device/feedback';
import { revealRound } from '@/services/supabase/games';

import { useActiveRound } from './useActiveRound';
import { useNow } from './useNow';

/**
 * «Kilómetro de oro» (#76) en el Modo conductor: cuando el coche llega al destino (a menos de
 * ARRIVAL_RADIUS_M por la ruta) y las apuestas ya están cerradas, lo resuelve solo y lo dice en voz
 * alta. Así nadie tiene que acordarse de pulsar «¡Hemos llegado!». Solo lo hace el conductor.
 */
export function useAutoArrival(remainingM: number | null, enabled: boolean) {
  const { round } = useActiveRound('llegada');
  const now = useNow(5000);
  const doneRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const roundId = round?.id ?? null;
  const active = round?.status === 'activa';
  const endsAt = round?.ends_at ? Date.parse(round.ends_at) : null;
  const arrive = enabled && roundId !== null && shouldAutoArrive({ active, endsAt, now, remainingM });

  useEffect(() => {
    if (!arrive || roundId === null || doneRef.current === roundId) return;
    doneRef.current = roundId;
    revealRound(roundId)
      .then(() => {
        setError(null);
        speak('¡Habéis llegado! Ya se sabe quién ha ganado el Kilómetro de oro.');
      })
      .catch((err: unknown) => {
        // Se vuelve a intentar en la siguiente comprobación.
        doneRef.current = null;
        setError(errorMessage(err, 'No se ha podido resolver el Kilómetro de oro.'));
      });
  }, [arrive, roundId]);

  return { error };
}
