/**
 * Botón «Hablar» del Modo conductor (#37): qué orden ha dicho el conductor y qué le responde la
 * app en voz alta. Funciones puras; el reconocimiento está en src/services/voice/ y las acciones,
 * en useVoiceCommands.
 */

export type VoiceIntent =
  | 'saltar'
  | 'pausa'
  | 'seguir'
  | 'principio'
  | 'llegada'
  | 'cancion'
  | 'tiempo'
  | 'pasajeros'
  | 'hora'
  | 'ayuda'
  | 'desconocida';

/** Minúsculas, sin tildes ni signos: «¿Cuánto falta?» → «cuanto falta». */
export function normalizeSpeech(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Frases de cada orden, ya normalizadas. Van en orden: la primera que encaja gana (por eso «pon la
 * canción desde el principio» va antes que «pon la música»).
 */
const PATTERNS: readonly (readonly [Exclude<VoiceIntent, 'desconocida'>, RegExp])[] = [
  ['ayuda', /\b(ayuda|que (puedo|se puede) decir|que sabes hacer|opciones)\b/],
  ['principio', /\b(desde el principio|otra vez|vuelve a empezar|empieza de nuevo|reinicia|repite la cancion|anterior)\b/],
  ['saltar', /\b(salta|saltar|siguiente|pasa (la|esta|de)|quita (la|esta) cancion|otra cancion|cambia (la|de) cancion|next)\b/],
  ['seguir', /\b(quita|quitar) la pausa\b/],
  ['pausa', /\b(pausa|pausar|para (la musica|la cancion|esto)|detener|deten|silencio|calla)\b/],
  ['seguir', /\b(sigue|seguir|continua|continuar|reanuda|reanudar|pon (la )?musica|dale|play|quita la pausa)\b/],
  ['llegada', /\b(cuanto (falta|queda|tardamos)|cuando llegamos|a que hora llegamos|hora de llegada|cuantos (kilometros|km)|llegamos)\b/],
  ['cancion', /\b(que (cancion|suena|esta sonando|es esto)|quien canta|como se llama (la|esta) cancion)\b/],
  ['tiempo', /\b(que tiempo|tiempo hace|va a llover|llueve|temperatura|hace frio|hace calor)\b/],
  ['pasajeros', /\b(cuantos (somos|vamos|pasajeros)|quien (va|viene|esta)|pasajeros)\b/],
  ['hora', /\b(que hora es|la hora)\b/],
];

/** La orden de lo que se ha oído (el reconocedor da varias versiones: vale la primera que encaje). */
export function parseVoiceCommand(alternatives: readonly string[]): VoiceIntent {
  for (const raw of alternatives) {
    const text = normalizeSpeech(raw);
    if (text === '') continue;
    for (const [intent, pattern] of PATTERNS) if (pattern.test(text)) return intent;
  }
  return 'desconocida';
}

export const VOICE_HELP =
  'Puedes decir: salta la canción, pausa, sigue, desde el principio, cuánto falta, qué suena, qué tiempo hace o cuántos somos.';

/** Lo que la app sabe en el momento de responder. */
export type VoiceContext = {
  song: { title: string; artist: string } | null;
  /** Hay una partida musical: la música es del juego y no se toca. */
  musicGame: boolean;
  route: { remainingS: number; remainingM: number; arrival: string } | null;
  destination: string | null;
  weather: { tempC: number; label: string; arriving: boolean } | null;
  passengers: readonly string[];
  /** «17:15». */
  clock: string;
};

/** Duración para decirla en voz alta: «1 hora y 5 minutos», «menos de un minuto». */
export function spokenDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'menos de un minuto';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h === 0 ? '' : h === 1 ? '1 hora' : `${h} horas`;
  const mins = m === 0 ? '' : m === 1 ? '1 minuto' : `${m} minutos`;
  return hours && mins ? `${hours} y ${mins}` : hours || mins;
}

