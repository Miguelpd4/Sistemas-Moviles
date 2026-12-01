import type { YouTubeTrack } from '@/types/youtube';

/**
 * «Adivina la canción» con canciones famosas por género. Para que haya muchísima variedad, cada
 * género tiene decenas de búsquedas distintas (artistas, épocas y estilos) y en cada ronda se hace
 * una nueva, al azar y sin repetir en el viaje (la Edge Function youtube-search no gasta cupo si se
 * repiten en 6 h). De los resultados se eligen las candidatas, primero las que aún no se han
 * mandado y de artistas distintos. El servidor (`start_genre_quiz`) escoge la buena entre ellas,
 * sin repetir las que ya salieron en el viaje, y el segundo del fragmento.
 */

export type MusicGenre = { id: string; label: string; queries: readonly string[] };

/** «Artista canciones» para cada uno: la búsqueda trae sus éxitos. */
const byArtist = (artists: readonly string[]) => artists.map((artist) => `${artist} canciones`);

const GENRE_LIST: readonly MusicGenre[] = [
  {
    id: 'reggaeton',
    label: 'Reggaetón',
    queries: [
      'reggaeton éxitos', 'reggaeton clásicos 2000', 'reggaeton antiguo perreo', 'reggaeton 2010 éxitos', 'reggaeton 2015 éxitos',
      'reggaeton 2018 éxitos', 'reggaeton 2020 éxitos', 'reggaeton 2023 éxitos', 'reggaeton hits del momento', 'perreo éxitos',
      ...byArtist([
        'Bad Bunny', 'Daddy Yankee', 'J Balvin', 'Karol G', 'Ozuna', 'Anuel AA', 'Feid', 'Rauw Alejandro', 'Don Omar', 'Wisin y Yandel',
        'Nicky Jam', 'Maluma', 'Myke Towers', 'Farruko', 'Sech', 'Arcángel', 'De La Ghetto', 'Tego Calderón', 'Zion y Lennox', 'Plan B',
        'Manuel Turizo', 'Jhayco', 'Young Miko', 'Ivy Queen', 'Lunay', 'Natti Natasha', 'Becky G', 'Chencho Corleone', 'Mora', 'Blessd',
      ]),
    ],
  },
  {
    id: 'pop',
    label: 'Pop internacional',
    queries: [
      'pop hits', 'pop hits 2000s', 'pop hits 2010s', 'pop hits 2020s', 'pop songs greatest hits', 'top 40 pop', 'boy band hits',
      'girl pop anthems',
      ...byArtist([
        'Taylor Swift', 'Ed Sheeran', 'Dua Lipa', 'Bruno Mars', 'Adele', 'Rihanna', 'Katy Perry', 'Lady Gaga', 'Justin Bieber',
        'The Weeknd', 'Ariana Grande', 'Harry Styles', 'Billie Eilish', 'Olivia Rodrigo', 'Miley Cyrus', 'Shakira', 'Beyoncé',
        'Britney Spears', 'Madonna', 'Michael Jackson', 'Sia', 'Maroon 5', 'Coldplay', 'Imagine Dragons', 'OneRepublic',
        'Shawn Mendes', 'Selena Gomez', 'Camila Cabello', 'Sabrina Carpenter', 'Doja Cat', 'Lewis Capaldi', 'Sam Smith', 'Pink',
        'Avicii', 'Backstreet Boys', 'One Direction', 'Spice Girls', 'Christina Aguilera',
      ]),
    ],
  },
  {
    id: 'pop_es',
    label: 'Pop español',
    queries: [
      'pop español éxitos', 'canciones españolas famosas', 'pop español años 2000', 'pop español 2010', 'operación triunfo canciones',
      'canciones del verano España', 'pop español clásicos',
      ...byArtist([
        'Alejandro Sanz', 'Pablo Alborán', 'David Bisbal', 'Aitana', 'Rosalía', 'Amaral', 'La Oreja de Van Gogh', 'Estopa',
        'Melendi', 'Malú', 'Vanesa Martín', 'Sergio Dalma', 'Dani Martín', 'El Canto del Loco', 'Pereza', 'Miguel Bosé',
        'Mecano', 'Hombres G', 'Nena Daconte', 'Sweet California', 'Lola Índigo', 'Ana Mena', 'Antonio Orozco', 'Manuel Carrasco',
        'Pastora Soler', 'Chenoa', 'Bustamante', 'Merche', 'Edurne', 'Efecto Pasillo', 'Funambulista', 'Marta Sánchez',
        'Rozalén', 'India Martínez', 'Álvaro Soler', 'Sebastián Yatra', 'Camilo', 'Morat', 'Carlos Vives', 'Juanes',
      ]),
    ],
  },
  {
    id: 'rock',
    label: 'Rock',
    queries: [
      'rock clásico éxitos', 'classic rock hits', 'rock en español éxitos', 'rock 80s hits', 'rock 90s hits', 'rock alternativo 2000',
      'hard rock hits', 'rock urbano español', 'punk rock hits', 'grunge hits',
      ...byArtist([
        'Queen', 'AC/DC', 'Guns N Roses', 'Bon Jovi', 'The Beatles', 'The Rolling Stones', 'Led Zeppelin', 'Nirvana', 'Foo Fighters',
        'Red Hot Chili Peppers', 'Linkin Park', 'Green Day', 'Metallica', 'Aerosmith', 'U2', 'Oasis', 'Pink Floyd', 'Arctic Monkeys',
        'The Killers', 'Muse', 'Kiss', 'Scorpions', 'Deep Purple', 'The Doors', 'Dire Straits', 'Bruce Springsteen', 'Pearl Jam',
        'System of a Down', 'Extremoduro', 'Héroes del Silencio', 'Fito y Fitipaldis', 'Platero y Tú', 'Barricada', 'Rosendo',
        'Los Suaves', 'Marea', 'Leño', 'Soda Stereo', 'Maná', 'Café Tacvba', 'Enanitos Verdes', 'Los Enemigos', 'Siniestro Total',
      ]),
    ],
  },
  {
    id: 'trap',
    label: 'Trap y rap',
    queries: [
      'trap español éxitos', 'trap latino éxitos', 'rap español clásicos', 'hip hop hits 2000s', 'rap hits 90s', 'hip hop hits 2010s',
      'drill español', 'freestyle rap español',
      ...byArtist([
        'Quevedo', 'Bizarrap', 'C. Tangana', 'Duki', 'Paulo Londra', 'Eladio Carrión', 'Rels B', 'Morad', 'Trueno', 'Nicki Nicole',
        'Bad Gyal', 'Yung Beef', 'Cruz Cafuné', 'Kidd Keo', 'Recycled J', 'Natos y Waor', 'Hard GZ', 'SFDK', 'Violadores del Verso',
        'Mala Rodríguez', 'Nach', 'Kase.O', 'Eminem', 'Drake', 'Kendrick Lamar', 'Travis Scott', 'Kanye West', '50 Cent', 'Snoop Dogg',
        'Dr. Dre', 'Post Malone', 'Nicki Minaj', 'Cardi B', 'Tupac', 'The Notorious B.I.G.', 'Jay-Z', 'Lil Nas X', 'Juice WRLD',
      ]),
    ],
  },
  {
    id: 'electronica',
    label: 'Electrónica',
    queries: [
      'electronic dance hits', 'edm hits 2010s', 'house music classics', 'eurodance 90s hits', 'techno hits', 'trance classics',
      'música electrónica éxitos', 'dance hits 2000s', 'deep house hits', 'remember dance 90',
      ...byArtist([
        'David Guetta', 'Calvin Harris', 'Avicii', 'Martin Garrix', 'Tiësto', 'Swedish House Mafia', 'Daft Punk', 'Kygo', 'Marshmello',
        'Alan Walker', 'The Chainsmokers', 'Zedd', 'Major Lazer', 'Diplo', 'Skrillex', 'Armin van Buuren', 'Robin Schulz',
        'Bob Sinclar', 'Fatboy Slim', 'The Prodigy', 'Chemical Brothers', 'Eiffel 65', 'Fred again', 'Disclosure', 'Clean Bandit',
        'Lost Frequencies', 'Alok', 'Meduza', 'Purple Disco Machine', 'Basshunter',
      ]),
    ],
  },
  {
    id: 'latino',
    label: 'Salsa y bachata',
    queries: [
      'salsa éxitos', 'salsa clásica', 'salsa romántica', 'bachata éxitos', 'bachata clásica', 'merengue éxitos', 'cumbia éxitos',
      'vallenato éxitos', 'boleros famosos', 'música latina clásicos',
      ...byArtist([
        'Marc Anthony', 'Celia Cruz', 'Juan Luis Guerra', 'Romeo Santos', 'Aventura', 'Prince Royce', 'Héctor Lavoe', 'Rubén Blades',
        'Gilberto Santa Rosa', 'Grupo Niche', 'Joe Arroyo', 'Oscar D León', 'Elvis Crespo', 'Olga Tañón', 'Juan Gabriel',
        'Luis Miguel', 'Ricky Martin', 'Enrique Iglesias', 'Chayanne', 'Marco Antonio Solís', 'Los Ángeles Azules', 'Gloria Estefan',
        'Frankie Ruiz', 'Victor Manuelle', 'Grupo Extra', 'Xtreme', 'Toby Love', 'Monchy y Alexandra',
      ]),
    ],
  },
  {
    id: 'flamenco',
    label: 'Flamenco y rumba',
    queries: [
      'rumba flamenca éxitos', 'flamenco pop éxitos', 'rumba española clásicos', 'sevillanas famosas', 'rumbas para cantar',
      'flamenco fusión', 'copla canciones famosas',
      ...byArtist([
        'Camela', 'Estopa', 'Los Chunguitos', 'Las Grecas', 'Gipsy Kings', 'Ketama', 'Niña Pastori', 'Kiko Veneno', 'Peret',
        'Los Delinqüentes', 'El Barrio', 'Rosario Flores', 'Lola Flores', 'Camarón de la Isla', 'Paco de Lucía', 'Diego el Cigala',
        'Pitingo', 'Los Manolos', 'Siempre Así', 'Andy y Lucas', 'Melendi', 'Junco', 'Rocío Jurado', 'Isabel Pantoja', 'Raya Real',
        'Los del Río', 'Azúcar Moreno', 'Chambao', 'Las Ketchup', 'Antonio Carmona', 'Bebe', 'Huecco', 'Remedios Amaya', 'Sergio Contreras',
      ]),
    ],
  },
  {
    id: 'ochenta',
    label: 'Años 80 y 90',
    queries: [
      'éxitos años 80', 'éxitos años 90', 'canciones de los 80 en español', 'canciones de los 90 en español', 'movida madrileña',
      '80s hits', '90s hits', 'new wave 80s hits', 'baladas 80s', 'pop 90s hits', 'one hit wonders 80s', 'one hit wonders 90s',
      ...byArtist([
        'Mecano', 'Hombres G', 'Nacha Pop', 'Radio Futura', 'Alaska y Dinarama', 'Duncan Dhu', 'La Unión', 'Tequila', 'Los Secretos',
        'Gabinete Caligari', 'Seguridad Social', 'Los Rodríguez', 'Ella Baila Sola', 'Presuntos Implicados', 'Celtas Cortos',
        'Mónica Naranjo', 'Joaquín Sabina', 'Ana Belén', 'Duran Duran', 'Depeche Mode', 'a-ha', 'Tears for Fears', 'Eurythmics',
        'Cyndi Lauper', 'Whitney Houston', 'Roxette', 'The Cure', 'Spandau Ballet', 'Wham!', 'Toto', 'Europe', 'Ace of Base',
        'Backstreet Boys', 'Spice Girls', 'Mariah Carey', 'Cher', 'Bryan Adams', 'Phil Collins',
      ]),
    ],
  },
  {
    id: 'indie',
    label: 'Indie',
    queries: [
      'indie español éxitos', 'indie rock hits', 'indie pop canciones', 'indie español festivales', 'indie 2000s hits',
      'pop alternativo español', 'indie folk hits',
      ...byArtist([
        'Vetusta Morla', 'Love of Lesbian', 'Izal', 'Lori Meyers', 'Dorian', 'Supersubmarina', 'Sidonie', 'Los Planetas', 'Second',
        'Viva Suecia', 'Carolina Durante', 'La Casa Azul', 'Zahara', 'Rufus T. Firefly', 'Delaporte', 'Varry Brava', 'León Benavente',
        'Nunatak', 'Shinova', 'Arde Bogotá', 'Sen Senra', 'Rigoberta Bandini', 'Amaia', 'Natalia Lacunza', 'Ginebras', 'Fuel Fandango',
        'Tame Impala', 'The Strokes', 'Franz Ferdinand', 'Vampire Weekend', 'MGMT', 'Florence and the Machine', 'Two Door Cinema Club',
        'Foster the People', 'Glass Animals', 'Phoenix', 'The Lumineers', 'Of Monsters and Men', 'Bastille', 'Lana Del Rey',
      ]),
    ],
  },
  {
    id: 'cantautor',
    label: 'Cantautores y baladas',
    queries: [
      'baladas en español éxitos', 'baladas románticas 80 90', 'cantautores españoles canciones', 'baladas pop inglés', 'boleros modernos',
      ...byArtist([
        'Joaquín Sabina', 'Joan Manuel Serrat', 'Ismael Serrano', 'Luis Eduardo Aute', 'Rozalén', 'Jorge Drexler', 'Silvio Rodríguez',
        'Alejandro Fernández', 'Ricardo Arjona', 'Franco de Vita', 'Laura Pausini', 'Eros Ramazzotti', 'Camilo Sesto', 'Raphael',
        'Julio Iglesias', 'Rocío Dúrcal', 'José Luis Perales', 'Nino Bravo', 'Mocedades', 'Jeanette', 'Ricardo Montaner',
        'Cristian Castro', 'Alejandro Lerner', 'Pedro Guerra', 'Andrés Suárez', 'Marwan', 'Elton John', 'Lionel Richie', 'Céline Dion',
      ]),
    ],
  },
  {
    id: 'cine',
    label: 'Cine, series y Disney',
    queries: [
      'canciones de películas famosas', 'bandas sonoras famosas', 'canciones Disney en español', 'canciones Disney', 'canciones de series',
      'musicales famosos canciones', 'canciones de anime famosas', 'canciones de dibujos animados', 'canciones de Pixar',
      'bandas sonoras de los 80', 'canciones de videojuegos famosas', 'canciones de Bollywood famosas',
      ...byArtist(['Encanto', 'Frozen', 'El Rey León', 'Grease', 'Mamma Mia', 'High School Musical', 'Hannah Montana', 'Moana', 'Hans Zimmer', 'John Williams']),
    ],
  },
  {
    id: 'mundo',
    label: 'K-pop y del mundo',
    queries: [
      'kpop hits', 'kpop 2020 hits', 'j-pop hits', 'afrobeats hits', 'música brasileña éxitos', 'canzoni italiane famose',
      'chanson française célèbre', 'eurovision canciones famosas', 'música árabe famosa', 'sertanejo hits',
      ...byArtist([
        'BTS', 'BLACKPINK', 'TWICE', 'Stray Kids', 'NewJeans', 'PSY', 'EXO', 'BIGBANG', 'SEVENTEEN', 'IVE', 'Wizkid', 'Burna Boy',
        'Anitta', 'Måneskin', 'Laura Pausini', 'Stromae', 'Indila', 'Edith Piaf', 'Gims', 'Tiziano Ferro', 'Ludmilla', 'Rema', 'Aya Nakamura',
      ]),
    ],
  },
];

