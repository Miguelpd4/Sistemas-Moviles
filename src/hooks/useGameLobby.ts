import { useCallback, useEffect, useState } from 'react';

import { errorMessage } from '@/lib/errors';
import { toLobby, type Lobby } from '@/lib/games/lobby';
import { getActiveLobby } from '@/services/supabase/lobbies';

import { useSession } from './useSession';

/**
 * La sala de juego del viaje (abierta o jugando), al día por el canal de la sala (evento `lobby`).
 * Cuando se cierra, vuelve a null.
 */
export function useGameLobby() {
  const { sessionId, on } = useSession();
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      getActiveLobby(sessionId)
        .then((next) => {
          setLobby(next);
          setError(null);
        })
        .catch((err: unknown) => setError(errorMessage(err, 'No se ha podido cargar la sala del juego.'))),
    [sessionId],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(
    () =>
      on('lobby', (change) => {
        const next = toLobby(change.new as Record<string, unknown>);
        if (next === null || next.sessionId !== sessionId) return;
        setLobby((current) => {
          if (next.status === 'cerrada') return current?.id === next.id ? null : current;
          return next;
        });
      }),
    [on, sessionId],
  );
  useEffect(() => on('status', (status) => status === 'conectado' && void reload()), [on, reload]);

  return { lobby, error, reload };
}
