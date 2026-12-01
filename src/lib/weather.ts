/**
 * El tiempo en el destino (#83) con Open-Meteo: lectura de la respuesta, descripción de los
 * códigos WMO en español, previsión a la hora de llegada y avisos para conducir. Funciones puras:
 * la petición está en src/services/weather/openMeteo.ts.
 */

/** Un momento de la previsión (o el tiempo actual). */
export type WeatherPoint = {
  /** Instante en ms. */
  time: number;
  tempC: number;
  /** Código WMO del cielo (0 despejado … 99 tormenta con granizo). */
  code: number;
  isDay: boolean;
  /** Probabilidad de lluvia en %, si la hay. */
  rainProb: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  visibilityM: number | null;
};

export type Forecast = { current: WeatherPoint; hourly: WeatherPoint[] };

/** Nombre de un icono de MaterialCommunityIcons. */
export type WeatherIcon =
  | 'weather-sunny'
  | 'weather-night'
  | 'weather-partly-cloudy'
  | 'weather-night-partly-cloudy'
  | 'weather-cloudy'
  | 'weather-fog'
  | 'weather-rainy'
  | 'weather-pouring'
  | 'weather-snowy-rainy'
  | 'weather-snowy'
  | 'weather-snowy-heavy'
  | 'weather-hail'
  | 'weather-lightning-rainy';

/** Qué cielo es un código WMO, en palabras y con su icono (de día o de noche). */
export function describeWeather(code: number, isDay = true): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Despejado', icon: isDay ? 'weather-sunny' : 'weather-night' };
  if (code === 1) return { label: 'Casi despejado', icon: isDay ? 'weather-sunny' : 'weather-night' };
  if (code === 2) return { label: 'Algunas nubes', icon: isDay ? 'weather-partly-cloudy' : 'weather-night-partly-cloudy' };
  if (code === 3) return { label: 'Nublado', icon: 'weather-cloudy' };
  if (code === 45 || code === 48) return { label: 'Niebla', icon: 'weather-fog' };
  if (code === 51 || code === 53 || code === 55) return { label: 'Llovizna', icon: 'weather-rainy' };
  if (code === 56 || code === 57) return { label: 'Llovizna helada', icon: 'weather-snowy-rainy' };
  if (code === 61) return { label: 'Lluvia débil', icon: 'weather-rainy' };
  if (code === 63) return { label: 'Lluvia', icon: 'weather-rainy' };
  if (code === 65) return { label: 'Lluvia fuerte', icon: 'weather-pouring' };
  if (code === 66 || code === 67) return { label: 'Lluvia helada', icon: 'weather-snowy-rainy' };
  if (code === 71) return { label: 'Nieve débil', icon: 'weather-snowy' };
  if (code === 73) return { label: 'Nieve', icon: 'weather-snowy' };
  if (code === 75) return { label: 'Nieve fuerte', icon: 'weather-snowy-heavy' };
  if (code === 77) return { label: 'Granizo fino', icon: 'weather-hail' };
  if (code === 80) return { label: 'Chubascos', icon: 'weather-rainy' };
  if (code === 81) return { label: 'Chubascos fuertes', icon: 'weather-pouring' };
  if (code === 82) return { label: 'Chubascos muy fuertes', icon: 'weather-pouring' };
  if (code === 85 || code === 86) return { label: 'Chubascos de nieve', icon: 'weather-snowy-heavy' };
  if (code === 95) return { label: 'Tormenta', icon: 'weather-lightning-rainy' };
  if (code === 96 || code === 99) return { label: 'Tormenta con granizo', icon: 'weather-hail' };
  return { label: 'Tiempo variable', icon: 'weather-partly-cloudy' };
}

/** Color de identidad de cada cielo (acentos del tema): sol ámbar, lluvia azul, tormenta violeta… */
export function weatherTint(icon: WeatherIcon): 'amber' | 'blue' | 'violet' | 'teal' {
  if (icon === 'weather-sunny' || icon === 'weather-partly-cloudy') return 'amber';
  if (icon === 'weather-lightning-rainy' || icon === 'weather-hail') return 'violet';
  if (icon === 'weather-rainy' || icon === 'weather-pouring' || icon === 'weather-snowy-rainy') return 'blue';
  return 'teal';
}

/** «22°» (redondeado; «-0°» se queda en «0°»). */
export function formatTemp(tempC: number): string {
  const rounded = Math.round(tempC);
  return `${rounded === 0 ? 0 : rounded}°`;
}

const HOUR_MS = 3_600_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const at = (list: unknown, i: number): unknown => (Array.isArray(list) ? list[i] : undefined);

/**
 * Lee la respuesta de Open-Meteo pedida con `timeformat=unixtime` (horas en segundos). Null si no
 * trae al menos el tiempo actual con temperatura y código.
 */
