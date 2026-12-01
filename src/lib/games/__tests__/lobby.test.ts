import { canStartLobby, lobbyOptionsLabel, lobbyPlayers, readLobbyOptions, toLobby, type Lobby } from '../lobby';

const row = {
  id: 'l1',
  session_id: 's1',
  game: 'adivina_cancion',
  status: 'abierta',
  players: ['bea', 'carlos', 'fuera'],
  created_by: 'bea',
  options: { mode: 'genero', genre: 'reggaeton', genreLabel: 'Reggaetón' },
};

describe('salas de juego', () => {
  it('lee la sala de la base de datos', () => {
    const lobby = toLobby(row);
    expect(lobby).toMatchObject({ id: 'l1', status: 'abierta', players: ['bea', 'carlos', 'fuera'], createdBy: 'bea' });
    expect(lobby?.options).toEqual({ mode: 'genero', genre: 'reggaeton', genreLabel: 'Reggaetón' });
    expect(toLobby({ ...row, status: 'rara' })).toBeNull();
    expect(toLobby(null)).toBeNull();
  });

  it('las opciones solo tienen género en el modo por género', () => {
    expect(readLobbyOptions({ mode: 'viaje', genre: 'rock' })).toEqual({ mode: 'viaje', genre: null, genreLabel: null });
    expect(readLobbyOptions(null)).toEqual({ mode: null, genre: null, genreLabel: null });
    expect(lobbyOptionsLabel({ mode: 'genero', genre: 'rock', genreLabel: 'Rock' })).toBe('Rock');
    expect(lobbyOptionsLabel({ mode: 'viaje', genre: null, genreLabel: null })).toBe('Canciones del viaje');
    expect(lobbyOptionsLabel({ mode: null, genre: null, genreLabel: null })).toBeNull();
  });

  it('juegan los de la sala que siguen en el coche, en orden de entrada', () => {
    const lobby = toLobby(row) as Lobby;
    const members = [{ user_id: 'carlos' }, { user_id: 'dani' }, { user_id: 'bea' }];
    expect(lobbyPlayers(lobby, members).map((m) => m.user_id)).toEqual(['bea', 'carlos']);
    expect(lobbyPlayers(null, members)).toEqual([]);
  });

  it('inicia quien la abrió o un administrador, con alguien dentro', () => {
    const lobby = toLobby(row) as Lobby;
    expect(canStartLobby(lobby, 'bea', false, 2)).toBe(true);
    expect(canStartLobby(lobby, 'carlos', false, 2)).toBe(false);
    expect(canStartLobby(lobby, 'carlos', true, 2)).toBe(true);
    expect(canStartLobby(lobby, 'bea', false, 0)).toBe(false);
    expect(canStartLobby({ ...lobby, status: 'jugando' }, 'bea', false, 2)).toBe(false);
  });
});
