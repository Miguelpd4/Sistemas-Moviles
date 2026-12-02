import { isVisitorId, newVisitorId, readUtmSource } from '@/lib/visits';
import { supabase } from '@/services/supabase/client';

/** Identificador al azar de este navegador (no es la cuenta ni la IP). */
const VISITOR_KEY = 'copi.visitante';

function visitorId(): string {
  try {
    const saved = window.localStorage.getItem(VISITOR_KEY);
    if (isVisitorId(saved)) return saved;
    const id = newVisitorId();
    window.localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    // Sin almacenamiento (modo privado estricto): cuenta igual, aunque no se pueda deduplicar.
    return newVisitorId();
  }
}

/**
 * Plan de redes: si la web se abre con `?utm_source=<red>` (enlace de una bio), apunta la visita
 * (una por persona, red y día, RPC `track_visit`). Si falla, no pasa nada: no molesta a quien entra.
 */
export async function trackVisitFromUrl(): Promise<void> {
  if (typeof window === 'undefined') return;
  const source = readUtmSource(window.location.search);
  if (source === null) return;
  try {
    await supabase.rpc('track_visit', { p_visitor: visitorId(), p_source: source, p_path: window.location.pathname });
  } catch {
    // Sin conexión o sin servidor: se pierde esta visita, nada más.
  }
}
