import type { TabsScreenOptions } from 'expo-router/js-tabs';
import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, layout, useTheme } from '@/theme';

/**
 * Estilo común de las barras inferiores (fuera y dentro del viaje): superficie propia separada del
 * contenido por un borde fino, pestaña activa con la marca vial naranja y etiquetas legibles.
 * Respeta la zona segura inferior.
 */
export function useTabBarOptions(): TabsScreenOptions {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // En tablet y ordenador las pestañas se juntan en el centro, a la par que el contenido.
  const sidePadding = Math.max(0, (width - layout.maxContent) / 2);
  return useMemo(
    () => ({
      headerShown: false,
      sceneStyle: { backgroundColor: colors.background },
      tabBarActiveTintColor: colors.primaryText,
      tabBarInactiveTintColor: colors.textTertiary,
      tabBarStyle: {
        backgroundColor: colors.background,
        borderTopColor: colors.border,
        borderTopWidth: 1,
        elevation: 0,
        height: 66 + insets.bottom,
        paddingTop: 7,
        paddingBottom: Math.max(insets.bottom, 8),
        paddingHorizontal: sidePadding,
      },
      tabBarItemStyle: { gap: 2 },
      tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11, marginTop: 1, letterSpacing: 0.1 },
    }),
    [colors, insets.bottom, sidePadding],
  );
}
