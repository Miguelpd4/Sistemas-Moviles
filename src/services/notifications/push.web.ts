import type { PushStatus } from '@/lib/notifications';

/**
 * En la web (iPhone) no hay notificaciones con la página cerrada sin instalarla como app y sin un
 * servicio aparte: se queda en los avisos dentro de la sala (#36).
 */
export async function getPushStatus(): Promise<PushStatus> {
  return 'no_disponible';
}

export async function enablePush(): Promise<PushStatus> {
  return 'no_disponible';
}

export async function disablePush(): Promise<PushStatus> {
  return 'no_disponible';
}

export async function forgetPushToken(): Promise<void> {
  // Nada que borrar en la web.
}

export async function syncPushToken(): Promise<() => void> {
  return () => undefined;
}

export async function onNotificationTap(): Promise<() => void> {
  return () => undefined;
}
