import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración de Expo (sustituye a app.json). Es un .ts para poder leer el dominio de la web
 * desde .env: con él se registra el App Link que hace que la pegatina abra la app en Android.
 * Expo carga .env antes de leer este archivo.
 */
// En las pruebas (Jest) no hace falta .env: se usa un dominio de ejemplo.
const webUrl =
  process.env.EXPO_PUBLIC_WEB_URL?.trim() || (process.env.NODE_ENV === 'test' ? 'https://copi.example' : undefined);
if (!webUrl) {
  throw new Error(
    'Falta EXPO_PUBLIC_WEB_URL en .env (por ejemplo https://copi-uco.vercel.app). Copia .env.example a .env y rellénalo.',
  );
}
const webHost = /^https:\/\/([^/?#:]+)/i.exec(webUrl)?.[1]?.toLowerCase();
if (!webHost) {
  throw new Error(`EXPO_PUBLIC_WEB_URL debe empezar por https:// (ahora vale "${webUrl}").`);
}

// Notificaciones push (#36): el archivo de Firebase del proyecto (Firebase → Configuración del
// proyecto → Android). Sin él la app compila igual, pero no recibe notificaciones.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- app.config se ejecuta en Node; así no hacen falta los tipos de Node.
const { existsSync } = require('fs') as { existsSync: (path: string) => boolean };
const googleServicesFile = existsSync('./google-services.json') ? './google-services.json' : undefined;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'COPI',
  slug: 'copi',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  // copi:// lo usa Spotify para volver a la app (copi://spotify-auth)
  scheme: 'copi',
  userInterfaceStyle: 'automatic',
  android: {
    package: 'es.uco.copi',
    // Logo: la «C» de carretera en asfalto sobre naranja. Los PNG salen de
    // marketing/marca/fuente (bash marketing/marca/fuente/render.sh).
    adaptiveIcon: {
      backgroundColor: '#FF6B1A',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    googleServicesFile,
    // App Link: https://<dominio>/c/<codigo> abre la app directamente (verificado con assetlinks.json)
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: webHost, pathPrefix: '/c/' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    output: 'single',
    bundler: 'metro',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0B0D10',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
      },
    ],
    'react-native-nfc-manager',
    [
      'expo-notifications',
      {
        icon: './assets/images/android-icon-monochrome.png',
        color: '#FF6B1A',
        defaultChannel: 'avisos',
      },
    ],
    [
      'expo-speech-recognition',
      {
        microphonePermission: 'COPI usa el micrófono cuando pulsas «Hablar» en el Modo conductor.',
        speechRecognitionPermission: 'COPI entiende tus órdenes de voz en el Modo conductor.',
      },
    ],
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        photosPermission: 'COPI usa tus fotos para tu personaje y la foto de tu coche.',
        cameraPermission: 'COPI usa la cámara para la foto de tu personaje y de tu coche.',
      },
    ],
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'COPI usa tu ubicación durante el viaje para medir la distancia y repartir los gastos.',
        locationWhenInUsePermission: 'COPI usa tu ubicación para medir la distancia del viaje.',
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
