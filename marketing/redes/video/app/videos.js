// Guiones de los vídeos de redes. Coordenadas en píxeles de la captura (1170 px de ancho).
// Texto entre *asteriscos* = naranja.
module.exports = [
  {
    id: 'esto-es-copi', duration: 24, music: { style: 'house', seed: 3 }, beatAt: 2.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.6, lines: [{ text: 'Hemos convertido', at: 0.05 }, { text: 'un coche en una', at: 0.45 }, { text: '*sala multijugador.*', at: 0.85 }], emoji: { text: '🚗🎮', at: 1.4, top: 980 } },
      { type: 'phone', t0: 2.6, t1: 6.2, caption: 'Tocas la pegatina del coche y *estás dentro.*', img: 'anon-bienvenida-oscuro.png', tap: { x: 585, y: 1570, at: 4.8 } },
      { type: 'phone', t0: 6.2, t1: 9.4, enter: 'fade', caption: 'Sin registrarte: *eliges personaje.*', img: 'anon-perfil-oscuro.png', tap: { x: 475, y: 1650, at: 7.8 } },
      { type: 'phone', t0: 9.4, t1: 12.6, enter: 'fade', caption: 'Todo el coche, *en la misma sala.*', img: 'bea-sala-oscuro.png' },
      { type: 'phone', t0: 12.6, t1: 15.8, enter: 'fade', caption: 'La música *es de todos.*', img: 'musica-oscuro.png', ring: { x: 575, y: 1095, w: 480, h: 170, at: 13.6 } },
      { type: 'phone', t0: 15.8, t1: 19, enter: 'fade', caption: 'Juegos *para el camino.*', img: 'juegos-oscuro.png', scroll: [{ from: 0, to: 1100, at: 16.4, dur: 2 }] },
      { type: 'phone', t0: 19, t1: 21.4, enter: 'fade', caption: 'Y la gasolina, *repartida sola.*', img: 'pagos-oscuro.png', ring: { x: 57, y: 574, w: 1055, h: 230, at: 19.6 } },
      { type: 'end', t0: 21.4, t1: 24.05, sub: 'Música, juegos y cuentas claras<br>para tus viajes en coche.' },
    ],
  },
  {
    id: 'entrar-en-3-segundos', duration: 16, music: { style: 'funk', seed: 5 }, beatAt: 2.3,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.5, lines: [{ text: '¿Registrarte', at: 0.05 }, { text: 'para subir a', at: 0.4 }, { text: 'un coche? *Nah.*', at: 0.8 }], emoji: { text: '🙅‍♂️', at: 1.4, top: 980 } },
      { type: 'phone', t0: 2.5, t1: 6.6, caption: '*1.* Tocas la pegatina', img: 'anon-bienvenida-oscuro.png', tap: { x: 585, y: 1570, at: 5.2 } },
      { type: 'phone', t0: 6.6, t1: 10, enter: 'fade', caption: '*2.* Eliges personaje', img: 'anon-perfil-oscuro.png', tap: { x: 910, y: 1650, at: 8.4 } },
      { type: 'phone', t0: 10, t1: 13.4, enter: 'fade', caption: '*3.* Ya estás en la sala', img: 'bea-sala-oscuro.png', toast: { text: 'Estás en el coche de Álvaro', at: 10.8, icon: '🚗' } },
      { type: 'end', t0: 13.4, t1: 16.05, title: 'Entrar en un coche<br>*en 3 segundos.*', sub: 'En iPhone, desde el navegador.' },
    ],
  },
  {
    id: 'el-dj-del-coche', duration: 18, music: { style: 'dembow', seed: 8 }, beatAt: 3.6,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.8, lines: [{ text: 'Las 7 de la mañana.', at: 0.05 }, { text: '*El conductor pone SU música.*', at: 0.5 }],
        bubbles: [{ who: 'Bea', text: 'otra vez esto no 💀', at: 1.3 }, { who: 'Carlos', text: 'quitad eso por favor', at: 1.95 }, { who: 'Dani', text: 'me bajo aquí mismo', at: 2.6 }] },
      { type: 'phone', t0: 3.8, t1: 9, caption: 'En COPI, *se vota saltarla.*', img: 'musica-oscuro.png', ring: { x: 575, y: 1095, w: 480, h: 170, at: 4.6, until: 6.6 }, tap: { x: 800, y: 1180, at: 6.2 }, toast: { text: '2 de 3 votos · ¡Canción saltada!', at: 6.7 } },
      { type: 'phone', t0: 9, t1: 14.6, enter: 'fade', caption: 'Turnos de DJ: *cada uno elige una.*', img: 'musica-oscuro.png', scroll: [{ from: 0, to: 1150, at: 9.6, dur: 1.4 }], ring: { x: 40, y: 1350, w: 1090, h: 330, at: 11.4 } },
      { type: 'end', t0: 14.6, t1: 18.05, title: 'En COPI la música<br>*es de todos.*', sub: 'Cola compartida y votos para saltar.' },
    ],
  },
  {
    id: 'adivina-la-cancion', duration: 18, music: { style: 'house', seed: 21 }, beatAt: 4.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 4.6, lines: [{ text: 'Suenan 10 segundos.', at: 0.05 }, { text: '*¿Quién la adivina antes?*', at: 0.5 }], countdown: { from: 3, at: 1.4, step: 0.75 } },
      { type: 'phone', t0: 4.6, t1: 9.4, caption: 'Canciones del viaje *o éxitos por género.*', img: 'dani-generos-oscuro.png', scroll: [{ from: 0, to: 700, at: 5.6, dur: 1.4 }], ring: { x: 60, y: 1660, w: 1050, h: 760, at: 7.2 } },
      { type: 'phone', t0: 9.4, t1: 14, enter: 'fade', caption: 'Se une quien quiere *y a jugar.*', img: 'bea-salaquiz-oscuro.png', tap: { x: 585, y: 1395, at: 11.6 }, toast: { text: '¡Empieza! Gana quien acierta antes', at: 12.1, icon: '🎵' } },
      { type: 'end', t0: 14, t1: 18.05, title: '¿Retamos<br>*a tu grupo?*', sub: '100 puntos si la clavas al instante.' },
    ],
  },
  {
    id: 'quien-es-mas-probable', duration: 15, music: { style: 'trap', seed: 4 }, beatAt: 2.6,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.8, lines: [{ text: 'La pregunta que', at: 0.05 }, { text: '*rompe amistades.*', at: 0.45 }], emoji: { text: '😳', at: 1.2, top: 950 } },
      { type: 'phone', t0: 2.8, t1: 11.4, caption: '¿Quién es más probable que… *se quede dormido?*', img: 'dani-probable-oscuro.png', tap: { x: 310, y: 1420, at: 6.4 }, toast: { text: 'Bea, con 2 votos. Lo siento, Bea 😂', at: 8, icon: '🏆' }, confetti: 8.05 },
      { type: 'end', t0: 11.4, t1: 15.05, title: 'Para todo<br>*el coche.*', sub: 'Y nadie ve quién votó a quién.' },
    ],
  },
  {
    id: 'apuesta-la-llegada', duration: 18, music: { style: 'funk', seed: 13 }, beatAt: 3,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.2, lines: [{ text: '¿A qué hora', at: 0.05 }, { text: 'llegamos?', at: 0.4 }, { text: '*Apuesta.*', at: 0.85 }], emoji: { text: '⏱️', at: 1.5, top: 1000 } },
      { type: 'phone', t0: 3.2, t1: 8.8, caption: 'Cada uno apuesta *su hora de llegada.*', img: 'bea-koro-oscuro.png', tap: { x: 875, y: 1040, at: 5.4 }, ring: { x: 280, y: 760, w: 610, h: 200, at: 4.4, until: 6.8 }, toast: { text: 'Apuesta guardada: las 18:22', at: 7.3, icon: '🎯' } },
      { type: 'phone', t0: 8.8, t1: 14.2, enter: 'fade', caption: 'Al llegar, *gana quien más se acerca.*', img: 'bea-kororesult-oscuro.png', ring: { x: 110, y: 560, w: 950, h: 190, at: 10 }, confetti: 10.3 },
      { type: 'end', t0: 14.2, t1: 18.05, title: 'El Kilómetro<br>*de oro.*', sub: '100, 60 y 30 puntos. Se resuelve solo al llegar.' },
    ],
  },
  {
    id: 'te-bajas-antes', duration: 18, music: { style: 'dembow', seed: 17 }, beatAt: 3.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.6, lines: [{ text: 'Te bajas a mitad', at: 0.05 }, { text: 'de camino…', at: 0.4 }, { text: '*¿y pagas lo mismo?*', at: 0.85 }], emoji: { text: '🤨', at: 1.6, top: 1050 } },
      { type: 'phone', t0: 3.6, t1: 9.6, caption: 'Tocas la pegatina *al bajarte.*', img: 'bea-bajar-oscuro.png', tap: { x: 585, y: 2175, at: 6.2 }, toast: { text: '¡Buen viaje! Pagarás solo tus km', at: 6.8, icon: '👋' } },
      { type: 'phone', t0: 9.6, t1: 14.6, enter: 'fade', caption: 'Cada uno paga *sus kilómetros.*', img: 'pagos-oscuro.png', ring: { x: 455, y: 1200, w: 600, h: 290, at: 10.6 } },
      { type: 'end', t0: 14.6, t1: 18.05, title: 'Cuentas claras,<br>*amistades largas.*', sub: 'Conductor incluido. Al céntimo.' },
    ],
  },
  {
    id: 'el-conductor-no-toca-el-movil', duration: 16, music: { style: 'trap', seed: 9 }, beatAt: 3,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.2, lines: [{ text: 'Si conduces,', at: 0.05 }, { text: '*ni tocar el móvil.*', at: 0.5 }], emoji: { text: '🙌', at: 1.4, top: 980 } },
      { type: 'phone', t0: 3.2, t1: 12.2, caption: 'Le hablas a COPI: *«¿Cuánto falta?»*', img: 'conductor-oscuro.png', ring: { x: 50, y: 1240, w: 1070, h: 215, at: 4.4 }, toast: { text: '«Quedan 1 hora y 30 minutos. Llegamos a las 19:05.»', at: 7, icon: '🎙️' } },
      { type: 'end', t0: 12.2, t1: 16.05, title: 'El Modo<br>*conductor.*', sub: 'Pantalla grande, oscura y órdenes por voz.' },
    ],
  },
  {
    id: 'wrapped-del-viaje', duration: 20, music: { style: 'house', seed: 30 }, beatAt: 2.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.6, lines: [{ text: 'El *Wrapped*', at: 0.05 }, { text: 'de nuestro viaje', at: 0.45 }], emoji: { text: '🎧', at: 1.1, top: 950 } },
      { type: 'phone', t0: 2.6, t1: 16.8, caption: 'Km, CO₂, la canción del viaje *y quién ganó.*', img: 'resumenfull-oscuro.png',
        scroll: [{ from: 0, to: 0, at: 3 }, { from: 0, to: 900, at: 4.4, dur: 1.2 }, { from: 0, to: 4100, at: 6.6, dur: 1.6 }, { from: 0, to: 1750, at: 9.4, dur: 1.2 }, { from: 0, to: 2050, at: 11.6, dur: 1.4 }, { from: 0, to: 2350, at: 14, dur: 1.4 }] },
      { type: 'end', t0: 16.8, t1: 20.05, title: 'Comparte<br>*el tuyo.*', sub: 'Con tarjeta lista para tus historias.' },
    ],
  },
  {
    id: 'nos-vamos-de-puente', duration: 17, music: { style: 'dembow', seed: 2 }, beatAt: 0.2, bass: 98,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.8, lines: [{ text: 'Nos vamos', at: 0.05 }, { text: '*de puente.*', at: 0.4 }], emoji: { text: '🧳🚗', at: 1, top: 950 } },
      { type: 'phone', t0: 2.8, t1: 5.2, caption: 'Pegatina *y dentro.*', img: 'anon-bienvenida-oscuro.png', tap: { x: 585, y: 1570, at: 4 } },
      { type: 'phone', t0: 5.2, t1: 7.6, enter: 'fade', caption: 'Música *votada.*', img: 'musica-oscuro.png' },
      { type: 'phone', t0: 7.6, t1: 10, enter: 'fade', caption: 'Juegos *por el camino.*', img: 'dani-probable-oscuro.png' },
      { type: 'phone', t0: 10, t1: 12.6, enter: 'fade', caption: 'Y cada uno *paga lo suyo.*', img: 'cuentas-oscuro.png', tap: { x: 585, y: 1647, at: 11.2 }, toast: { text: 'Pagado', at: 11.6 }, confetti: 11.65 },
      { type: 'end', t0: 12.6, t1: 17.05, sub: '¿Lo probáis en el viaje del puente?' },
    ],
  },
  {
    id: 'pedir-parada', duration: 17, music: { style: 'funk', seed: 27 }, beatAt: 3.2,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.4, lines: [{ text: '¿Podemos parar?', at: 0.05 }, { text: '*Me meo.*', at: 0.5 }],
        bubbles: [{ who: 'Dani', text: 'llevo 20 min aguantando', at: 1.3 }, { who: 'Bea', text: 'en la próxima porfa 🙏', at: 2.1 }] },
      { type: 'phone', t0: 3.4, t1: 8.6, caption: 'Un toque en *«Pedir parada».*', img: 'bea-sala-oscuro.png', tap: { x: 870, y: 2256, at: 5.2 }, toast: { text: 'Parada pedida', at: 5.8, icon: '✋' } },
      { type: 'phone', t0: 8.6, t1: 13.4, enter: 'fade', caption: 'Al conductor le salta *y se lo dice en voz alta.*', img: 'conductor-oscuro.png', ring: { x: 30, y: 600, w: 1110, h: 600, at: 9.4 }, toast: { text: '«Dani pide parada»', at: 10.2, icon: '🔊' } },
      { type: 'end', t0: 13.4, t1: 17.05, title: 'Sin gritar<br>*desde atrás.*', sub: 'Y el conductor ni toca el móvil.' },
    ],
  },
  {
    id: 'peaje-con-foto', duration: 17, music: { style: 'funk', seed: 22 }, beatAt: 3.2,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.4, lines: [{ text: 'Pagaste tú', at: 0.05 }, { text: '*el peaje…*', at: 0.45 }],
        bubbles: [{ who: 'Carlos', text: 'luego te lo doy', at: 1.3 }, { who: 'Bea', text: 'apúntalo en algún sitio', at: 2.1 }] },
      { type: 'phone', t0: 3.4, t1: 9, caption: 'Lo apuntas *con la foto del ticket.*', img: 'beagasto-oscuro.png', ring: { x: 40, y: 1440, w: 1090, h: 400, at: 4.2, until: 6 }, tap: { x: 351, y: 2176, at: 6.4 }, toast: { text: 'Peaje AP-4 · 7,40 € apuntado', at: 7.4, icon: '🧾' } },
      { type: 'phone', t0: 9, t1: 14, enter: 'fade', caption: 'Y entra solo *en el reparto.*', img: 'pagos-oscuro.png', ring: { x: 60, y: 970, w: 1050, h: 210, at: 10 } },
      { type: 'end', t0: 14, t1: 17.05, title: 'Peajes y parking,<br>*sin perseguir a nadie.*', sub: 'Se reparte entre los que iban en el coche.' },
    ],
  },
  {
    id: 'el-tiempo-al-llegar', duration: 15, music: { style: 'house', seed: 44 }, beatAt: 2.6,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.8, lines: [{ text: '¿Cogemos', at: 0.05 }, { text: '*paraguas?*', at: 0.45 }], emoji: { text: '☔', at: 1.2, top: 980 } },
      { type: 'phone', t0: 2.8, t1: 9.4, caption: 'El tiempo en el destino *a la hora de llegar.*', img: 'viaje-sinmapa-oscuro.png', ring: { x: 45, y: 670, w: 1010, h: 330, at: 4 }, toast: { text: 'Al llegar: 21°, casi despejado', at: 6.2, icon: '🌤️' } },
      { type: 'phone', t0: 9.4, t1: 12.4, enter: 'fade', caption: 'Y el conductor *lo ve en grande.*', img: 'conductor-oscuro.png', ring: { x: 30, y: 990, w: 1110, h: 200, at: 10.2 } },
      { type: 'end', t0: 12.4, t1: 15.05, title: 'Llegar sabiendo<br>*qué tiempo hace.*', sub: 'Y aviso si hay tormenta, niebla o hielo.' },
    ],
  },
  {
    id: 'cuanto-falta', duration: 16, music: { style: 'dembow', seed: 33 }, beatAt: 3.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 3.6, lines: [{ text: '*¿Cuánto falta?*', at: 0.05 }],
        bubbles: [{ who: 'Dani', text: '¿cuánto falta?', at: 0.8 }, { who: 'Bea', text: '¿y ahora?', at: 1.4 }, { who: 'Dani', text: '¿falta mucho?', at: 2 }, { who: 'Carlos', text: 'tengo hambre', at: 2.6 }] },
      { type: 'phone', t0: 3.6, t1: 9.6, caption: 'La respuesta, *siempre a la vista.*', img: 'viaje-sinmapa-oscuro.png', ring: { x: 40, y: 540, w: 1060, h: 120, at: 4.6 }, toast: { text: '1 h 30 min · llegada 19:38', at: 6.4, icon: '🗺️' } },
      { type: 'phone', t0: 9.6, t1: 12.8, enter: 'fade', caption: 'Y el conductor, *sin tocar nada.*', img: 'conductor-oscuro.png', ring: { x: 45, y: 620, w: 1080, h: 380, at: 10.4 } },
      { type: 'end', t0: 12.8, t1: 16.05, title: 'Ruta y hora de llegada<br>*en directo.*', sub: 'Se recalcula sola si os salís.' },
    ],
  },
  {
    id: 'bingo-de-carretera', duration: 14, music: { style: 'funk', seed: 41 }, beatAt: 2.6,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.8, lines: [{ text: 'Bingo…', at: 0.05 }, { text: '*¿en el coche?*', at: 0.45 }], emoji: { text: '🐄🚜', at: 1.2, top: 980 } },
      { type: 'phone', t0: 2.8, t1: 10.4, caption: 'Abres una sala *y se une quien quiere.*', img: 'bealobby-oscuro.png', ring: { x: 70, y: 720, w: 1030, h: 340, at: 3.8, until: 6 }, tap: { x: 585, y: 1381, at: 6.6 }, toast: { text: '¡A jugar! Un cartón para cada uno', at: 7.2, icon: '🎱' }, confetti: 7.25 },
      { type: 'end', t0: 10.4, t1: 14.05, title: 'Bingo<br>*de carretera.*', sub: 'Vacas, tractores, caravanas… ¡línea!' },
    ],
  },
  {
    id: 'tus-estadisticas', duration: 18, music: { style: 'house', seed: 52 }, beatAt: 2.6,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.8, lines: [{ text: '¿Cuántos km', at: 0.05 }, { text: '*llevamos juntos?*', at: 0.45 }], emoji: { text: '📊', at: 1.2, top: 980 } },
      { type: 'phone', t0: 2.8, t1: 7.6, caption: 'Cada viaje, *guardado.*', img: 'historial-oscuro.png', ring: { x: 58, y: 1795, w: 1053, h: 530, at: 3.8 } },
      { type: 'phone', t0: 7.6, t1: 14.4, enter: 'fade', caption: 'Tus estadísticas *y tus recuerdos.*', img: 'perfil-oscuro.png', scroll: [{ from: 0, to: 0, at: 8 }, { from: 0, to: 1950, at: 10.2, dur: 1.6 }] },
      { type: 'end', t0: 14.4, t1: 18.05, title: 'Cada viaje,<br>*un recuerdo.*', sub: 'Las fotos se borran solas a los 7 días.' },
    ],
  },
  {
    id: 'tipos-de-pasajero', duration: 21, music: { style: 'dembow', seed: 61 }, beatAt: 2.4,
    scenes: [
      { type: 'hook', t0: 0, t1: 2.6, lines: [{ text: 'Tipos de pasajero', at: 0.05 }, { text: '*en un viaje en coche:*', at: 0.45 }], emoji: { text: '🚗', at: 1.1, top: 980 } },
      { type: 'phone', t0: 2.6, t1: 5.6, caption: '*El DJ* que pone reggaetón a las 7', img: 'musica-oscuro.png' },
      { type: 'phone', t0: 5.6, t1: 8.6, enter: 'fade', caption: '*El que se duerme* a los 10 minutos', img: 'dani-probable-oscuro.png' },
      { type: 'phone', t0: 8.6, t1: 11.6, enter: 'fade', caption: '*El de* «ya te hago Bizum»', img: 'cuentas-oscuro.png' },
      { type: 'phone', t0: 11.6, t1: 14.6, enter: 'fade', caption: '*El de* «¿cuánto falta?»', img: 'conductor-oscuro.png' },
      { type: 'phone', t0: 14.6, t1: 17.6, enter: 'fade', caption: '*El que apuesta* a qué hora llegáis', img: 'bea-koro-oscuro.png' },
      { type: 'end', t0: 17.6, t1: 21.05, title: '¿Y tú<br>*cuál eres?*', sub: 'Etiqueta a tu grupo del coche.' },
    ],
  },
];
