import { useEffect, useState } from 'react';

import { errorMessage } from '@/lib/errors';
import { weatherKey, type Forecast } from '@/lib/weather';
import { fetchForecast } from '@/services/weather/openMeteo';

/** Cada cuánto se vuelve a pedir la previsión. */
const REFRESH_MS = 30 * 60_000;
/** Tras un error, cuándo se reintenta. */
const RETRY_MS = 2 * 60_000;

type Entry = { at: number; forecast: Forecast | null; promise: Promise<Forecast> | null };
/** Compartida por Viaje y el Modo conductor: el mismo destino se pide una vez cada 30 min. */
const cache = new Map<string, Entry>();

function load(lat: number, lon: number, force = false): Promise<Forecast> {
  const key = weatherKey(lat, lon);
  const entry = cache.get(key);
  if (entry?.promise) return entry.promise;
  if (!force && entry?.forecast && Date.now() - entry.at < REFRESH_MS) return Promise.resolve(entry.forecast);
  const promise = fetchForecast(lat, lon)
    .then((forecast) => {
      cache.set(key, { at: Date.now(), forecast, promise: null });
      return forecast;
    })
    .catch((err: unknown) => {
      cache.set(key, { at: entry?.at ?? 0, forecast: entry?.forecast ?? null, promise: null });
      throw err;
    });
  cache.set(key, { at: entry?.at ?? 0, forecast: entry?.forecast ?? null, promise });
  return promise;
}

/**
 * El tiempo en el destino (#83) con Open-Meteo: ahora y por horas, para sacar el de la llegada.
 * Se actualiza cada 30 min; si falla, se queda la última previsión y se reintenta a los 2 min.
 */
export function useDestinationWeather(dest: { lat: number; lon: number } | null) {
  const lat = dest?.lat ?? null;
  const lon = dest?.lon ?? null;
  const key = lat !== null && lon !== null ? weatherKey(lat, lon) : null;
  const [state, setState] = useState<{ key: string | null; forecast: Forecast | null; error: string | null }>({
    key: null,
    forecast: null,
    error: null,
  });

  useEffect(() => {
    if (lat === null || lon === null || key === null) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (force: boolean) => {
      load(lat, lon, force)
        .then((forecast) => {
          if (!active) return;
          setState({ key, forecast, error: null });
          timer = setTimeout(() => run(true), REFRESH_MS);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setState((current) => ({
            key,
            forecast: current.key === key ? current.forecast : null,
            error: errorMessage(err, 'No se ha podido consultar el tiempo.'),
          }));
          timer = setTimeout(() => run(true), RETRY_MS);
        });
    };
    run(false);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [lat, lon, key]);

  // Lo de otro destino no vale.
  const mine = state.key === key;
  return { forecast: mine ? state.forecast : null, error: mine ? state.error : null };
}
