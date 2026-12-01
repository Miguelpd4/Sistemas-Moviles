import { DEFAULT_CLIP_MS, nobodyGuessed, readClipStartedAt, readSongClip, readSongQuizPayload, resumePlan, speedPoints } from '../adivinaCancion';

describe('readSongQuizPayload', () => {
  it('lee las opciones y la duración del fragmento', () => {
    expect(
      readSongQuizPayload({
        options: [
          { id: 'q1', label: 'Canción 1', detail: 'Artista 1' },
          { id: 'q2', label: 'Canción 2' },
        ],
        clipSeconds: 10,
      }),
    ).toEqual({
      options: [
        { id: 'q1', label: 'Canción 1', detail: 'Artista 1' },
        { id: 'q2', label: 'Canción 2', detail: undefined },
      ],
      clipSeconds: 10,
      mode: 'viaje',
      genre: null,
      genreLabel: null,
      clipStartedAt: null,
    });
  });
  it('lee el modo por género', () => {
    expect(readSongQuizPayload({ options: [], clipSeconds: 10, mode: 'genero', genre: 'reggaeton', genreLabel: 'Reggaetón' })).toMatchObject({
      mode: 'genero',
      genre: 'reggaeton',
      genreLabel: 'Reggaetón',
    });
  });
  it('descarta opciones mal formadas y usa 10 s por defecto', () => {
    const empty = { options: [], clipSeconds: 10, mode: 'viaje', genre: null, genreLabel: null, clipStartedAt: null };
    expect(readSongQuizPayload({ options: [{ id: 'q1' }, 7, { id: '', label: 'x' }] })).toEqual(empty);
    expect(readSongQuizPayload(null)).toEqual(empty);
  });
});

describe('readSongClip', () => {
  it('lee el fragmento de get_song_clip', () => {
    expect(readSongClip({ trackId: 't2', positionMs: 61234, clipMs: 10000 })).toEqual({ trackId: 't2', positionMs: 61234, clipMs: 10000 });
  });
  it('sin clipMs usa el valor por defecto', () => {
    expect(readSongClip({ trackId: 't2', positionMs: 0 })?.clipMs).toBe(DEFAULT_CLIP_MS);
  });
  it('null si falta la canción o el segundo', () => {
    expect(readSongClip({ positionMs: 1000 })).toBeNull();
    expect(readSongClip({ trackId: 't2', positionMs: -5 })).toBeNull();
    expect(readSongClip({ trackId: 't2', positionMs: 'x' })).toBeNull();
    expect(readSongClip(null)).toBeNull();
  });
});

describe('resumePlan', () => {
  it('vuelve a la canción que sonaba por donde iba', () => {
    expect(resumePlan({ trackId: 't1', progressMs: 83000, isPlaying: true })).toEqual({ kind: 'resume', trackId: 't1', positionMs: 83000 });
  });
  it('si no sonaba nada o estaba en pausa, para', () => {
    expect(resumePlan(null)).toEqual({ kind: 'pause' });
    expect(resumePlan({ trackId: null, progressMs: 0, isPlaying: false })).toEqual({ kind: 'pause' });
    expect(resumePlan({ trackId: 't1', progressMs: 5000, isPlaying: false })).toEqual({ kind: 'pause' });
  });
});

describe('nobodyGuessed', () => {
  it('pasa sola a la siguiente si nadie ha puntuado', () => {
    expect(nobodyGuessed([])).toBe(true);
    expect(nobodyGuessed([{ points: 0 }, { points: 0 }])).toBe(true);
    expect(nobodyGuessed([{ points: 0 }, { points: 100 }])).toBe(false);
  });
});

describe('fragmento de 10 s', () => {
  const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);

  it('lee cuándo empezó a sonar', () => {
    expect(readClipStartedAt({ clipStartedAt: new Date(T0).toISOString() })).toBe(T0);
    expect(readClipStartedAt({})).toBeNull();
    expect(readClipStartedAt({ clipStartedAt: 'ayer' })).toBeNull();
  });

  it('quien acierta antes suma más: de 100 a 50', () => {
    expect(speedPoints(T0, T0)).toBe(100);
    expect(speedPoints(T0 + 2000, T0)).toBe(90);
    expect(speedPoints(T0 + 8000, T0)).toBe(60);
    expect(speedPoints(T0 + 10_000, T0)).toBe(50);
    expect(speedPoints(T0 + 30_000, T0)).toBe(50);
    expect(speedPoints(T0 - 500, T0)).toBe(100);
    expect(speedPoints(T0 + 1000, T0)).toBeGreaterThan(speedPoints(T0 + 3000, T0));
  });
});
