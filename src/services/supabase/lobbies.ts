import { toAppError } from '@/lib/errors';
import { toLobby, type Lobby } from '@/lib/games/lobby';
import type { Json } from '@/types/database';

import { supabase } from './client';

/** Salas de juego: abrir, unirse, salir, iniciar y cerrar (todo por RPC). */

/** La sala abierta o jugando del viaje, si hay. */
export async function getActiveLobby(sessionId: string): Promise<Lobby | null> {
  const { data, error } = await supabase
    .from('game_lobbies')
    .select('*')
    .eq('session_id', sessionId)
    .in('status', ['abierta', 'jugando'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw toAppError(error, 'No se ha podido cargar la sala del juego.');
  return toLobby(data as Record<string, unknown> | null);
}

export async function openLobby(sessionId: string, game: string, options: Json = {}): Promise<string> {
  const { data, error } = await supabase.rpc('open_lobby', { p_session_id: sessionId, p_game: game, p_options: options });
  if (error) throw toAppError(error, 'No se ha podido abrir la sala del juego.');
  return data;
}

export async function joinLobby(lobbyId: string): Promise<void> {
  const { error } = await supabase.rpc('join_lobby', { p_lobby_id: lobbyId });
  if (error) throw toAppError(error, 'No se ha podido entrar en la sala.');
}

export async function leaveLobby(lobbyId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_lobby', { p_lobby_id: lobbyId });
  if (error) throw toAppError(error, 'No se ha podido salir de la sala.');
}

export async function startLobby(lobbyId: string): Promise<void> {
  const { error } = await supabase.rpc('start_lobby', { p_lobby_id: lobbyId });
  if (error) throw toAppError(error, 'No se ha podido iniciar el juego.');
}

export async function closeLobby(lobbyId: string): Promise<void> {
  const { error } = await supabase.rpc('close_lobby', { p_lobby_id: lobbyId });
  if (error) throw toAppError(error, 'No se ha podido terminar el juego.');
}
