# COPI en iPhone (app nativa)

La app de COPI también compila para iPhone, con las mismas pantallas que en Android. La versión
web sigue ahí para quien no tenga la app instalada.

Apple no deja instalar apps fuera de la App Store tan libremente como Android con un APK. Hay dos
caminos, según la cuenta de Apple que tengáis:

| | Cuenta de pago (Apple Developer Program, 99 $/año) | Apple ID gratis |
| --- | --- | --- |
| Hace falta un Mac | **No**: se compila en la nube con EAS | **Sí**, con Xcode |
| Leer la pegatina desde la app (Unirme, Bajarme) | Sí | **No** (Apple no deja NFC sin pagar) |
| La pegatina abre la app con COPI cerrada | Sí (Universal Link) | No: abre la web en Safari |
| Cuánto dura instalada | 1 año | **7 días**; después, volver a instalar desde el Mac |
| iPhones | Hasta 100 registrados | Los que conectéis al Mac |
| Notificaciones push | Todavía no (ver abajo) | No |

Todo lo demás funciona igual en los dos casos: sala, música con YouTube, juegos, GPS del viaje con
la pantalla apagada, mapa, gastos, pagos, voz en el Modo conductor, fotos y tarjeta para compartir.

Basta con una cuenta de pago para todo el grupo: los iPhones de los demás se registran en ella.

## Camino A · Cuenta de pago, sin Mac (recomendado)

Lo hace una persona con la cuenta de Apple Developer. Se necesita una cuenta gratuita de Expo
(expo.dev).

1. Instalar la herramienta y entrar en Expo:

   ```bash
   npm install -g eas-cli
   ```

   ```bash
   eas login
   ```

2. Enlazar el proyecto con Expo (solo la primera vez):

   ```bash
   eas init
   ```

   Como la configuración es `app.config.ts`, `eas init` no puede escribir en ella y da el
   `projectId`: hay que añadirlo a mano dentro de la configuración, `extra: { eas: { projectId: '…' } }`,
   y subir ese cambio.

3. Registrar cada iPhone del grupo. El comando da un enlace o un QR: cada persona lo abre en su
   iPhone con Safari e instala el perfil (Ajustes → Perfil descargado). Así Apple sabe en qué iPhones
   se puede instalar la app.

   ```bash
   eas device:create
   ```

4. Compilar en la nube. La primera vez pregunta por la cuenta de Apple y crea los certificados.
   Si pregunta por las notificaciones push, se puede decir que no.

   ```bash
   eas build -p ios --profile iphone
   ```

5. Al terminar (unos 15–20 min) EAS da un enlace y un QR. Cada uno lo abre en su iPhone y pulsa
   «Instalar». La primera vez hay que activar el Modo desarrollador: Ajustes → Privacidad y
   seguridad → Modo desarrollador (el iPhone se reinicia).

Si alguien se registra después, hay que repetir los pasos 3 y 4 (el perfil de la app lleva la
lista de iPhones).

### Que la pegatina abra la app (Universal Link)

1. Buscar el **Team ID** en developer.apple.com → Account → Membership details (10 letras y números).
   No es secreto.
2. Añadirlo en Vercel → el proyecto → Settings → Environment Variables: `APPLE_TEAM_ID` = el Team ID.
3. Volver a desplegar la web. `npm run build:web` escribe
   `/.well-known/apple-app-site-association` con `<TeamID>.es.uco.copi` (script
   `scripts/apple-app-site-association.js`). Comprobarlo abriendo
   `https://<dominio>/.well-known/apple-app-site-association`.
4. Instalar la app otra vez si ya estaba instalada: el iPhone descarga ese archivo al instalarla.

Con la app instalada, al acercar el iPhone a la pegatina sale un aviso arriba («Abrir en COPI»).
Sin la app, se abre la web en Safari como hasta ahora.

> El iPhone lee pegatinas sin abrir nada desde el iPhone XS. Del iPhone 7 al X se lee desde la app
> (botón «Unirme»).

