# COPI · Toca. Sube. Viaja.

Trabajo de Sistemas Móviles (Universidad de Córdoba). COPI convierte un coche en una sala multijugador efímera: los pasajeros entran tocando una pegatina NFC (o escaneando un QR), comparten música, juegan y al final la app reparte los gastos.

- Contexto y decisiones del proyecto: [CLAUDE.md](CLAUDE.md)
- Planificación Scrum: [docs/planning.md](docs/planning.md) y actas en [docs/sprints/](docs/sprints/)
- Pantallas de referencia: [docs/diseno/](docs/diseno/)

## Qué hace

- **Entrar sin registrarse**: tocar la pegatina NFC del coche (abre la app en Android y en iPhone; sin la app, la web) o escanear el QR. Bienvenida, nombre y personaje, asiento y, si la sala es cerrada, espera de aprobación.
- **Sala en vivo**: quién va en cada asiento y quién está conectado, copiloto que gestiona la sala, «Pedir parada» y «Bajarme del coche» tocando la pegatina.
- **Música con YouTube dentro de COPI**: cola compartida, votos para saltar, turnos de DJ y control desde Música. Suena en el Modo conductor y nadie inicia sesión.
- **Juegos**: salas de juego a las que se une quien quiere.
  - Musicales: «Adivina la canción» (con las canciones del viaje o por géneros) y «¿Quién la ha puesto?».
  - Del camino: Trivial geolocalizado, Cazamatrículas y Bingo de carretera.
  - Otros: «¿Quién es más probable que…?» y «Kilómetro de oro».
  - Ranking del viaje.
- **Viaje**: GPS que mide la distancia, mapa en vivo con ruta y hora de llegada, el tiempo en el destino y modo demo sin coche.
- **Modo conductor**: pantalla única y oscura con la llegada, el tiempo, los pasajeros, el QR y el botón «Hablar» para dar órdenes por voz.
- **Gastos**: reparto por tramos (cada uno paga sus km, conductor incluido), peajes y parking con foto del ticket, pagos con PayPal.me o Bizum, y Cuentas con lo que debes y te deben.
- **Recuerdos**: Resumen con CO₂ ahorrado, Wrapped musical y tarjeta para compartir; historial, estadísticas y muro de fotos que se borra a los 7 días.
- **Notificaciones push** (Android): viaje terminado, turno de DJ y pagos pendientes.

## Stack

React Native con Expo (SDK 58) y expo-router, TypeScript estricto, estilos con `StyleSheet` y los tokens de `src/theme/`, Supabase como backend (Auth anónimo y con email, Postgres con RLS, Realtime, Storage, Edge Functions, pg_cron y pg_net). Integraciones sin clave: OpenStreetMap (Leaflet), OSRM, Nominatim, Open-Meteo, Wikipedia GeoSearch y la API de carburantes del Ministerio. Con clave: YouTube Data API v3 (en Supabase) y Firebase Cloud Messaging (notificaciones).

## Puesta en marcha

Requisitos: Node 20 o superior; para Android, Android Studio y un móvil con la depuración USB activada; para Supabase local, Docker.

### 1. Dependencias

```bash
npm install
npx expo install --fix     # ajusta los paquetes nativos a las versiones exactas del SDK 58
cp .env.example .env       # ya trae los valores públicos del proyecto (paso 3)
```

### 2. Supabase (una persona, una vez)

