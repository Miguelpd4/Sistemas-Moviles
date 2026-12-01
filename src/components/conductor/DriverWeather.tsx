import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useDestinationWeather } from '@/hooks/useDestinationWeather';
import { useNow } from '@/hooks/useNow';
import { describeWeather, drivingWarning, formatTemp, weatherAt, weatherTint } from '@/lib/weather';
import type { Destination } from '@/services/supabase/sessions';
import { driverColors, fonts, spacing, useTheme } from '@/theme';

type Props = { destination: Destination; arrivalAt: number | null };

/**
 * El tiempo al llegar (#83) en el Modo conductor: una línea grande, sin nada que tocar, y el aviso
 * de conducción si lo hay (niebla, tormenta, nieve…). Si falla, no enseña nada: no distrae.
 */
function DriverWeatherBase({ destination, arrivalAt }: Props) {
  const { colors } = useTheme();
  const now = useNow(60_000);
  const { forecast } = useDestinationWeather(destination);
  if (forecast === null) return null;
  const point = (arrivalAt !== null ? weatherAt(forecast, arrivalAt, now) : null) ?? forecast.current;
  const arriving = point !== forecast.current;
  const sky = describeWeather(point.code, point.isDay);
  const warning = drivingWarning(point);
  const accent = colors.accents[weatherTint(sky.icon)];
  const when = arriving ? 'al llegar' : 'allí ahora';

  return (
    <View style={styles.box} accessible accessibilityLabel={`${formatTemp(point.tempC)} ${when}, ${sky.label}. ${warning?.message ?? ''}`}>
      <View style={styles.row}>
        <MaterialCommunityIcons name={sky.icon} size={40} color={accent.text} />
        <AppText style={styles.temp} color={driverColors.text}>
          {formatTemp(point.tempC)}
        </AppText>
        <AppText variant="heading" color={driverColors.textSecondary} style={styles.flex} numberOfLines={2}>
          {when} · {sky.label}
        </AppText>
      </View>
      {warning?.tone === 'warning' ? (
        <View style={styles.row}>
          <Ionicons name="warning" size={24} color={colors.warning} />
          <AppText variant="bodyStrong" color={colors.warning} style={styles.flex}>
            {warning.message}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

export const DriverWeather = memo(DriverWeatherBase);

const styles = StyleSheet.create({
  box: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: driverColors.surfaceStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  temp: { fontFamily: fonts.black, fontSize: 36, lineHeight: 42 },
  flex: { flex: 1 },
});
