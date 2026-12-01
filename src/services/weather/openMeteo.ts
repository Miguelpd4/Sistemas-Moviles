import { AppError } from '@/lib/errors';
import { parseForecast, type Forecast } from '@/lib/weather';

/** Open-Meteo: previsión gratuita y sin clave (https://open-meteo.com). */
const API = 'https://api.open-meteo.com/v1/forecast';
const TIMEOUT_MS = 12_000;

/** El tiempo de ahora y la previsión por horas de hoy y mañana en un sitio. */
export async function fetchForecast(lat: number, lon: number): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: 'temperature_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m',
    hourly: 'temperature_2m,weather_code,is_day,precipitation_probability,wind_speed_10m,wind_gusts_10m,visibility',
    timeformat: 'unixtime',
    timezone: 'auto',
    forecast_days: '2',
    wind_speed_unit: 'kmh',
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API}?${params.toString()}`, { signal: controller.signal });
  } catch (error) {
    throw new AppError('No se ha podido consultar el tiempo. Revisa la conexión.', { details: error });
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new AppError('El servicio del tiempo no responde ahora. Se volverá a intentar en un rato.', { details: response.status });
  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new AppError('El servicio del tiempo ha respondido algo raro.', { details: error });
  }
  const forecast = parseForecast(data);
  if (forecast === null) throw new AppError('El servicio del tiempo ha respondido algo raro.');
  return forecast;
}