export function parseForecast(data: unknown): Forecast | null {
  if (!isRecord(data) || !isRecord(data.current)) return null;
  const c = data.current;
  const time = num(c.time);
  const tempC = num(c.temperature_2m);
  const code = num(c.weather_code);
  if (time === null || tempC === null || code === null) return null;
  const current: WeatherPoint = {
    time: time * 1000,
    tempC,
    code,
    isDay: c.is_day !== 0,
    rainProb: num(c.precipitation_probability),
    windKmh: num(c.wind_speed_10m),
    gustKmh: num(c.wind_gusts_10m),
    visibilityM: num(c.visibility),
  };
  const h = isRecord(data.hourly) ? data.hourly : {};
  const times = Array.isArray(h.time) ? h.time : [];
  const hourly: WeatherPoint[] = [];
  times.forEach((raw, i) => {
    const t = num(raw);
    const temp = num(at(h.temperature_2m, i));
    const wmo = num(at(h.weather_code, i));
    if (t === null || temp === null || wmo === null) return;
    hourly.push({
      time: t * 1000,
      tempC: temp,
      code: wmo,
      isDay: at(h.is_day, i) !== 0,
      rainProb: num(at(h.precipitation_probability, i)),
      windKmh: num(at(h.wind_speed_10m, i)),
      gustKmh: num(at(h.wind_gusts_10m, i)),
      visibilityM: num(at(h.visibility, i)),
    });
  });
  // La probabilidad de lluvia y la visibilidad solo vienen por horas: las de ahora, de la hora más cercana.
  const nearest = hourly.reduce<WeatherPoint | null>(
    (best, point) => (best === null || Math.abs(point.time - current.time) < Math.abs(best.time - current.time) ? point : best),
    null,
  );
  if (nearest !== null && Math.abs(nearest.time - current.time) <= HOUR_MS) {
    current.rainProb ??= nearest.rainProb;
    current.visibilityM ??= nearest.visibilityM;
  }
  return { current, hourly };
}


/**
 * El tiempo en un momento: si es dentro de menos de media hora, el actual; si no, la hora de la
 * previsión más cercana (como mucho a hora y media). Null si la previsión no llega hasta ahí.
 */
export function weatherAt(forecast: Forecast, atMs: number, nowMs: number): WeatherPoint | null {
  if (Math.abs(atMs - nowMs) < HOUR_MS / 2) return forecast.current;
  let best: WeatherPoint | null = null;
  for (const point of forecast.hourly) {
    if (best === null || Math.abs(point.time - atMs) < Math.abs(best.time - atMs)) best = point;
  }
  return best !== null && Math.abs(best.time - atMs) <= 1.5 * HOUR_MS ? best : null;
}

export type DrivingWarning = { tone: 'warning' | 'info'; message: string };

/** Rachas a partir de las que se avisa (km/h). */
export const STRONG_GUSTS_KMH = 70;
/** Visibilidad por debajo de la que se avisa (m). */
export const LOW_VISIBILITY_M = 1000;
/** Probabilidad de lluvia a partir de la que se sugiere el paraguas (%). */
export const UMBRELLA_RAIN_PROB = 60;

/**
 * Aviso para la llegada, el más importante primero: tormenta, hielo, nieve, niebla o poca
 * visibilidad, lluvia fuerte y rachas (para conducir con cuidado); si no, el paraguas si es
 * probable que llueva. Null si no hay nada que decir.
 */
export function drivingWarning(point: WeatherPoint): DrivingWarning | null {
  const { code } = point;
  if (code >= 95) return { tone: 'warning', message: 'Tormenta al llegar: más distancia de seguridad y menos velocidad.' };
  if (code === 56 || code === 57 || code === 66 || code === 67) {
    return { tone: 'warning', message: 'Lluvia helada al llegar: cuidado con el hielo en la carretera.' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { tone: 'warning', message: 'Nieve al llegar: conduce despacio y mira si hacen falta cadenas.' };
  }
  if (code === 45 || code === 48 || (point.visibilityM !== null && point.visibilityM < LOW_VISIBILITY_M)) {
    return { tone: 'warning', message: 'Niebla o poca visibilidad al llegar: enciende las luces y baja la velocidad.' };
  }
  if (code === 65 || code === 81 || code === 82) {
    return { tone: 'warning', message: 'Lluvia fuerte al llegar: más distancia de seguridad.' };
  }
  if (point.gustKmh !== null && point.gustKmh >= STRONG_GUSTS_KMH) {
    return { tone: 'warning', message: `Rachas de ${Math.round(point.gustKmh)} km/h al llegar: sujeta bien el volante.` };
  }
  const rainy = (code >= 51 && code <= 63) || code === 80;
  if (rainy || (point.rainProb !== null && point.rainProb >= UMBRELLA_RAIN_PROB)) {
    return { tone: 'info', message: 'Es probable que llueva al llegar: coged paraguas.' };
  }
  return null;
}

/** Clave de caché de un sitio (unos 1 km de precisión: el tiempo no cambia en menos). */
export function weatherKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}
