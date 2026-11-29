import { toBlob } from 'html-to-image';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';

import { AppError } from '@/lib/errors';

export type ShareOptions = { fileName: string; title: string; message: string };
export type ShareResult = 'shared' | 'downloaded';

/** 324 px × 3,33 ≈ 1080 px de ancho. */
const PIXEL_RATIO = 1080 / 324;

/**
 * Tarjeta del viaje (#78) en la web: la vista se convierte en PNG con html-to-image y se comparte
 * con el menú del navegador (Safari en iPhone, Chrome en Android); si el navegador no deja
 * compartir archivos, se descarga.
 */
export async function shareView(ref: RefObject<HostInstance | null>, options: ShareOptions): Promise<ShareResult> {
  // En la web, la vista de React Native es un elemento del DOM.
  const node = ref.current as unknown as HTMLElement | null;
  if (node === null) throw new AppError('La tarjeta aún no está lista. Espera un momento.');
  let blob: Blob | null;
  try {
    blob = await toBlob(node, { pixelRatio: PIXEL_RATIO, cacheBust: true });
  } catch (err) {
    throw new AppError('No se ha podido crear la imagen del viaje.', { details: err });
  }
  if (blob === null) throw new AppError('No se ha podido crear la imagen del viaje.');
  const file = new File([blob], options.fileName, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: options.title, text: options.message });
      return 'shared';
    } catch (err) {
      // Cerrar el menú de compartir no es un error.
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
      throw new AppError('No se ha podido compartir la imagen.', { details: err });
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = options.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