/** «Todo vale»: mezcla las búsquedas de todos los géneros. */
const MIX: MusicGenre = {
  id: 'mezcla',
  label: 'Todo vale',
  queries: [...new Set(GENRE_LIST.flatMap((genre) => genre.queries))],
};

export const GENRES: readonly MusicGenre[] = [MIX, ...GENRE_LIST];

/** Candidatas que se mandan al servidor: la buena y las opciones falsas salen de aquí. */
export const QUIZ_CANDIDATES = 8;
/** Lo que dura una canción «normal»: así se quitan mezclas de una hora y vídeos cortos. */
export const MIN_SONG_MS = 90_000;
export const MAX_SONG_MS = 7 * 60_000;

export type QuizTrack = { trackId: string; title: string; artist: string; durationMs: number };

export function genreById(id: string | null | undefined): MusicGenre | null {
  return GENRES.find((genre) => genre.id === id) ?? null;
}

/** La búsqueda de la ronda: una que no se haya hecho aún en el viaje, al azar; null si ya se hicieron todas. */
export function nextQuery(genre: MusicGenre, done: ReadonlySet<string>, random: () => number = Math.random): string | null {
  const pending = genre.queries.filter((query) => !done.has(query));
  if (pending.length === 0) return null;
  return pending[Math.floor(random() * pending.length)] ?? pending[0] ?? null;
}

