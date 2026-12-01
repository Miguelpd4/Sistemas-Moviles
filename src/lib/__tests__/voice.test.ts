import {
  normalizeSpeech,
  parseVoiceCommand,
  spokenDistance,
  spokenDuration,
  spokenList,
  voiceErrorMessage,
  voiceReply,
  type VoiceContext,
} from '../voice';

const ctx: VoiceContext = {
  song: { title: 'Columbia', artist: 'Quevedo' },
  musicGame: false,
  route: { remainingS: 3900, remainingM: 52_300, arrival: '18:45' },
  destination: 'Matalascañas',
  weather: { tempC: 21.4, label: 'Tormenta', arriving: true },
  passengers: ['Bea', 'Carlos', 'Dani'],
  clock: '17:15',
};

describe('órdenes por voz', () => {
  it('normaliza lo que se oye', () => {
    expect(normalizeSpeech('¿Cuánto FALTA?')).toBe('cuanto falta');
    expect(normalizeSpeech('  Pon   la música, ¡ya! ')).toBe('pon la musica ya');
  });

  it.each([
    ['Salta la canción', 'saltar'],
    ['siguiente', 'saltar'],
    ['pasa de esta', 'saltar'],
    ['pon otra canción', 'saltar'],
    ['pausa', 'pausa'],
    ['para la música', 'pausa'],
    ['sigue', 'seguir'],
    ['quita la pausa', 'seguir'],
    ['pon la música', 'seguir'],
    ['ponla desde el principio', 'principio'],
    ['la anterior', 'principio'],
    ['¿Cuánto falta?', 'llegada'],
    ['¿a qué hora llegamos?', 'llegada'],
    ['¿Qué suena?', 'cancion'],
    ['quién canta esto', 'cancion'],
    ['¿qué tiempo hace allí?', 'tiempo'],
    ['¿va a llover?', 'tiempo'],
    ['¿cuántos somos?', 'pasajeros'],
    ['¿qué hora es?', 'hora'],
    ['¿qué puedo decir?', 'ayuda'],
    ['abre el maletero', 'desconocida'],
  ])('«%s» → %s', (said, intent) => {
    expect(parseVoiceCommand([said])).toBe(intent);
  });

  it('prueba las otras versiones que da el reconocedor', () => {
    expect(parseVoiceCommand(['', 'salsa la canción', 'salta la canción'])).toBe('saltar');
    expect(parseVoiceCommand([])).toBe('desconocida');
  });

  it('dice duraciones, distancias y listas como una persona', () => {
    expect(spokenDuration(20)).toBe('menos de un minuto');
    expect(spokenDuration(60)).toBe('1 minuto');
    expect(spokenDuration(3600)).toBe('1 hora');
    expect(spokenDuration(3900)).toBe('1 hora y 5 minutos');
    expect(spokenDuration(2 * 3600 + 60)).toBe('2 horas y 1 minuto');
    expect(spokenDistance(830)).toBe('850 metros');
    expect(spokenDistance(1200)).toBe('1 kilómetro');
    expect(spokenDistance(52_300)).toBe('52 kilómetros');
    expect(spokenList(['Bea'])).toBe('Bea');
    expect(spokenList(['Bea', 'Carlos', 'Dani'])).toBe('Bea, Carlos y Dani');
  });

  it('responde con la llegada, la canción, el tiempo, los pasajeros y la hora', () => {
    expect(voiceReply('llegada', ctx).say).toBe('Quedan 1 hora y 5 minutos y 52 kilómetros. Llegamos a las 18:45.');
    expect(voiceReply('cancion', ctx).say).toBe('Suena Columbia, de Quevedo.');
    expect(voiceReply('tiempo', ctx).say).toBe('Al llegar en Matalascañas: tormenta y 21 grados.');
    expect(voiceReply('pasajeros', ctx).say).toBe('Van 3 pasajeros: Bea, Carlos y Dani.');
    expect(voiceReply('pasajeros', { ...ctx, passengers: [] }).say).toBe('Vas tú solo en el coche.');
    expect(voiceReply('hora', ctx).say).toBe('Son las 17:15.');
    expect(voiceReply('desconocida', ctx).say).toMatch(/^No te he entendido\. Puedes decir/);
  });

  it('controla la música solo si suena algo y no hay un juego musical', () => {
    expect(voiceReply('saltar', ctx)).toEqual({ action: 'saltar', say: 'Vale, siguiente canción.' });
    expect(voiceReply('pausa', { ...ctx, musicGame: true }).action).toBeNull();
    expect(voiceReply('seguir', { ...ctx, song: null }).say).toMatch(/^No suena nada/);
  });

  it('sin destino o sin ruta lo dice', () => {
    expect(voiceReply('llegada', { ...ctx, destination: null }).say).toMatch(/^No hay destino/);
    expect(voiceReply('llegada', { ...ctx, route: null }).say).toBe('Todavía estoy calculando la ruta a Matalascañas.');
    expect(voiceReply('tiempo', { ...ctx, weather: null, destination: null }).say).toMatch(/^Pon un destino/);
  });

  it('explica los errores del micrófono', () => {
    expect(voiceErrorMessage('not-allowed')).toMatch(/permiso/);
    expect(voiceErrorMessage('network')).toMatch(/internet/);
    expect(voiceErrorMessage('no-speech')).toMatch(/No te he oído/);
    expect(voiceErrorMessage('raro')).toBe('No se ha podido escuchar. Prueba otra vez.');
  });
});
