import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { AppError, toAppError } from '@/lib/errors';
import { urlFromNotification, type PushStatus } from '@/lib/notifications';
import { supabase } from '@/services/supabase/client';

/**
 * Notificaciones push (#36) en Android: canal «avisos», permiso, token de FCM guardado en
 * Supabase (RPC register_push_token) y la pantalla que abre cada aviso al tocarlo.
 * Los avisos los manda la Edge Function send-push; en la web se usa push.web.ts.
 * En iPhone no se activan: el token sería de APNs y send-push solo habla con FCM (docs/ios.md).
 */

const IPHONE = Platform.OS === 'ios';

type Notifications = typeof import('expo-notifications');

/** Si la persona las ha apagado en Perfil (no se vuelven a activar solas). */
const OFF_KEY = 'copi.push.apagadas';
const CHANNEL = 'avisos';

let loaded: Promise<Notifications> | null = null;
let currentToken: string | null = null;

/** Import diferido: si la app instalada se compiló sin el módulo, se avisa en vez de cerrarse. */
function notifications(): Promise<Notifications> {
  loaded ??= import('expo-notifications')
    .then((module) => {
      // Con la app abierta también se enseñan (por ejemplo, el turno de DJ desde otra pestaña).
      module.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      });
      return module;
    })
    .catch((error: unknown) => {
      loaded = null;
      throw new AppError('Esta versión de COPI no tiene notificaciones: hay que volver a compilar la app.', { details: error });
    });
  return loaded;
}

async function isOff(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(OFF_KEY)) === '1';
  } catch {
    return false;
  }
}

async function setOff(off: boolean): Promise<void> {
  try {
    if (off) await AsyncStorage.setItem(OFF_KEY, '1');
    else await AsyncStorage.removeItem(OFF_KEY);
  } catch {
    // Sin almacenamiento: se queda solo en esta sesión.
  }
}

/** El token de FCM de este móvil. Sin google-services.json al compilar, Firebase no arranca. */
async function deviceToken(module: Notifications): Promise<string> {
  try {
    const token = await module.getDevicePushTokenAsync();
    if (typeof token.data !== 'string' || token.data === '') throw new Error('token vacío');
    return token.data;
  } catch (error) {
    throw new AppError('Esta versión de COPI se compiló sin Firebase: no puede recibir notificaciones.', {
      code: 'PUSH_NOT_CONFIGURED',
      details: error,
    });
  }
}

async function saveToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  if (error) throw toAppError(error, 'No se han podido activar las notificaciones. Revisa la conexión.');
  currentToken = token;
}

/** Estado para Perfil. */
export async function getPushStatus(): Promise<PushStatus> {
  if (IPHONE) return 'no_disponible_iphone';
  const module = await notifications().catch(() => null);
  if (module === null) return 'sin_configurar';
  if (await isOff()) return 'desactivadas';
  const permission = await module.getPermissionsAsync();
  if (permission.granted) return 'activadas';
  return permission.canAskAgain ? 'desactivadas' : 'denegadas';
}

/** «Activar»: pide el permiso, guarda el token y deja de estar apagada. */
export async function enablePush(): Promise<PushStatus> {
  if (IPHONE) return 'no_disponible_iphone';
  const module = await notifications();
  await module.setNotificationChannelAsync(CHANNEL, {
    name: 'Avisos del viaje',
    importance: module.AndroidImportance.HIGH,
    lightColor: '#FF6A1A',
  });
  let permission = await module.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await module.requestPermissionsAsync();
  if (!permission.granted) return permission.canAskAgain ? 'desactivadas' : 'denegadas';
  try {
    await saveToken(await deviceToken(module));
  } catch (error) {
    if (error instanceof AppError && error.code === 'PUSH_NOT_CONFIGURED') return 'sin_configurar';
    throw error;
  }
  await setOff(false);
  return 'activadas';
}

/** Quita el token de este móvil en Supabase (sin tocar la preferencia). */
export async function forgetPushToken(): Promise<void> {
  if (IPHONE) return;
  const module = await notifications().catch(() => null);
  const token = currentToken ?? (module ? await deviceToken(module).catch(() => null) : null);
  if (token === null) return;
  const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
  if (error) throw toAppError(error, 'No se han podido desactivar las notificaciones. Revisa la conexión.');
  currentToken = null;
}

/** «Desactivar»: deja de recibirlas en este móvil hasta que se vuelvan a activar. */
export async function disablePush(): Promise<PushStatus> {
  await forgetPushToken();
  await setOff(true);
  return 'desactivadas';
}

/**
 * Al abrir la app con sesión: si ya tenía permiso y no las apagó, guarda el token (por si cambió
 * o es otra cuenta). Si FCM cambia el token, lo vuelve a guardar. Devuelve cómo dejar de escuchar.
 */
export async function syncPushToken(): Promise<() => void> {
  if (IPHONE) return () => undefined;
  const module = await notifications().catch(() => null);
  if (module === null || (await isOff())) return () => undefined;
  const permission = await module.getPermissionsAsync();
  if (!permission.granted) return () => undefined;
  await module
    .setNotificationChannelAsync(CHANNEL, { name: 'Avisos del viaje', importance: module.AndroidImportance.HIGH, lightColor: '#FF6A1A' })
    .catch(() => undefined);
  const token = await deviceToken(module).catch(() => null);
  if (token !== null) await saveToken(token).catch(() => undefined);
  const subscription = module.addPushTokenListener((next) => {
    if (typeof next.data === 'string') void saveToken(next.data).catch(() => undefined);
  });
  return () => subscription.remove();
}

/** Escucha los avisos tocados (también el que abrió la app) y llama a `open` con su pantalla. */
export async function onNotificationTap(open: (url: string) => void): Promise<() => void> {
  const module = await notifications().catch(() => null);
  if (module === null) return () => undefined;
  const last = await module.getLastNotificationResponseAsync().catch(() => null);
  if (last) {
    const url = urlFromNotification(last.notification.request);
    await module.clearLastNotificationResponseAsync().catch(() => undefined);
    if (url) open(url);
  }
  const subscription = module.addNotificationResponseReceivedListener((response) => {
    const url = urlFromNotification(response.notification.request);
    if (url) open(url);
  });
  return () => subscription.remove();
}
