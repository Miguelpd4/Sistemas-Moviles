import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { onNotificationTap, syncPushToken } from '@/services/notifications/push';

import { useAuth } from './useAuth';

/**
 * Notificaciones push (#36), para el layout raíz: con sesión, guarda el token de este móvil si ya
 * estaban activadas, y al tocar un aviso abre su pantalla (resumen, Música o Cuentas).
 */
export function usePushNotifications(): void {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId === null) return;
    let stop: (() => void) | null = null;
    let active = true;
    void syncPushToken()
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch(() => undefined);
    return () => {
      active = false;
      stop?.();
    };
  }, [userId]);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let active = true;
    void onNotificationTap((url) => router.push(url as Href))
      .then((unsubscribe) => {
        if (active) stop = unsubscribe;
        else unsubscribe();
      })
      .catch(() => undefined);
    return () => {
      active = false;
      stop?.();
    };
  }, []);
}
