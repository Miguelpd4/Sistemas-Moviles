/**
 * Tokens de diseño de COPI.
 *
 * Estilo «Noche · asfalto»: la app es oscura por defecto, un grafito frío como el asfalto de
 * noche, con el naranja de señalización (alta visibilidad) como único color de acción y el coche
 * (foto o silueta) como protagonista. Hay un modo claro con los mismos nombres de color, que se
 * elige en Perfil → Apariencia.
 *
 * Seña de identidad: la marca vial, un trazo naranja corto delante de los antetítulos y sobre la
 * pestaña activa (`RoadMark`). El relieve lo dan los bordes, no los resplandores.
 *
 * Contraste (WCAG 2.1):
 * - Oscuro: `text` sobre `background` 17:1; `textSecondary` 7,8:1; `textTertiary` 4,8:1 sobre
 *   `surface`; `primaryText` 7,7:1.
 * - Claro: `text` sobre `background` 16:1; `textSecondary` 7,0:1; `textTertiary` 4,7:1;
 *   `primaryText` 5,2:1.
 * - Sobre el naranja, texto casi negro (`textOnPrimary`): 6,8:1 en oscuro y 5,3:1 en claro, como
 *   una señal de tráfico. El blanco sobre naranja solo daba 2,9:1.
 * - `control` (borde de campos e interruptores) llega a 3:1 con el fondo, como pide WCAG 1.4.11.
 */

/**
 * Acentos secundarios: dan identidad a cada juego, estadística o estado informativo. El naranja
 * (`primary`) sigue siendo el único color de acción; los acentos nunca van en botones principales.
 * `solid` para iconos y rellenos, `soft` para fondos, `text` para texto sobre el fondo de la app.
 */
export type AccentName = 'blue' | 'violet' | 'teal' | 'pink' | 'amber' | 'green';
export type Accent = { solid: string; soft: string; text: string };

export type Palette = {
  background: string;
  /** Tarjetas sobre el fondo. */
  surface: string;
  /** Lo principal de cada pantalla (el coche, el formulario). */
  surfaceRaised: string;
  surfaceStrong: string;
  /** Tarjeta en el color contrario al tema. */
  inverse: string;
  inverseSoft: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  /** Texto e iconos sobre el naranja (`primary`): casi negro, como una señal. */
  textOnPrimary: string;
  textOnInverse: string;
  /** Blanco sobre rellenos de color que no son el naranja (avatares, acentos, fotos). */
  onColor: string;
  primary: string;
  primaryPressed: string;
  /** Naranja para texto sobre el fondo. */
  primaryText: string;
  primarySoft: string;
  /** Resplandor detrás del coche. */
  glow: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  border: string;
  borderStrong: string;
  /** Borde de campos de texto e interruptores apagados (≥ 3:1 con el fondo). */
  control: string;
  overlay: string;
  shadow: string;
  /** El QR siempre negro sobre blanco para que lo lea cualquier cámara. */
  qrDark: string;
  qrLight: string;
  /** Interior del coche visto desde arriba (plano de asientos). */
  cabin: string;
  /** Información neutra (consejos, datos) y avisos que no son error. */
  info: string;
  infoSoft: string;
  warning: string;
  warningSoft: string;
  accents: Record<AccentName, Accent>;
};

