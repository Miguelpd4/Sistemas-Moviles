/** En Android no hay enlaces de las redes con utm_source: no se apunta nada (ver visits.web.ts). */
export async function trackVisitFromUrl(): Promise<void> {
  // Nada que hacer en la app nativa.
}
