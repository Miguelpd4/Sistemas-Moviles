import { normalizeCarCode } from './carCode';

/**
 * Bajarse del coche (#30): el pasajero toca la pegatina del coche al bajarse y deja de ir en el
 * viaje (RPC leave_session). Con el reparto por tramos (#75) paga solo los km que fue dentro.
 * Funciones puras para la pantalla.
 */

/** ¿Es la pegatina de este coche? Devuelve el mensaje de error, o null si vale. */
export function checkGetOffTag(readCode: string, carCode: string): string | null {
  const read = normalizeCarCode(readCode);
  const mine = normalizeCarCode(carCode);
  if (read === null) return 'Esta pegatina no es de COPI.';
  if (mine === null || read !== mine) {
    return `Esta pegatina es de otro coche (${read}). Acerca el móvil a la del coche en el que vas.`;
  }
  return null;
}

/** Qué pasa con lo que pagas al bajarte: antes de salir no pagas nada; en marcha, tus km. */
export function getOffSummary(started: boolean): string {
  return started
    ? 'Pagarás solo la gasolina de los km que has ido dentro. Cuando termine el viaje verás tu parte en Cuentas.'
    : 'Aún no habíais salido: no pagas nada de este viaje.';
}
