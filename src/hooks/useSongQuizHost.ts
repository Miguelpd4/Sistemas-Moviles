import { useCallback, useEffect, useRef, useState } from 'react';

import { RESUME_GRACE_MS, readSongClip, resumePlan } from '@/lib/games/adivinaCancion';
import { AppError, errorMessage } from '@/lib/errors';
import { getRounds, getSongClip, songClipStarted, type RoundRow } from '@/services/supabase/games';

import { useSession } from './useSession';
import type { YouTubeController } from './useYouTubeController';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Lo que tarda como mucho YouTube en empezar a sonar un vídeo recién puesto. */
const START_TIMEOUT_MS = 6000;
/** Cada cuánto se revisa si hay una partida musical en marcha. */
const TICK_MS = 500;
/** Entre una ronda y la siguiente («Otra canción») la música no vuelve: espera este tiempo. */
const RESUME_AFTER_MS = 3000;

/** Juegos en los que suena un fragmento y la cola se para mientras dura la partida. */
const MUSIC_GAMES = new Set(['adivina_cancion', 'quien_la_puso']);

type MusicRound = Pick<RoundRow, 'id' | 'game' | 'status' | 'ends_at'>;

/** Cada cuánto se mira, mientras suena el fragmento, si hay que cortarlo. */
const CUT_CHECK_MS = 200;

/** Espera a que el reproductor diga que suena (o a que pase `timeout`, o a que haya que cortar). */
async function waitUntilPlaying(player: YouTubeController, timeout: number, cut: () => boolean): Promise<void> {
  const until = Date.now() + timeout;
  while (Date.now() < until && !cut()) {
    const { state } = player.snapshot();
    if (state === 'playing' || state === 'error') return;
    await wait(250);
  }
}

/** Espera `ms` o hasta que haya que cortar, lo que pase antes. */
async function waitOrCut(ms: number, cut: () => boolean): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until && !cut()) await wait(Math.min(CUT_CHECK_MS, Math.max(0, until - Date.now())));
}

const isLive = (round: MusicRound) => round.status === 'activa' || round.status === 'revelada';
const needsClip = (round: MusicRound) =>
  round.status === 'activa' && (round.ends_at === null || new Date(round.ends_at).getTime() > Date.now());

export type SongQuizHostState = {
  /** Hay una partida musical: la cola está en pausa y el reproductor es del juego. */
  playing: boolean;
  /** Suena ahora mismo el fragmento de 10 s. */
  clip: boolean;
  error: string | null;
};

/**
 * Juegos musicales en el móvil del conductor: «Adivina la canción» (#21) y «¿Quién la ha puesto?»
 * (#22). Mientras haya una partida (ronda en marcha o con el resultado a la vista) la cola se para;
 * en cada ronda pide el fragmento (solo el conductor puede), lo pone 10 s desde el segundo elegido,
 * avisa al servidor en cuanto suena (`song_clip_started`, desde ahí hay 10 s para responder) y lo
 * para (antes si todos han respondido o empieza otra ronda: suena la nueva al momento). Cuando se
 * termina el juego, vuelve la canción de la cola por donde iba.
 */