export const darkColors: Palette = {
  background: '#0B0D10',
  surface: '#14171C',
  surfaceRaised: '#1A1E24',
  surfaceStrong: '#252A32',
  inverse: '#F4F3F0',
  inverseSoft: '#E2E0DB',
  text: '#F4F3F0',
  textSecondary: '#A7ABB3',
  textTertiary: '#80858E',
  textOnPrimary: '#160B04',
  textOnInverse: '#0E0F11',
  onColor: '#FFFFFF',
  primary: '#FF6B1A',
  primaryPressed: '#E85A0C',
  primaryText: '#FF8A4C',
  primarySoft: '#2E1A0F',
  glow: '#3D1A08',
  success: '#3FD18A',
  successSoft: '#11291D',
  danger: '#FF6B63',
  dangerSoft: '#341615',
  border: '#232831',
  borderStrong: '#363C46',
  control: '#666D78',
  overlay: 'rgba(4, 5, 7, 0.72)',
  shadow: '#000000',
  qrDark: '#000000',
  qrLight: '#FFFFFF',
  cabin: '#0F1215',
  info: '#8DB5FF',
  infoSoft: '#131E33',
  warning: '#FFC95C',
  warningSoft: '#30240C',
  accents: {
    blue: { solid: '#4C8DFF', soft: '#131E33', text: '#8DB5FF' },
    violet: { solid: '#9B6BFF', soft: '#211833', text: '#BFA2FF' },
    teal: { solid: '#2EC4B6', soft: '#0E2826', text: '#6FE0D5' },
    pink: { solid: '#FF5C9A', soft: '#341522', text: '#FF94BC' },
    amber: { solid: '#FFB627', soft: '#30240C', text: '#FFC95C' },
    green: { solid: '#3FD18A', soft: '#11291D', text: '#73E3AB' },
  },
};

export const lightColors: Palette = {
  background: '#F3F1ED',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceStrong: '#E9E6E0',
  inverse: '#15171A',
  inverseSoft: '#2A2D31',
  text: '#15171A',
  textSecondary: '#5C5952',
  textTertiary: '#77736C',
  textOnPrimary: '#160B04',
  textOnInverse: '#FFFFFF',
  onColor: '#FFFFFF',
  primary: '#E8540A',
  primaryPressed: '#C94607',
  primaryText: '#C2410C',
  primarySoft: '#FCE6D8',
  glow: '#FFDCC7',
  success: '#2F8F5B',
  successSoft: '#DDF1E5',
  danger: '#C62828',
  dangerSoft: '#FBE4E4',
  border: '#E2DED7',
  borderStrong: '#CBC5BB',
  control: '#8A847A',
  overlay: 'rgba(14, 12, 10, 0.45)',
  shadow: '#2B2118',
  qrDark: '#000000',
  qrLight: '#FFFFFF',
  cabin: '#E9E6E0',
  info: '#1D4ED8',
  infoSoft: '#E3ECFE',
  warning: '#B45309',
  warningSoft: '#FEF1DA',
  accents: {
    blue: { solid: '#2563EB', soft: '#E3ECFE', text: '#1D4ED8' },
    violet: { solid: '#7C3AED', soft: '#EFE7FD', text: '#6D28D9' },
    teal: { solid: '#0F9488', soft: '#DDF4F1', text: '#0F766E' },
    pink: { solid: '#DB2777', soft: '#FCE4EF', text: '#BE185D' },
    amber: { solid: '#D97706', soft: '#FEF1DA', text: '#B45309' },
    green: { solid: '#16A34A', soft: '#DDF3E5', text: '#15803D' },
  },
};

/** Matrícula europea (banda azul con la E de España, fondo blanco y letras negras). */
export const plate = {
  band: '#0A3BA8',
  bandText: '#FFFFFF',
  stars: '#F7C600',
  background: '#FFFFFF',
  text: '#111111',
  placeholder: '#9A9A9A',
  border: '#1A1A1A',
} as const;

/** Colores de carrocería (src/lib/carColors.ts). */
export const carPaint = {
  blanco: '#F3F3F1',
  negro: '#1E1F21',
  gris: '#7D8186',
  plata: '#C3C6CA',
  rojo: '#B3261E',
  azul: '#1F4E9C',
  verde: '#2E6B45',
  amarillo: '#E7B416',
  naranja: '#E8540A',
  marron: '#6B4A33',
  beige: '#D8C8A6',
} as const;

/** Detalles de la silueta del coche (src/components/coche/CarSilhouette.tsx). */
export const carDrawing = {
  glassOnDark: '#D8E3EE',
  glassOnLight: '#3B4250',
  trimOnDark: '#FFFFFF',
  trimOnLight: '#9AA0A8',
  tyre: '#1B1B1D',
  hub: '#B9BEC5',
  headlight: '#F7D774',
  taillight: '#D9443A',
  outline: '#9AA0A8',
  groundShadow: '#000000',
} as const;

