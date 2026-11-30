import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useStyles, useTheme, type AccentName, type Palette } from '@/theme';

import { AppText } from './AppText';
import type { IconName } from './TabIcon';

type Props = {
  icon: IconName;
  /** Color del icono y su halo (naranja por defecto). */
  tint?: 'primary' | AccentName;
  title: string;
  description: string;
  /** Botón u otra acción para salir del estado vacío. */
  action?: ReactNode;
};

/**
 * Bloque sin contenido: qué va aquí y qué hacer ahora. Borde discontinuo, como una plaza de
 * aparcamiento libre: se lee como «aquí irá algo», no como una tarjeta más.
 */
export function EmptyState({ icon, title, description, action, tint = 'primary' }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const accent = tint === 'primary' ? { solid: colors.primary, soft: colors.primarySoft } : colors.accents[tint];
  return (
    <View style={styles.wrapper}>
      <View style={[styles.icon, { backgroundColor: accent.soft }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Ionicons name={icon} size={28} color={accent.solid} />
      </View>
      <AppText variant="heading" style={styles.center} accessibilityRole="header">
        {title}
      </AppText>
      <AppText color={colors.textSecondary} style={styles.center}>
        {description}
      </AppText>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    wrapper: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.lg,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.borderStrong,
    },
    icon: {
      width: 56,
      height: 56,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    center: { textAlign: 'center', maxWidth: 320 },
    action: { marginTop: spacing.md, alignSelf: 'stretch' },
  });
