import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, IconTile, PressableScale, type MciName, type Tint } from '@/components/ui';
import { spacing, useStyles, useTheme, type Palette } from '@/theme';

type Props = {
  icon: MciName;
  tint: Tint;
  title: string;
  subtitle: string;
  onPress: () => void;
  /** Línea fina encima para separarlo del anterior dentro del grupo. */
  divider?: boolean;
};

/**
 * Acceso rápido de Inicio: una fila de un grupo (icono de color, título, una línea y flecha), en
 * vez de una tarjeta suelta por acceso. Se resalta al pulsar y, en la web, con el ratón encima.
 */
function QuickActionBase({ icon, tint, title, subtitle, onPress, divider = false }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      scaleTo={1}
      style={styles.row}
      pressedStyle={{ backgroundColor: colors.surfaceStrong }}
      hoveredStyle={{ backgroundColor: colors.surfaceRaised }}
    >
      {divider ? <View style={styles.divider} /> : null}
      <IconTile icon={icon} tint={tint} size={38} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
    </PressableScale>
  );
}

export const QuickAction = memo(QuickActionBase);

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md - 2,
      minHeight: 64,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    // Empieza donde el texto, como en las listas de ajustes.
    divider: { position: 'absolute', top: 0, left: spacing.md + 38 + spacing.md - 2, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: c.borderStrong },
    text: { flex: 1, gap: 1 },
  });
