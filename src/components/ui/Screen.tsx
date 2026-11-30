import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { layout, spacing, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  /** Las pantallas con barra inferior no necesitan margen seguro abajo. */
  edges?: Edge[];
  background?: string;
  /** Tirar hacia abajo para recargar. */
  refreshing?: boolean;
  onRefresh?: () => void;
};

/**
 * Contenedor base de pantalla: fondo del tema, márgenes seguros y scroll. En tablet y ordenador el
 * contenido no se estira: se centra con un ancho de lectura (`layout.maxContent`) y márgenes más amplios.
 */
export function Screen({ children, edges = ['top'], background, refreshing = false, onRefresh }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= layout.wideBreakpoint;
  return (
    <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: background ?? colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, wide && styles.wide]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: layout.maxContent,
    alignSelf: 'center',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  wide: { paddingHorizontal: layout.gutterWide, paddingTop: spacing.xl },
});