const NOISE =
  /\s*[([](?:official|oficial|video|vídeo|videoclip|audio|lyrics?|letra|visualizer|music video|hd|hq|4k|remaster(?:ed)?|en vivo|live)[^)\]]*[)\]]/gi;

/**
 * Título y artista sin el ruido de YouTube: «Bad Bunny - Tití Me Preguntó (Video Oficial)» →
 * «Tití Me Preguntó» de «Bad Bunny». Si el título es «Artista - Canción», el artista sale de ahí
 * (los canales de discográficas no son el artista); si no, el artista es el canal.
 */
export function cleanSong(title: string, channel: string): { title: string; artist: string } {
  const clean = title.replace(NOISE, '').replace(/\s{2,}/g, ' ').trim();
  const dash = clean.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
  if (dash) {
    const left = (dash[1] ?? '').trim();
    const right = (dash[2] ?? '').replace(/\s*[-–—|]\s*$/, '').trim();
    if (right !== '') {
      const sameAsChannel = left.toLowerCase().includes(channel.toLowerCase()) || channel.toLowerCase().includes(left.toLowerCase());
      return { title: right, artist: sameAsChannel ? channel : left };
    }
  }
  return { title: clean || title.trim(), artist: channel };
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Candidatas para una ronda: canciones de duración normal, sin repetir título, desordenadas, primero
 * las que no se han usado aún en el viaje y, entre ellas, de artistas distintos (una por artista
 * antes de repetir). Null si no hay al menos 4.
 */
export function buildQuizCandidates(
  tracks: readonly YouTubeTrack[],
  usedTrackIds: ReadonlySet<string>,
  random: () => number = Math.random,
  count = QUIZ_CANDIDATES,
): QuizTrack[] | null {
  const seen = new Set<string>();
  const songs: QuizTrack[] = [];
  for (const track of tracks) {
    if (track.durationMs < MIN_SONG_MS || track.durationMs > MAX_SONG_MS) continue;
    const { title, artist } = cleanSong(track.title, track.artist);
    const key = normalize(title);
    if (key === '' || seen.has(key)) continue;
    seen.add(key);
    songs.push({ trackId: track.videoId, title, artist, durationMs: track.durationMs });
  }
  if (songs.length < 4) return null;
  const shuffled = songs
    .map((song) => ({ song, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ song }) => song);
  const fresh = shuffled.filter((song) => !usedTrackIds.has(song.trackId));
  const used = shuffled.filter((song) => usedTrackIds.has(song.trackId));
  return [...varyArtists(fresh), ...used].slice(0, count);
}

/** Reordena para que salga una canción de cada artista antes de repetir artista. */
export function varyArtists<T extends { artist: string }>(songs: readonly T[]): T[] {
  const firsts: T[] = [];
  const rest: T[] = [];
  const artists = new Set<string>();
  for (const song of songs) {
    const key = normalize(song.artist);
    if (artists.has(key)) rest.push(song);
    else {
      artists.add(key);
      firsts.push(song);
    }
  }
  return [...firsts, ...rest];
}
