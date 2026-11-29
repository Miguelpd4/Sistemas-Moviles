import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { AppError } from '@/lib/errors';

export type ShareOptions = { fileName: string; title: string; message: string };
export type ShareResult = 'shared' | 'downloaded';

/** Tamaño de la imagen: 1080 × 1920 (historias de Instagram y estados de WhatsApp). */
const WIDTH = 1080;
const HEIGHT = 1920;

/**
 * Tarjeta del viaje (#78) en Android: se captura la vista como PNG y se abre el menú de compartir
 * del sistema (WhatsApp, Instagram, guardar…). La versión web está en shareImage.web.ts.
 */
export async function shareView(ref: RefObject<HostInstance | null>, options: ShareOptions): Promise<ShareResult> {
  if (ref.current === null) throw new AppError('La tarjeta aún no está lista. Espera un momento.');
  if (!(await Sharing.isAvailableAsync())) throw new AppError('Este móvil no deja compartir imágenes desde COPI.');
  let uri: string;
  try {
    uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: WIDTH, height: HEIGHT, fileName: options.fileName.replace(/\.png$/, '') });
  } catch (err) {
    throw new AppError('No se ha podido crear la imagen del viaje.', { details: err });
  }
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: options.title, UTI: 'public.png' });
  return 'shared';
}
