import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

type Props = {
  /** Largo del trazo; el grosor es fijo. */
  width?: number;
  color?: string;
};

/**
 * Marca vial: un trazo naranja corto, como la línea discontinua de la carretera. Es la seña de
 * identidad de COPI: va delante de los antetítulos y sobre la pestaña activa. Es decorativa.
 */
function RoadMarkBase({ width = 14, color }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.mark, { width, backgroundColor: color ?? colors.primary }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none"
    />
  );
}

export const RoadMark = memo(RoadMarkBase);

const styles = StyleSheet.create({ mark: { height: 3, borderRadius: 2 } });
