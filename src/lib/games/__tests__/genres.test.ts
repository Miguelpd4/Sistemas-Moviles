import type { YouTubeTrack } from '@/types/youtube';

import { GENRES, buildQuizCandidates, cleanSong, genreById, pickQuery } from '../genres';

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

  it('elige una de las búsquedas del género', () => {
    const genre = GENRES[0];
    if (!genre) throw new Error('sin géneros');
    expect(pickQuery(genre, () => 0)).toBe(genre.queries[0]);
    expect(pickQuery(genre, () => 0.99)).toBe(genre.queries[genre.queries.length - 1]);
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

  it('con menos de 4 canciones no hay ronda', () => {
    expect(buildQuizCandidates(pool.slice(0, 3), new Set())).toBeNull();
  });
});