export function useSongQuizHost(player: YouTubeController, enabled: boolean, nowPlayingId: string | null = null): SongQuizHostState {
  const { sessionId, on, send } = useSession();
  const [holding, setHolding] = useState(false);
  const [clip, setClip] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roundsRef = useRef(new Map<string, MusicRound>());
  const handledRef = useRef(new Set<string>());
  const holdRef = useRef<{ trackId: string | null; progressMs: number; isPlaying: boolean } | null>(null);
  const offSinceRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const nowPlayingRef = useRef(nowPlayingId);
  const mountedRef = useRef(true);

  useEffect(() => {
    nowPlayingRef.current = nowPlayingId;
  }, [nowPlayingId]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const remember = useCallback((row: RoundRow) => {
    if (!row.id || !MUSIC_GAMES.has(row.game)) return;
    roundsRef.current.set(row.id, { id: row.id, game: row.game, status: row.status, ends_at: row.ends_at });
  }, []);

  /**
   * ¿Hay que cortar el fragmento de esta ronda? Sí si ya no está en marcha (han respondido todos o
   * se ha terminado) o si ya hay otra ronda esperando su fragmento: entonces suena el de la nueva.
   */
  const shouldCut = useCallback((roundId: string) => {
    const round = roundsRef.current.get(roundId);
    if (!mountedRef.current || round === undefined || round.status !== 'activa') return true;
    return [...roundsRef.current.values()].some((other) => other.id !== roundId && needsClip(other) && !handledRef.current.has(other.id));
  }, []);

  /** Pone el fragmento de una ronda, avisa de que suena y lo para a los 10 s (o antes, si se acaba la ronda). */
  const playClip = useCallback(
    async (roundId: string) => {
      const cut = () => shouldCut(roundId);
      setClip(true);
      setError(null);
      try {
        const fragment = readSongClip(await getSongClip(roundId));
        if (fragment === null) throw new AppError('No se ha podido preparar el fragmento.');
        player.load(fragment.trackId, fragment.positionMs / 1000);
        // Los 10 s cuentan desde que de verdad suena (YouTube tarda un poco en cargar).
        await waitUntilPlaying(player, START_TIMEOUT_MS, cut);
        if (!cut()) {
          await songClipStarted(roundId);
          await waitOrCut(fragment.clipMs, cut);
        }
        if (!mountedRef.current) return;
        player.pause();
      } catch (err) {
        // Si la ronda ya se cerró, no hay nada que poner: no es un error para el conductor.
        if (!(err instanceof AppError && err.code === 'ROUND_CLOSED')) {
          setError(errorMessage(err, 'No se ha podido poner el fragmento.'));
        }
      } finally {
        if (mountedRef.current) setClip(false);
      }
    },
    [player, shouldCut],
  );

  /** Vuelve la canción de la cola por donde iba (o nada, si no sonaba). */
  const resume = useCallback(async () => {
    const plan = resumePlan(holdRef.current);
    holdRef.current = null;
    if (plan.kind === 'resume') {
      player.load(plan.trackId, plan.positionMs / 1000);
      // Mientras vuelve a cargar, el reproductor de la cola espera un poco.
      await wait(RESUME_GRACE_MS);
    }
    if (mountedRef.current) setHolding(false);
  }, [player]);

  const tick = useCallback(() => {
    if (busyRef.current) return;
    const rounds = [...roundsRef.current.values()];
    const live = rounds.some(isLive);

    if (live) {
      offSinceRef.current = null;
      if (holdRef.current === null) {
        // Empieza la partida: se para la cola y se apunta por dónde iba.
        const now = player.snapshot();
        holdRef.current = { trackId: now.videoId, progressMs: now.progressMs, isPlaying: now.state === 'playing' };
        if (now.state === 'playing') player.pause();
        setHolding(true);
        send('ahora_suena', { queueId: nowPlayingRef.current, progressMs: now.progressMs, durationMs: now.durationMs, isPlaying: false });
      }
      const next = rounds.find((round) => needsClip(round) && !handledRef.current.has(round.id));
      if (next) {
        handledRef.current.add(next.id);
        busyRef.current = true;
        void playClip(next.id).finally(() => {
          busyRef.current = false;
        });
      }
      return;
    }

    if (holdRef.current !== null) {
      // Se acabó el juego: si en 3 s no empieza otra ronda, vuelve la música.
      offSinceRef.current ??= Date.now();
      if (Date.now() - offSinceRef.current >= RESUME_AFTER_MS) {
        offSinceRef.current = null;
        busyRef.current = true;
        void resume().finally(() => {
          busyRef.current = false;
        });
      }
    }
  }, [player, playClip, resume, send]);

  // Rondas nuevas y cambios (revelada, cerrada) por el canal de la sala.
  useEffect(() => {
    if (!enabled) return;
    return on('round', (change) => {
      const row = change.new as RoundRow;
      if (row.id && row.session_id === sessionId) remember(row);
    });
  }, [enabled, on, sessionId, remember]);

  // Por si la partida empezó antes de abrir el Modo conductor.
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    getRounds(sessionId)
      .then((rows) => {
        if (active) rows.forEach(remember);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled, sessionId, remember]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [enabled, tick]);

  return { playing: holding || clip, clip, error };
}
