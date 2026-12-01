import type { YouTubeTrack } from '@/types/youtube';

import { GENRES, buildQuizCandidates, cleanSong, genreById, nextQuery, varyArtists } from '../genres';

const track = (videoId: string, title: string, artist: string, durationMs = 200_000): YouTubeTrack => ({
  videoId,
  title,
  artist,
  durationMs,
  thumbnailUrl: null,
  official: false,
});

describe('géneros de «Adivina la canción»', () => {
  it('cada género tiene nombre y búsquedas', () => {
    expect(GENRES.length).toBeGreaterThanOrEqual(8);
    for (const genre of GENRES) {
      expect(genre.label.length).toBeGreaterThan(0);
      expect(genre.queries.length).toBeGreaterThan(0);
    }
    expect(genreById('reggaeton')?.label).toBe('Reggaetón');
    expect(genreById('nada')).toBeNull();
  });

  it('hay muchísima variedad: decenas de búsquedas por género, sin repetir', () => {
    for (const genre of GENRES) {
      expect(genre.id).toMatch(/^[a-z0-9_]{1,30}$/);
      expect(genre.queries.length).toBeGreaterThanOrEqual(20);
      expect(new Set(genre.queries).size).toBe(genre.queries.length);
    }
    const mix = genreById('mezcla');
    expect(GENRES[0]).toBe(mix);
    expect(mix?.queries.length).toBeGreaterThan(400);
  });

  it('cada ronda hace una búsqueda que no se ha hecho aún', () => {
    const genre = { id: 'x', label: 'X', queries: ['a', 'b', 'c'] };
    expect(nextQuery(genre, new Set(['a', 'b']), () => 0.7)).toBe('c');
    expect(nextQuery(genre, new Set(['a']), () => 0.99)).toBe('c');
    expect(nextQuery(genre, new Set(['a', 'b', 'c']))).toBeNull();
  });
});

describe('cleanSong', () => {
  it('quita el ruido y saca el artista del título', () => {
    expect(cleanSong('Bad Bunny - Tití Me Preguntó (Video Oficial)', 'Bad Bunny')).toEqual({ title: 'Tití Me Preguntó', artist: 'Bad Bunny' });
    expect(cleanSong('Rosalía - DESPECHÁ [Official Video]', 'RosaliaVEVO')).toEqual({ title: 'DESPECHÁ', artist: 'Rosalía' });
    expect(cleanSong('La Bachata (Letra/Lyrics)', 'Manuel Turizo')).toEqual({ title: 'La Bachata', artist: 'Manuel Turizo' });
  });

  it('el audio oficial ya viene limpio', () => {
    expect(cleanSong('Columbia', 'Quevedo')).toEqual({ title: 'Columbia', artist: 'Quevedo' });
  });
});

describe('buildQuizCandidates', () => {
  const pool = [
    track('a', 'Quevedo - Columbia (Video Oficial)', 'Quevedo'),
    track('b', 'Despechá', 'Rosalía'),
    track('c', 'Mix reggaeton 1 hora', 'Mixes', 3_600_000),
    track('d', 'La Bachata', 'Manuel Turizo'),
    track('e', 'Columbia', 'Quevedo'),
    track('f', 'Tití Me Preguntó', 'Bad Bunny'),
    track('g', 'Intro', 'Alguien', 30_000),
    track('h', 'Provenza', 'Karol G'),
  ];

  it('quita mezclas, vídeos cortos y títulos repetidos', () => {
    const songs = buildQuizCandidates(pool, new Set(), () => 0.5) ?? [];
    expect(songs.map((s) => s.trackId).sort()).toEqual(['a', 'b', 'd', 'f', 'h']);
    expect(songs.find((s) => s.trackId === 'a')?.title).toBe('Columbia');
  });

  it('primero las que no han salido todavía', () => {
    const songs = buildQuizCandidates(pool, new Set(['a', 'b']), Math.random) ?? [];
    expect(songs.slice(0, 3).every((s) => s.trackId !== 'a' && s.trackId !== 'b')).toBe(true);
    expect(songs.length).toBe(5);
  });

  it('una canción de cada artista antes de repetir artista', () => {
    const songs = [
      { id: 1, artist: 'Quevedo' },
      { id: 2, artist: 'quevedo' },
      { id: 3, artist: 'Rosalía' },
      { id: 4, artist: 'Rosalia' },
      { id: 5, artist: 'Karol G' },
    ];
    expect(varyArtists(songs).map((s) => s.id)).toEqual([1, 3, 5, 2, 4]);
  });

  it('con menos de 4 canciones no hay ronda', () => {
    expect(buildQuizCandidates(pool.slice(0, 3), new Set())).toBeNull();
  });
});
