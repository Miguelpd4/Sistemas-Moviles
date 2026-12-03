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

// iPhone (docs/ios.md). Con la cuenta de pago de Apple la app lee la pegatina (NFC) y la pegatina
// abre la app (Universal Link). Con un Apple ID gratis (Mac + Xcode) Apple no deja ninguna de las
// dos: EXPO_PUBLIC_IOS_FREE_TEAM=1 las quita para que se pueda firmar.
const iosFreeTeam = process.env.EXPO_PUBLIC_IOS_FREE_TEAM?.trim() === '1';

/** Quita los permisos de iOS que un Apple ID gratis (Personal Team) no puede firmar: NFC y avisos push. */
function withoutPaidEntitlements(config: ExpoConfig): ExpoConfig {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- igual que fs: app.config se ejecuta en Node.
  const { withEntitlementsPlist } = require('expo/config-plugins') as typeof import('expo/config-plugins');
  return withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['com.apple.developer.nfc.readersession.formats'];
    delete mod.modResults['aps-environment'];
    return mod;
  });
}

// Con un Apple ID gratis se quita lo que añaden los plugins. Se registra antes que ellos porque los
// cambios de los plugins se aplican del último registrado al primero: así este va el último.
export default (context: ConfigContext): ExpoConfig =>
  iosFreeTeam ? withoutPaidEntitlements(baseConfig(context)) : baseConfig(context);

const baseConfig = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'COPI',
  slug: 'copi',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  // copi:// lo usa Spotify para volver a la app (copi://spotify-auth)
  scheme: 'copi',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'es.uco.copi',
    supportsTablet: false,
    // Universal Link: https://<dominio>/c/<codigo> abre la app (la web sirve
    // /.well-known/apple-app-site-association con el Team ID, ver scripts/apple-app-site-association.js).
    associatedDomains: iosFreeTeam ? undefined : [`applinks:${webHost}`],
    config: { usesNonExemptEncryption: false },
  },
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
    [
      'react-native-nfc-manager',
      {
        nfcPermission: 'COPI lee la pegatina del coche para que entres en el viaje o te bajes.',
        // Solo «TAG»: Apple rechaza «NDEF» al subir la app y la pegatina se lee igual.
        includeNdefEntitlement: false,
      },
    ],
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
        // iPhone: seguir midiendo el viaje con la pantalla apagada (barra azul arriba).
        isIosBackgroundLocationEnabled: true,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
