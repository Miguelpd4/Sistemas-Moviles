import { expectedAnswers, guessWhoBlocker, readGuessWhoPayload, readSolutionOption } from '../quienLaPuso';

describe('readGuessWhoPayload', () => {
  it('lee el payload de start_guess_who', () => {
    const payload = readGuessWhoPayload({
      queueId: 'q1',
      title: 'Canción',
      artist: 'Artista',
      albumArtUrl: 'https://i.scdn.co/a.jpg',
      options: [
        { id: 'u1', label: 'Ana', avatarKind: 'preset', avatarValue: 'avatar-01' },
        { id: 'u2', label: 'Bea' },
      ],
    });
    expect(payload).toEqual({
      queueId: 'q1',
      title: 'Canción',
      artist: 'Artista',
      albumArtUrl: 'https://i.scdn.co/a.jpg',
      options: [
        { id: 'u1', label: 'Ana', avatarKind: 'preset', avatarValue: 'avatar-01' },
        { id: 'u2', label: 'Bea', avatarKind: undefined, avatarValue: undefined },
      ],
      clipStartedAt: null,
    });
  });
  it('descarta opciones mal formadas y aguanta un payload vacío', () => {
    expect(readGuessWhoPayload({ options: [{ id: 'u1' }, 'x', null, { id: 'u2', label: 'Bea' }] }).options).toEqual([
      { id: 'u2', label: 'Bea', avatarKind: undefined, avatarValue: undefined },
    ]);
    expect(readGuessWhoPayload(null)).toEqual({ queueId: null, title: '', artist: '', albumArtUrl: null, options: [], clipStartedAt: null });
    expect(readGuessWhoPayload([1, 2]).options).toEqual([]);
  });
});

describe('readSolutionOption', () => {
  it('saca la persona de la solución', () => {
    expect(readSolutionOption({ option: 'u2' })).toBe('u2');
  });
  it('null si aún no se ve o no tiene forma', () => {
    expect(readSolutionOption(null)).toBeNull();
    expect(readSolutionOption({ option: 3 })).toBeNull();
    expect(readSolutionOption('u2')).toBeNull();
  });
});

describe('guessWhoBlocker', () => {
  it('con 3 personas se puede (la canción la elige el servidor)', () => {
    expect(guessWhoBlocker({ players: 3 })).toBeNull();
  });
  it('con menos de 3 personas no', () => {
    expect(guessWhoBlocker({ players: 2 })).toBe('not_enough_players');
  });
});

describe('expectedAnswers', () => {
  it('todos menos quien la puso', () => {
    expect(expectedAnswers(['a', 'b', 'c', 'd'], 'b')).toBe(3);
  });
  it('si quien la puso ya no está, todos', () => {
    expect(expectedAnswers(['a', 'b', 'c'], 'z')).toBe(3);
    expect(expectedAnswers(['a', 'b', 'c'], null)).toBe(3);
  });
});
