import { useMemo } from 'react';

import type { LatLon } from '@/lib/route';

import { useMyLocation } from './useMyLocation';
import { useSession } from './useSession';

/**
 * Desde dónde se calcula la ruta hasta el destino (#29): la ubicación de este móvil y, si no la da,
 * la última del coche. En un viaje de demostración (#77) siempre la del coche, que es la que avanza.
 */
export function useRouteOrigin(car: LatLon | null, enabled = true): { here: LatLon | null; fromMe: boolean; demo: boolean; error: string | null } {
  const { session } = useSession();
  const demo = session?.isDemo === true;
  const me = useMyLocation(enabled && !demo);
  const lat = me.position?.lat ?? null;
  const lon = me.position?.lon ?? null;
  const fromMe = !demo && lat !== null && lon !== null;
  const here = useMemo(() => (fromMe && lat !== null && lon !== null ? { lat, lon } : car), [fromMe, lat, lon, car]);
  return { here, fromMe, demo, error: me.error };
}