/** Modo conductor: siempre oscuro, tipografía muy grande, acentos naranja. */
export const driverColors = {
  background: '#000000',
  surface: '#16171A',
  surfaceStrong: '#24262A',
  text: '#FFFFFF',
  textSecondary: '#B5B7BC',
  accent: '#FF6A1A',
} as const;

/**
 * Fondos de los 12 personajes predefinidos (src/lib/avatars.ts).
 * Todos tienen contraste de al menos 3:1 con el icono blanco.
 */
export const avatarPalette = [
  '#E8540A',
  '#7C3AED',
  '#2563EB',
  '#0F766E',
  '#15803D',
  '#B45309',
  '#BE185D',
  '#1D4ED8',
  '#C2410C',
  '#4338CA',
  '#047857',
  '#9D174D',
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  /** Margen lateral de todas las pantallas en el móvil (en tablet y ordenador, `layout.gutterWide`). */
  gutter: 20,
  /** Separación entre secciones de una pantalla. */
  section: 28,
} as const;

/**
 * Esquinas contenidas: redondeadas pero firmes, como las piezas de un salpicadero. Las pastillas
 * (`pill`) quedan para chips, insignias y avatares; los botones usan `md`.
 */
export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  /** Tarjetas y hojas. */
  lg: 20,
  pill: 999,
} as const;

/**
 * Ancho de lectura en tablet y ordenador: la app no se estira de borde a borde, se centra como
 * una columna de móvil generosa.
 */
export const layout = {
  /** Ancho máximo del contenido de una pantalla. */
  maxContent: 680,
  /** Desde este ancho de ventana se usa el margen lateral amplio. */
  wideBreakpoint: 768,
  gutterWide: 32,
} as const;

/**
 * Duraciones de animación (ms). Las salidas van más rápido que las entradas; nada pasa de 400 ms
 * y todo se desactiva si el sistema pide reducir el movimiento.
 */
export const motion = {
  /** Pulsar, cambiar de color, pasar el ratón por encima. */
  fast: 120,
  /** Aparecer un elemento, cambiar de estado. */
  base: 220,
  /** Entradas de pantalla y elementos grandes. */
  slow: 340,
} as const;

/** Archivos de assets/fonts (Inter, licencia OFL). Se cargan en app/_layout.tsx. */
export const fonts = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  displayBold: 'InterDisplay-Bold',
  display: 'InterDisplay-ExtraBold',
  black: 'InterDisplay-Black',
} as const;

/**
 * Escala tipográfica. Con fuentes propias, el grosor lo da la familia (Android no elige el
 * archivo por `fontWeight`), así que aquí no se usa `fontWeight`.
 */
export const typography = {
  /** Números y titulares enormes: la hora, el total, el saludo. */
  hero: { fontFamily: fonts.black, fontSize: 48, lineHeight: 52, letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
  /** Titular de cada pantalla. */
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.9 },
  title: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 29, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 },
  /** Cifras protagonistas de tarjetas y estadísticas (km, euros, puntos). */
  stat: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, letterSpacing: -0.1 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23, letterSpacing: -0.1 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, letterSpacing: 0 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  /** Antetítulo en mayúsculas: «EN MARCHA», «TU COCHE». */
  overline: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase' },
  /** Letras de la matrícula. */
  plate: { fontFamily: fonts.black, fontSize: 22, lineHeight: 26, letterSpacing: 2 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Sombra para lo elevado: corta y baja, sin halos. En oscuro el relieve lo da sobre todo el borde. */
export function elevationFor(palette: Palette) {
  return {
    shadowColor: palette.shadow,
    shadowOpacity: palette === darkColors ? 0.45 : 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: palette === darkColors ? 0 : 3,
  } as const;
}