1. Crea el proyecto en [supabase.com](https://supabase.com) (región de la UE).
2. En *Authentication → Sign In / Providers*: activa **Anonymous sign-ins** y **Email**, y desactiva **Confirm email**.
3. Enlaza el proyecto y aplica las migraciones:

```bash
npx supabase login
npx supabase link --project-ref <ref-del-proyecto>
npx supabase db push
```

4. Edge Functions:
   - búsqueda de música en YouTube;
   - precio del combustible;
   - borrado de las fotos caducadas;
   - notificaciones push.

   La clave de YouTube se crea como explica [docs/youtube-google-cloud.md](docs/youtube-google-cloud.md), y el secreto de Firebase como explica [docs/notificaciones-push.md](docs/notificaciones-push.md):

```bash
npx supabase secrets set YOUTUBE_API_KEY=<clave de la YouTube Data API v3>
npx supabase functions deploy youtube-search
npx supabase functions deploy fuel-price
npx supabase functions deploy purge-memories --no-verify-jwt
npx supabase functions deploy send-push --no-verify-jwt
```

El secreto `FCM_SERVICE_ACCOUNT` (el JSON de la cuenta de servicio de Firebase) se pega en Supabase → Edge Functions → Secrets; no lo pongáis en la línea de comandos ni en el chat. Las tareas de pg_cron (borrado de recuerdos, recordatorio de deudas y cola de notificaciones) las crean las migraciones.

Para trabajar en local (con Docker): `npx supabase start`, `npx supabase db reset` (aplica las migraciones) y `npm run test:db` (pruebas pgTAP de RLS y RPC). Después de cambiar el esquema, regenera los tipos: `npx supabase gen types typescript --local > src/types/database.ts`.

### 3. Variables de entorno

`.env.example` ya trae los valores del proyecto (URL y clave publicable de Supabase y dominio de Vercel): basta con copiarlo a `.env`. Son todos públicos; la clave de YouTube y la clave `service_role` van solo en Supabase → Edge Functions → Secrets.

### 4. Web en Vercel (pasajeros con iPhone)

1. Importa el repositorio en Vercel. `vercel.json` ya indica el comando (`npx expo export --platform web`) y la carpeta (`dist`).
2. Copia las variables `EXPO_PUBLIC_*` del `.env` en *Settings → Environment Variables* de Vercel.
3. El dominio que te dé Vercel es el de `EXPO_PUBLIC_WEB_URL` y el que va en la pegatina. No lo cambiéis después.

### 5. App Android (development build, sin Expo Go)

```bash
npm run android            # compila e instala en el móvil conectado
npm start                  # el resto del tiempo basta con el servidor de desarrollo
```

Hay que recompilar solo al añadir un paquete nativo o cambiar `app.config.ts`. Para la versión que funciona sin ordenador (pruebas en coche y demo): `npx expo run:android --variant release --device`. Si compiláis en Windows, mirad la sección «Compilar en Windows» de [CLAUDE.md](CLAUDE.md).

**Notificaciones push:** copia el `google-services.json` del proyecto de Firebase en la raíz (junto a `app.config.ts`) antes de compilar y recompila con `npx expo prebuild --clean`. Sin él la app funciona igual, pero no recibe notificaciones. Pasos completos en [docs/notificaciones-push.md](docs/notificaciones-push.md).

**App Link (que la pegatina abra la app):**

1. Saca la huella SHA-256 del certificado de depuración:
   `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`
2. Pégala en `public/.well-known/assetlinks.json` (si alguien del equipo tiene otra distinta, añadid todas a la lista) y vuelve a publicar la web.
3. Comprueba en el móvil: `adb shell pm verify-app-links --re-verify es.uco.copi` y `adb shell pm get-app-links es.uco.copi` (debe salir `verified`).
4. Prueba sin pegatina: `adb shell am start -a android.intent.action.VIEW -d "https://<dominio>/c/DEMO2345"`.

### 5 bis. App de iPhone

La misma app compila para iPhone. Con la cuenta de pago de Apple (99 $/año) se compila en la nube con EAS, sin Mac (`eas build -p ios --profile iphone`), y lee la pegatina igual que en Android. Con un Apple ID gratis hace falta un Mac con Xcode, no hay NFC y la app dura 7 días instalada. Pasos en [docs/ios.md](docs/ios.md).

### 6. Pegatina NFC

En la app: *Mi coche* → crea tu cuenta y registra el coche → copia la URL de la tarjeta *Tu pegatina*. Grábala en una NTAG213/215 con la app NFC Tools (*Escribir → Añadir un registro → URL*).

### 7. Música con YouTube

La música se busca en YouTube y suena dentro de COPI, en el Modo conductor, sin que nadie inicie sesión. Solo hace falta la clave de YouTube en los secretos de Supabase: [docs/youtube-google-cloud.md](docs/youtube-google-cloud.md). Hay una prueba técnica en *Perfil → Prueba de YouTube*.

### 8. Sin coche

Para enseñar COPI sin moverse: pon un destino en Viaje y, al iniciar, elige «Viaje de demostración». El coche recorre la ruta solo y todo funciona como en un viaje real.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm start` | Servidor de desarrollo de Expo |
| `npm run android` | Compila e instala el development build en Android |
| `npm run web` | Abre la versión web |
| `npm run build:web` | Exporta la web estática a `dist/` (Vercel) |
| `npm run typecheck` | Comprueba los tipos con TypeScript |
| `npm run lint` | ESLint con la configuración de Expo |
| `npm test` | Pruebas de la lógica con Jest |
| `npm run test:db` | Pruebas pgTAP de la base de datos (Supabase local) |
| `npm run deps:fix` | Ajusta las versiones de los paquetes al SDK |

## Estructura

```
app/          rutas: (inicio), sala/[sessionId], conductor, resumen/[sessionId], c/[carCode], dev/ (pruebas)
src/          components, hooks, context, services, lib (lógica pura con pruebas), theme, types, config
supabase/     migraciones SQL con RLS, pruebas pgTAP y Edge Functions
public/       archivos que se publican tal cual en la web (.well-known/assetlinks.json)
docs/         planificación, diseño y actas de sprint
```