### Simulador (opcional, solo con Mac)

`eas build -p ios --profile iphone-simulador` compila para el simulador de Xcode, sin cuenta de
Apple. Sirve para ver la app, pero sin NFC ni GPS real.

## Camino B · Apple ID gratis, con Mac

1. En el Mac: Xcode (App Store), Node 20 o posterior y CocoaPods (`brew install cocoapods`).
2. En la carpeta del proyecto, crear `.env` (copiar `.env.example`) y añadir:

   ```
   EXPO_PUBLIC_IOS_FREE_TEAM=1
   ```

   Así la app se compila sin NFC, sin Universal Link y sin push, que Apple no firma con un Apple ID gratis.
3. Conectar el iPhone por cable, aceptar «Confiar en este ordenador» y activar el Modo desarrollador
   (Ajustes → Privacidad y seguridad).
4. Compilar e instalar:

   ```bash
   npx expo run:ios --device --configuration Release
   ```

   La primera vez Xcode pide elegir el equipo: Xcode → Settings → Accounts → añadir el Apple ID, y
   en el proyecto `ios/COPI.xcworkspace` → Signing & Capabilities → Team → «(Personal Team)».
5. En el iPhone: Ajustes → General → VPN y gestión de dispositivos → confiar en el desarrollador.

La app deja de abrirse a los 7 días: se vuelve a instalar con el paso 4. Sin NFC, para entrar se
escanea el QR del conductor con la cámara (abre la web) o se usa la web directamente.

## Qué cambia en la app en iPhone

- **NFC** (`src/services/nfc/reader.ts`): `requestTechnology(NfcTech.Ndef)` abre la hoja del sistema
  «Listo para escanear» con el texto de COPI; «Cancelar» cuenta como cancelar y, si nadie acerca la
  pegatina en 60 s, se avisa. En iPhone el NFC no se apaga (no hay `isEnabled`). Con
  `EXPO_PUBLIC_IOS_FREE_TEAM=1` la app dice que no hay NFC y enseña la ayuda del QR.
- **Permiso de NFC**: solo `TAG` (`includeNdefEntitlement: false`): Apple rechaza `NDEF` al subir
  apps y la librería lee las pegatinas NTAG con una sesión de etiquetas, que basta con `TAG`.
- **GPS** (`src/services/location/tracking.ts`): modo en segundo plano `location`
  (`isIosBackgroundLocationEnabled`), barra azul mientras mide y GPS de navegación en coche. Hay que
  elegir «Siempre» en el permiso de ubicación (el iPhone lo pregunta en dos veces).
- **YouTube y mapa**: los mismos WebView que en Android (`allowsInlineMediaPlayback`).
- **Notificaciones push**: no se activan en iPhone (Perfil lo explica). `send-push` manda por FCM con
  el token del móvil, y en iPhone el token es de APNs. Para tenerlas haría falta la cuenta de pago,
  subir la clave APNs (.p8) a Firebase y usar `@react-native-firebase/messaging` para obtener un
  token de FCM en iPhone.

## Configuración

- `app.config.ts`: bloque `ios` (`es.uco.copi`, solo iPhone, `associatedDomains` con
  `applinks:<dominio>`, sin cifrado propio) y opciones de iOS de los plugins de NFC y ubicación.
  Con `EXPO_PUBLIC_IOS_FREE_TEAM=1` se quitan los permisos de NFC y push.
- `eas.json`: perfiles `iphone` (instalación interna), `iphone-simulador` y `apk` (Android en la
  nube). Llevan las variables públicas de `.env.example`; si cambia el dominio, cambiadlo también ahí.
- `vercel.json`: sirve `apple-app-site-association` como JSON.
- Para comprobar sin Mac lo que se genera: `npx expo prebuild -p ios --no-install` (en una copia del
  proyecto) y mirar `ios/COPI/COPI.entitlements` e `ios/COPI/Info.plist`.
