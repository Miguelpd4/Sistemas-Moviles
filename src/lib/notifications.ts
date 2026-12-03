/**
 * Notificaciones push (#36): a qué pantalla lleva cada aviso al tocarlo y qué se enseña en Perfil.
 * Funciones puras; el registro del móvil está en src/services/notifications/.
 */

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** Solo se abren estas pantallas desde un aviso (lo que manda la base de datos). */
const ALLOWED = [
  new RegExp(`^/resumen/${UUID}$`),
  new RegExp(`^/sala/${UUID}(/(musica|juegos|viaje|pagos))?$`),
  /^\/cuentas$/,
];

/** La ruta del aviso si es una de las permitidas; si no, null (no se abre nada raro). */
export function safeNotificationUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const path = url.trim().toLowerCase();
  return ALLOWED.some((pattern) => pattern.test(path)) ? path : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * La ruta de un aviso tocado. Según cómo llegó (con la app abierta, en segundo plano o cerrada),
 * expo-notifications la deja en `content.data.url`, dentro de `content.data.body` (JSON) o en el
 * mensaje de FCM (`trigger.remoteMessage.data.url`).
 */
export function urlFromNotification(request: unknown): string | null {
  if (!isRecord(request)) return null;
  const content = isRecord(request.content) ? request.content : {};
  const data = isRecord(content.data) ? content.data : {};
  const direct = safeNotificationUrl(data.url);
  if (direct) return direct;
  if (typeof data.body === 'string') {
    try {
      const parsed: unknown = JSON.parse(data.body);
      const nested = isRecord(parsed) ? safeNotificationUrl(parsed.url) : null;
      if (nested) return nested;
    } catch {
      // No era JSON.
    }
  }
  const trigger = isRecord(request.trigger) ? request.trigger : {};
  const remote = isRecord(trigger.remoteMessage) ? trigger.remoteMessage : {};
  const remoteData = isRecord(remote.data) ? remote.data : {};
  return safeNotificationUrl(remoteData.url);
}

/**
 * activadas · desactivadas (por la persona o sin permiso aún) · denegadas (el sistema no deja
 * volver a pedir el permiso) · no_disponible (web) · sin_configurar (APK compilado sin Firebase) ·
 * no_disponible_iphone (app de iPhone: los avisos salen por FCM y en iPhone harían falta APNs).
 */
export type PushStatus = 'activadas' | 'desactivadas' | 'denegadas' | 'no_disponible' | 'sin_configurar' | 'no_disponible_iphone';

/** Lo que dice Perfil de cada estado. */
export function pushStatusText(status: PushStatus): string {
  switch (status) {
    case 'activadas':
      return 'Te avisaremos aunque tengas COPI cerrada: cuando termine un viaje, si te toca ser DJ y si tienes pagos pendientes.';
    case 'desactivadas':
      return 'Actívalas para enterarte del final del viaje, de tu turno de DJ y de los pagos pendientes con la app cerrada.';
    case 'denegadas':
      return 'Las notificaciones de COPI están bloqueadas. Actívalas en los ajustes del móvil.';
    case 'no_disponible':
      return 'En la web no llegan notificaciones con la página cerrada. Los avisos de partida sí salen dentro de la sala.';
    case 'no_disponible_iphone':
      return 'En iPhone todavía no llegan notificaciones con COPI cerrada. Los avisos de partida sí salen dentro de la sala.';
    case 'sin_configurar':
      return 'Esta versión de COPI se compiló sin Firebase (falta google-services.json), así que no puede recibir notificaciones.';
  }
}
