import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Notice } from '@/components/ui';
import { useDestinationWeather } from '@/hooks/useDestinationWeather';
import { useNow } from '@/hooks/useNow';
import { describeWeather, drivingWarning, formatTemp, weatherAt, weatherTint, type WeatherPoint } from '@/lib/weather';
import type { Destination } from '@/services/supabase/sessions';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type Props = {
  destination: Destination;
  /** Hora de llegada en ms y en reloj («18:40»), si ya hay ruta. */
  arrivalAt: number | null;
  arrival: string | null;
};

/**
 * El tiempo en el destino (#83), en Viaje: el de ahora y el previsto a la hora de llegada, con un
 * aviso si al llegar hay que conducir con cuidado (niebla, tormenta, nieve…) o coger paraguas.
 */
function DestinationWeatherBase({ destination, arrivalAt, arrival }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const now = useNow(60_000);
  const { forecast, error } = useDestinationWeather(destination);

  if (forecast === null) {
    return (
      <AppText variant="caption" color={colors.textSecondary}>
        {error ?? `Consultando el tiempo en ${destination.name}…`}
      </AppText>
    );
  }

  const later = arrivalAt !== null ? weatherAt(forecast, arrivalAt, now) : null;
  // Si se llega en menos de media hora, el de la llegada es el de ahora: se enseña una sola columna.
  const atArrival = later !== null && later !== forecast.current ? later : null;
  const warning = drivingWarning(atArrival ?? forecast.current);

  const column = (title: string, point: WeatherPoint) => {
    const sky = describeWeather(point.code, point.isDay);
    const accent = colors.accents[weatherTint(sky.icon)];
    const rain = point.rainProb !== null && point.rainProb >= 10 ? ` · ${Math.round(point.rainProb)}% lluvia` : '';
    return (
      <View style={styles.column} accessible accessibilityLabel={`${title}: ${formatTemp(point.tempC)}, ${sky.label}${rain}`}>
        <AppText variant="overline" color={colors.textSecondary}>
          {title}
        </AppText>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: accent.soft }]}>
            <MaterialCommunityIcons name={sky.icon} size={26} color={accent.text} />
          </View>
          <AppText variant="title">{formatTemp(point.tempC)}</AppText>
        </View>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
          {sky.label}
          {rain}
        </AppText>
      </View>
    );
  };

  return (
    <View style={styles.box}>
      <View style={styles.columns}>
        {column(atArrival ? 'Ahora allí' : `Ahora en ${destination.name}`, forecast.current)}
        {atArrival ? column(arrival ? `Al llegar · ${arrival}` : 'Al llegar', atArrival) : null}
      </View>
      {warning ? <Notice tone={warning.tone} message={warning.message} /> : null}
      {error ? (
        <AppText variant="caption" color={colors.textTertiary}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export const DestinationWeather = memo(DestinationWeatherBase);

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    box: { gap: spacing.sm, padding: spacing.sm + 4, borderRadius: radius.md, backgroundColor: c.surface },
    columns: { flexDirection: 'row', gap: spacing.md },
    column: { flex: 1, gap: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  });
