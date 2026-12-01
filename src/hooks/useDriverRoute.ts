import type { LatLon } from '@/lib/route';
import type { Destination } from '@/services/supabase/sessions';

import { useRouteOrigin } from './useRouteOrigin';
import { useTripRoute } from './useTripRoute';

/**
 * La ruta del Modo conductor (#29), calculada una sola vez para la hora de llegada (DriverEta) y
 * para el botón «Hablar» (#37): desde la ubicación del móvil (o la del coche) hasta el destino.
 */
export function useDriverRoute(destination: Destination | null, car: LatLon | null) {
  const { here, error: locationError } = useRouteOrigin(car, destination !== null);
  const { remainingM, remainingS, arrival, arrivalAt } = useTripRoute(here, destination);
  return { here, locationError, remainingM, remainingS, arrival, arrivalAt };
}

export type DriverRoute = ReturnType<typeof useDriverRoute>;
