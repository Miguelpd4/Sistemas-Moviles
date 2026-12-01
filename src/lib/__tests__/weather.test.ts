import { describeWeather, drivingWarning, formatTemp, parseForecast, weatherAt, weatherKey, type WeatherPoint } from '../weather';

const H = 3_600_000;
const T0 = 1_764_590_400; // segundos

const response = {
  current: { time: T0, temperature_2m: 18.4, weather_code: 2, is_day: 1, wind_speed_10m: 12, wind_gusts_10m: 25 },
  hourly: {
    time: [T0, T0 + 3600, T0 + 7200, T0 + 10800],
    temperature_2m: [18, 19.6, 21, null],
    weather_code: [2, 61, 95, 0],
    is_day: [1, 1, 1, 0],
    precipitation_probability: [10, 70, 90, 0],
    wind_speed_10m: [12, 15, 30, 5],
    wind_gusts_10m: [25, 30, 80, 10],
    visibility: [24000, 9000, 3000, 24000],
  },
};

const point = (over: Partial<WeatherPoint> = {}): WeatherPoint => ({
  time: 0,
  tempC: 20,
  code: 0,
  isDay: true,
  rainProb: 0,
  windKmh: 10,
  gustKmh: 20,
  visibilityM: 20000,
  ...over,
});

describe('el tiempo en el destino', () => {
  it('describe los códigos WMO, de día y de noche', () => {
    expect(describeWeather(0)).toEqual({ label: 'Despejado', icon: 'weather-sunny' });
    expect(describeWeather(0, false).icon).toBe('weather-night');
    expect(describeWeather(2, false).icon).toBe('weather-night-partly-cloudy');
    expect(describeWeather(45).label).toBe('Niebla');
    expect(describeWeather(65)).toEqual({ label: 'Lluvia fuerte', icon: 'weather-pouring' });
    expect(describeWeather(99).label).toBe('Tormenta con granizo');
    expect(describeWeather(42).label).toBe('Tiempo variable');
  });

  it('formatea la temperatura sin decimales', () => {
    expect(formatTemp(18.4)).toBe('18°');
    expect(formatTemp(-0.3)).toBe('0°');
    expect(formatTemp(-3.6)).toBe('-4°');
  });

  it('lee la respuesta de Open-Meteo y se salta las horas incompletas', () => {
    const forecast = parseForecast(response);
    expect(forecast?.current).toMatchObject({ time: T0 * 1000, tempC: 18.4, code: 2, isDay: true, gustKmh: 25, rainProb: 10, visibilityM: 24000 });
    expect(forecast?.hourly).toHaveLength(3);
    expect(forecast?.hourly[1]).toMatchObject({ time: (T0 + 3600) * 1000, code: 61, rainProb: 70, visibilityM: 9000 });
    expect(parseForecast({})).toBeNull();
    expect(parseForecast({ current: { time: T0 } })).toBeNull();
    expect(parseForecast(null)).toBeNull();
  });

  it('a la hora de llegada usa la hora de la previsión más cercana', () => {
    const forecast = parseForecast(response);
    if (!forecast) throw new Error('sin previsión');
    const now = T0 * 1000;
    expect(weatherAt(forecast, now + 10 * 60_000, now)).toBe(forecast.current);
    expect(weatherAt(forecast, now + 1.2 * H, now)?.code).toBe(61);
    expect(weatherAt(forecast, now + 2.4 * H, now)?.code).toBe(95);
    expect(weatherAt(forecast, now + 6 * H, now)).toBeNull();
  });

  it('avisa de lo que importa al volante, lo más grave primero', () => {
    expect(drivingWarning(point({ code: 95, gustKmh: 90 }))?.message).toMatch(/^Tormenta/);
    expect(drivingWarning(point({ code: 66 }))?.message).toMatch(/hielo/);
    expect(drivingWarning(point({ code: 73 }))?.message).toMatch(/^Nieve/);
    expect(drivingWarning(point({ code: 45 }))?.tone).toBe('warning');
    expect(drivingWarning(point({ code: 3, visibilityM: 400 }))?.message).toMatch(/visibilidad/);
    expect(drivingWarning(point({ code: 82 }))?.message).toMatch(/^Lluvia fuerte/);
    expect(drivingWarning(point({ gustKmh: 75.4 }))?.message).toBe('Rachas de 75 km/h al llegar: sujeta bien el volante.');
  });

  it('sugiere el paraguas si es probable que llueva y calla si hace bueno', () => {
    expect(drivingWarning(point({ code: 61 }))).toEqual({ tone: 'info', message: 'Es probable que llueva al llegar: coged paraguas.' });
    expect(drivingWarning(point({ code: 3, rainProb: 65 }))?.tone).toBe('info');
    expect(drivingWarning(point({ code: 1, rainProb: 20 }))).toBeNull();
    expect(drivingWarning(point({ code: 2, rainProb: null, gustKmh: null, visibilityM: null }))).toBeNull();
  });

  it('agrupa sitios cercanos en la misma clave', () => {
    expect(weatherKey(37.38912, -5.98443)).toBe('37.39,-5.98');
    expect(weatherKey(37.3889, -5.9849)).toBe(weatherKey(37.39, -5.98));
  });
});
