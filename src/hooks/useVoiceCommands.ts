import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/lib/errors';
import { parseVoiceCommand, voiceReply, type VoiceContext } from '@/lib/voice';
import { describeWeather, weatherAt } from '@/lib/weather';
import { speak } from '@/services/device/feedback';
import { skipSong } from '@/services/supabase/queue';
import { listenOnce, stopListening } from '@/services/voice/recognizer';
import type { Destination } from '@/services/supabase/sessions';

import type { DriverRoute } from './useDriverRoute';
import { useDestinationWeather } from './useDestinationWeather';
import type { YouTubeController } from './useYouTubeController';

type Input = {
  player: YouTubeController;
  nowPlaying: { id: string; title: string; artist: string } | null;
  musicGame: boolean;
  destination: Destination | null;
  route: DriverRoute;
  passengers: readonly string[];
  clock: string;
};

export type VoiceState = {
  listening: boolean;
  /** Lo último que se ha oído y lo que se ha respondido, para enseñarlo en grande. */
  heard: string | null;
  reply: string | null;
  error: string | null;
  talk: () => void;
};

/**
 * Botón «Hablar» del Modo conductor (#37): escucha una orden, hace lo que se pide con la música
 * (saltar con la RPC skip_song, pausa, seguir, desde el principio) y responde en voz alta (llegada,
 * canción, tiempo, pasajeros, hora). Mientras escucha, la música se pausa para que se le oiga bien.
 */
export function useVoiceCommands(input: Input): VoiceState {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { forecast } = useDestinationWeather(input.destination);
  // Lo que se lee al responder (sin volver a crear `talk` en cada render).
  const latest = useRef({ input, forecast });
  useEffect(() => {
    latest.current = { input, forecast };
  });
  useEffect(() => () => stopListening(), []);

  const talk = useCallback(() => {
    if (listening) {
      stopListening();
      return;
    }
    const { player } = latest.current.input;
    const wasPlaying = player.snapshot().state === 'playing';
    setListening(true);
    setError(null);
    setReply(null);
    if (wasPlaying) player.pause();
    void (async () => {
      let resumeMusic = wasPlaying;
      try {
        const alternatives = await listenOnce();
        if (alternatives.length === 0) {
          setHeard(null);
          setReply('No te he oído. Toca «Hablar» y di la orden.');
          return;
        }
        setHeard(alternatives[0] ?? null);
        const { input: now, forecast: weather } = latest.current;
        const point = weather ? ((now.route.arrivalAt !== null ? weatherAt(weather, now.route.arrivalAt, Date.now()) : null) ?? weather.current) : null;
        const ctx: VoiceContext = {
          song: now.nowPlaying,
          musicGame: now.musicGame,
          route:
            now.route.remainingS !== null && now.route.remainingM !== null && now.route.arrival !== null
              ? { remainingS: now.route.remainingS, remainingM: now.route.remainingM, arrival: now.route.arrival }
              : null,
          destination: now.destination?.name ?? null,
          weather: point && weather ? { tempC: point.tempC, label: describeWeather(point.code, point.isDay).label, arriving: point !== weather.current } : null,
          passengers: now.passengers,
          clock: now.clock,
        };
        const answer = voiceReply(parseVoiceCommand(alternatives), ctx);
        if (answer.action === 'saltar' && now.nowPlaying) {
          await skipSong(now.nowPlaying.id);
          resumeMusic = false; // Empieza la siguiente sola.
        } else if (answer.action === 'pausa') {
          resumeMusic = false;
        } else if (answer.action === 'seguir') {
          resumeMusic = true;
        } else if (answer.action === 'principio') {
          now.player.seek(0);
          resumeMusic = true;
        }
        setReply(answer.say);
        speak(answer.say);
      } catch (err) {
        const message = errorMessage(err, 'No se ha podido escuchar. Prueba otra vez.');
        setError(message);
        speak(message);
      } finally {
        if (resumeMusic) latest.current.input.player.play();
        setListening(false);
      }
    })();
  }, [listening]);

  return { listening, heard, reply, error, talk };
}