/** Distancia en voz alta: «850 metros», «12 kilómetros». */
export function spokenDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(0, Math.round(meters / 50) * 50)} metros`;
  const km = Math.round(meters / 1000);
  return km === 1 ? '1 kilómetro' : `${km} kilómetros`;
}

/** Lista en castellano: «Bea, Carlos y Dani». */
export function spokenList(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
}

export type VoiceAction = 'saltar' | 'pausa' | 'seguir' | 'principio';

/**
 * Qué hacer y qué decir. `action` es lo que hay que hacer con la música (si se puede); `say`, la
 * respuesta en voz alta, corta para no distraer.
 */
export function voiceReply(intent: VoiceIntent, ctx: VoiceContext): { action: VoiceAction | null; say: string } {
  const musicIntent = intent === 'saltar' || intent === 'pausa' || intent === 'seguir' || intent === 'principio';
  if (musicIntent) {
    if (ctx.musicGame) return { action: null, say: 'Ahora la música es del juego. Espera a que termine.' };
    if (ctx.song === null) return { action: null, say: 'No suena nada. Los pasajeros pueden añadir canciones en Música.' };
    const say = { saltar: 'Vale, siguiente canción.', pausa: 'Música en pausa.', seguir: 'Seguimos.', principio: 'Desde el principio.' }[intent];
    return { action: intent, say };
  }
  switch (intent) {
    case 'llegada':
      if (ctx.destination === null) return { action: null, say: 'No hay destino. Tu copiloto puede ponerlo en Viaje.' };
      if (ctx.route === null) return { action: null, say: `Todavía estoy calculando la ruta a ${ctx.destination}.` };
      return {
        action: null,
        say: `Quedan ${spokenDuration(ctx.route.remainingS)} y ${spokenDistance(ctx.route.remainingM)}. Llegamos a las ${ctx.route.arrival}.`,
      };
    case 'cancion':
      return { action: null, say: ctx.song ? `Suena ${ctx.song.title}, de ${ctx.song.artist}.` : 'Ahora no suena nada.' };
    case 'tiempo':
      if (ctx.weather === null) {
        return { action: null, say: ctx.destination ? 'Aún no tengo el tiempo del destino.' : 'Pon un destino y te digo qué tiempo hace allí.' };
      }
      return {
        action: null,
        say: `${ctx.weather.arriving ? 'Al llegar' : 'Ahora'} en ${ctx.destination ?? 'el destino'}: ${ctx.weather.label.toLowerCase()} y ${Math.round(ctx.weather.tempC)} grados.`,
      };
    case 'pasajeros':
      if (ctx.passengers.length === 0) return { action: null, say: 'Vas tú solo en el coche.' };
      return {
        action: null,
        say: `${ctx.passengers.length === 1 ? 'Va 1 pasajero' : `Van ${ctx.passengers.length} pasajeros`}: ${spokenList(ctx.passengers)}.`,
      };
    case 'hora':
      return { action: null, say: `Son las ${ctx.clock}.` };
    case 'ayuda':
      return { action: null, say: VOICE_HELP };
    default:
      return { action: null, say: `No te he entendido. ${VOICE_HELP}` };
  }
}

/** Mensaje claro para cada error del reconocimiento de voz (códigos de expo-speech-recognition). */
export function voiceErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
      return 'COPI no tiene permiso para usar el micrófono. Actívalo en los ajustes del móvil.';
    case 'service-not-allowed':
    case 'language-not-supported':
      return 'El reconocimiento de voz no está disponible en este móvil. Revisa que esté instalada la app de Google.';
    case 'network':
      return 'Sin conexión: el reconocimiento de voz necesita internet.';
    case 'audio-capture':
      return 'No se puede usar el micrófono ahora mismo.';
    case 'busy':
      return 'El micrófono está ocupado. Prueba otra vez en un momento.';
    case 'no-speech':
    case 'speech-timeout':
      return 'No te he oído. Toca «Hablar» y di la orden.';
    default:
      return 'No se ha podido escuchar. Prueba otra vez.';
  }
}
