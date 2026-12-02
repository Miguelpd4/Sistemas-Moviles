import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/** La C es un arco de carretera de 260° (r 280, abierto a la derecha) en un lienzo de 1024. */
const ROAD = 'M692 297.5 A280 280 0 1 0 692 726.5';
/** Encuadre que centra la C en su cuadrado, igual que el icono de la app. */
const VIEW_BOX = '-118 -56 1136 1136';
/** Por debajo de este tamaño la línea discontinua no se distingue y solo se dibuja la curva. */
const MIN_SIZE_FOR_LANE = 24;

/**
 * La marca de COPI: el icono de la app en pequeño. Una «C» que es una curva de carretera, en
 * oscuro sobre naranja, con la línea discontinua de la marca vial.
 */
function BrandMarkBase({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24), backgroundColor: colors.primary, overflow: 'hidden' }}
      accessibilityLabel="COPI"
      accessibilityRole="image"
    >
      <Svg width={size} height={size} viewBox={VIEW_BOX}>
        <Path d={ROAD} fill="none" stroke={colors.textOnPrimary} strokeWidth={200} />
        {size >= MIN_SIZE_FOR_LANE ? (
          <Path
            d={ROAD}
            fill="none"
            stroke={colors.primary}
            strokeWidth={28}
            strokeLinecap="round"
            strokeDasharray="66 75.2"
            strokeDashoffset={103.6}
          />
        ) : null}
      </Svg>
    </View>
  );
}

export const BrandMark = memo(BrandMarkBase);
