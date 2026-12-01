import type { Json } from '@/types/database';

import type { SongQuizMode } from './adivinaCancion';

/**
 * Salas de juego: antes de empezar un juego de la pestaña Juegos se abre una sala, se une quien
 * quiera y quien la abrió pulsa «Iniciar juego». Solo juegan los de la sala (lo comprueba el
 * servidor: open_lobby, join_lobby, start_lobby…). Funciones puras para la pantalla.
 */

export type LobbyStatus = 'abierta' | 'jugando' | 'cerrada';

export type Lobby = {
  id: string;
  sessionId: string;
  game: string;
  status: LobbyStatus;
  players: string[];
  createdBy: string;
  options: LobbyOptions;
};

/** Opciones del juego que se eligen al abrir la sala (por ahora, las de «Adivina la canción»). */
export type LobbyOptions = { mode: SongQuizMode | null; genre: string | null; genreLabel: string | null };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function readLobbyOptions(options: Json | null | undefined): LobbyOptions {
  const data = isRecord(options) ? options : {};
  const mode = data.mode === 'genero' ? 'genero' : data.mode === 'viaje' ? 'viaje' : null;
  const genre = typeof data.genre === 'string' && data.genre !== '' ? data.genre : null;
  const genreLabel = typeof data.genreLabel === 'string' && data.genreLabel !== '' ? data.genreLabel : null;
  return { mode, genre: mode === 'genero' ? genre : null, genreLabel: mode === 'genero' ? genreLabel : null };
}

/** Una fila de game_lobbies (de la API o de Realtime) a Lobby; null si no tiene forma. */
export function toLobby(row: Record<string, unknown> | null | undefined): Lobby | null {
  if (!row) return null;
  const { id, session_id: sessionId, game, status, players, created_by: createdBy, options } = row;
  if (typeof id !== 'string' || typeof sessionId !== 'string' || typeof game !== 'string' || typeof createdBy !== 'string') return null;
  if (status !== 'abierta' && status !== 'jugando' && status !== 'cerrada') return null;
  return {
    id,
    sessionId,
    game,
    status,
    players: Array.isArray(players) ? players.filter((player): player is string => typeof player === 'string') : [],
    createdBy,
    options: readLobbyOptions(options as Json),
  };
}

/** Lo que dice la sala de sus opciones: «Reggaetón», «Canciones del viaje»… */
export function lobbyOptionsLabel(options: LobbyOptions): string | null {
  if (options.mode === 'genero') return options.genreLabel ?? 'Canciones famosas';
  if (options.mode === 'viaje') return 'Canciones del viaje';
  return null;
}

/** Los que juegan y siguen en el coche, en el orden en que entraron a la sala. */
export function lobbyPlayers<T extends { user_id: string }>(lobby: Lobby | null, members: readonly T[]): T[] {
  if (lobby === null) return [];
  const byId = new Map(members.map((member) => [member.user_id, member]));
  return lobby.players.flatMap((id) => {
    const member = byId.get(id);
    return member ? [member] : [];
  });
}

/** ¿Puede pulsar «Iniciar juego»? Quien abrió la sala (o un administrador) y con alguien dentro. */
export function canStartLobby(lobby: Lobby | null, myId: string | null, isAdmin: boolean, playersInCar: number): boolean {
  if (lobby === null || lobby.status !== 'abierta' || myId === null) return false;
  return (lobby.createdBy === myId || isAdmin) && playersInCar > 0;
}
