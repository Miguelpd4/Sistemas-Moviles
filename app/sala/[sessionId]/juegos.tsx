import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ArrivalBet } from '@/components/juegos/ArrivalBet';
import { ArrivalSetup } from '@/components/juegos/ArrivalSetup';
import { BingoCard, BingoRanking, type BingoRow } from '@/components/juegos/BingoCard';
import { Countdown } from '@/components/juegos/Countdown';
import { GameExitActions, LeftGameCard } from '@/components/juegos/GameExit';
import { GameRoom } from '@/components/juegos/GameRoom';
import { GameLobby } from '@/components/juegos/GameLobby';
import { GuessWhoSong } from '@/components/juegos/GuessWhoSong';
import { PlateEntry, PlateFinders, PlateRanking, type PlateRow } from '@/components/juegos/PlateHunt';
import { OptionList, type GameOption } from '@/components/juegos/OptionList';
import { ResultsBars } from '@/components/juegos/ResultsBars';
import { SongQuizSetup } from '@/components/juegos/SongQuizSetup';
import { TripRanking } from '@/components/juegos/TripRanking';
import { AppText, Avatar, Badge, Button, Notice, Screen, ScreenHeader } from '@/components/ui';
import { gameInfo } from '@/games/registry';
import { useActiveRound } from '@/hooks/useActiveRound';
import { useArrivalBet } from '@/hooks/useArrivalBet';
import { useGameLobby } from '@/hooks/useGameLobby';
import { useBroadcast } from '@/hooks/useBroadcast';
import { useNow } from '@/hooks/useNow';
import { useQueue } from '@/hooks/useQueue';
import { useSession } from '@/hooks/useSession';
import { useTripMetrics } from '@/hooks/useTripMetrics';
import { useTripRanking } from '@/hooks/useTripRanking';
import { AppError, errorMessage } from '@/lib/errors';
import { CLIP_SECONDS, NEXT_SONG_DELAY_MS, SONG_QUIZ_SECONDS, nobodyGuessed, readSongQuizPayload, type SongQuizMode } from '@/lib/games/adivinaCancion';
import { buildQuizCandidates, genreById, nextQuery, type MusicGenre } from '@/lib/games/genres';
import { canStartLobby, lobbyPlayers, type Lobby } from '@/lib/games/lobby';
import { BINGO_SECONDS, makeCards, readBingoAnswer, readBingoCards, readBingoResult } from '@/lib/games/bingo';
import {
  PLATE_SECONDS,
  challengeExample,
  describeChallenge,
  formatPlate,
  normalizePlate,
  pickChallenge,
  plateMatches,
  readPlateAnswer,
  readPlateChallenge,
} from '@/lib/games/matriculas';
import { PROBABLE_SECONDS, pickQuestion } from '@/lib/games/probable';
import {
  GUESS_WHO_BLOCKER_MESSAGES,
  GUESS_WHO_SECONDS,
  expectedAnswers,
  guessWhoBlocker,
  readGuessWhoPayload,
  readSolutionOption,
} from '@/lib/games/quienLaPuso';
import { tally } from '@/lib/games/tally';
import { TRIVIAL_SECONDS, buildTrivia, readTrivialPayload, readTrivialSolution } from '@/lib/games/trivial';
import { formatKm } from '@/lib/format';
import { fetchNearbyPlaces } from '@/services/games/wikipedia';
import { searchYouTube } from '@/services/youtube/search';
import { closeLobby, joinLobby, leaveLobby, openLobby, startLobby } from '@/services/supabase/lobbies';
import { getMyPosition } from '@/services/location/watch';
import { vibrate } from '@/services/device/feedback';
import {
  bingoMark,
  closeRound,
  createRound,
  leaveRound,
  rejoinRound,
  revealRound,
  startGuessWho,
  startGenreQuiz,
  startSongQuiz,
  submitAnswer,
  submitPlate,
  type GameId,
} from '@/services/supabase/games';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';
import type { Json } from '@/types/database';

type ProbablePayload = { questionId?: string; question?: string; options?: GameOption[] };

function readPayload(payload: Json | undefined): ProbablePayload {
  return typeof payload === 'object' && payload !== null && !Array.isArray(payload) ? (payload as ProbablePayload) : {};
}

/**
 * Pestaña Juegos: el motor de rondas con «¿Quién es más probable que…?» (S2-09), «Adivina la
 * canción» (#21), «¿Quién la ha puesto?» (#22), «Bingo de carretera», «Trivial del camino» y
 * «Cazamatrículas» (#48), con la clasificación general del viaje debajo (#33).
 * Todos responden a la vez, nadie ve las respuestas hasta el final y el resultado aparece en todas
 * las pantallas. El conductor no juega.
 */
export default function JuegosScreen() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { sessionId, session, members, myId, isAdmin, isHost, online, send } = useSession();
  const {
    round: currentRound,
    answers,
    myAnswer,
    answeredBy,
    solution,
    usedQuestionIds,
    usedTrivialIds,
    usedPlateChallenges,
    loading,
    error,
    markAnswered,
    setMyAnswerLocal,
    leftBy,
    markLeft,
  } = useActiveRound();
  // Un resultado que ya he visto y he cerrado («Salir»): vuelvo al catálogo aunque quien lo empezó no lo haya cerrado.
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const round = currentRound !== null && currentRound.status !== 'activa' && currentRound.id === dismissedId ? null : currentRound;
  const [exitBusy, setExitBusy] = useState(false);
  // «Adivina la canción»: primero se elige con qué canciones (las del viaje o famosas de un género).
  const [quizSetup, setQuizSetup] = useState(false);
  // Canciones de YouTube ya buscadas por género (cada búsqueda nueva gasta cupo de YouTube).
  const genrePoolRef = useRef(new Map<string, { tracks: Awaited<ReturnType<typeof searchYouTube>>; queries: Set<string>; sent: Set<string> }>());
  const autoNextRef = useRef<string | null>(null);
  const answersRef = useRef<readonly { points: number }[]>([]);
  // Aviso cuando quien empezó el juego lo termina a medias.
  const [endedNotice, setEndedNotice] = useState<string | null>(null);
  const closingRef = useRef<string | null>(null);
  const activeRoundRef = useRef<string | null>(null);
  const metrics = useTripMetrics();
  // Kilómetro de oro (#76): va por su cuenta, encima de lo demás, porque dura todo el viaje.
  const arrival = useArrivalBet();
  // Antes de empezarlo se ve su preparación: reglas, hora de referencia y lo que falte (nunca «no hace nada»).
  const [arrivalSetup, setArrivalSetup] = useState(false);
  // Sala de juego: se abre, se une quien quiera y quien la abrió pulsa «Iniciar juego».
  const { lobby, error: lobbyError } = useGameLobby();
  const [lobbyBusy, setLobbyBusy] = useState(false);
  // Ranking general (#33): se recalcula cada vez que se revela una ronda (con sus puntos ya puestos).
  const [rankingKey, setRankingKey] = useState(0);
  useBroadcast('round', (change) => {
    if (change.new.status === 'revelada') setRankingKey((key) => key + 1);
    if (change.eventType === 'INSERT') setEndedNotice(null);
    // Mi partida se ha cerrado a medias y no he sido yo: lo ha terminado quien la empezó.
    if (change.new.status === 'cerrada' && change.new.id === activeRoundRef.current && closingRef.current !== change.new.id) {
      setEndedNotice('Quien empezó el juego lo ha terminado. Podéis empezar otro cuando queráis.');
    }
  });
  const ranking = useTripRanking(sessionId, rankingKey);
  const queue = useQueue();
  const [starting, setStarting] = useState<string | null>(null);
  // Lo que he elegido va con su ronda: en una ronda nueva se olvida solo.
  const [picked, setPicked] = useState<{ roundId: string; option: string } | null>(null);
  const selected = picked !== null && picked.roundId === round?.id ? picked.option : null;
  const [actionError, setActionError] = useState<string | null>(null);
  const now = useNow(500);
  const revealedRef = useRef<string | null>(null);

  const isGuessWho = round?.game === 'quien_la_puso';
  const isSongQuiz = round?.game === 'adivina_cancion';
  const isTrivial = round?.game === 'trivial';
  const isPlates = round?.game === 'matriculas';
  const isBingo = round?.game === 'bingo';
  const [marking, setMarking] = useState<string | null>(null);
  // Aviso de «¡Línea!» o «¡Bingo!», ligado a su ronda.
  const [cheer, setCheer] = useState<{ roundId: string; text: string } | null>(null);
  const probable = readPayload(round?.payload);
  const guess = useMemo(() => (isGuessWho ? readGuessWhoPayload(round?.payload) : null), [isGuessWho, round?.payload]);
  const quiz = useMemo(() => (isSongQuiz ? readSongQuizPayload(round?.payload) : null), [isSongQuiz, round?.payload]);
  const trivia = useMemo(() => (isTrivial ? readTrivialPayload(round?.payload) : null), [isTrivial, round?.payload]);
  const challenge = useMemo(() => (isPlates ? readPlateChallenge(round?.payload) : null), [isPlates, round?.payload]);
  const cards = useMemo(() => (isBingo ? readBingoCards(round?.payload) : {}), [isBingo, round?.payload]);
  const myCard = myId !== null ? (cards[myId] ?? null) : null;
  const myBingo = useMemo(() => (isBingo ? readBingoAnswer(myAnswer?.answer) : null), [isBingo, myAnswer]);
  const myMarked = useMemo(() => new Set(myBingo?.marked ?? []), [myBingo]);
  const probableOptions = probable.options;
  const options = useMemo<readonly GameOption[]>(
    () => (guess ? guess.options : quiz ? quiz.options : trivia ? trivia.options : (probableOptions ?? [])),
    [guess, quiz, trivia, probableOptions],
  );
  // Juegos musicales: se responde en los 10 s que suena el fragmento en el Modo conductor.
  const isMusicGame = isGuessWho || isSongQuiz;
  const clipStartedAt = quiz?.clipStartedAt ?? guess?.clipStartedAt ?? null;
  const totalSeconds = isMusicGame
    ? CLIP_SECONDS
    : isTrivial
        ? TRIVIAL_SECONDS
        : isPlates
          ? PLATE_SECONDS
          : isBingo
            ? BINGO_SECONDS
            : PROBABLE_SECONDS;
  const endsAt = round?.ends_at ? new Date(round.ends_at).getTime() : null;
  const secondsLeft = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const active = round?.status === 'activa';
  /** Ronda musical que aún no suena: no se puede responder todavía. */
  const waitingClip = isMusicGame && active && clipStartedAt === null;
  const myOption = selected ?? (myAnswer && typeof myAnswer.answer === 'object' && myAnswer.answer !== null && !Array.isArray(myAnswer.answer)
    ? String((myAnswer.answer as { option?: unknown }).option ?? '')
    : null);
  const canManage = round !== null && (isAdmin || round.created_by === myId);

  // Quien puso la canción no responde. Se sabe por la cola mientras la canción sigue en ella.
  const adderId = guess?.queueId ? (queue.items.find((item) => item.id === guess.queueId)?.added_by ?? null) : null;
  const iPutIt = isGuessWho && adderId !== null && adderId === myId;

  const roundId = round?.id ?? null;

  // Revelar cuando se acaba el tiempo o han respondido todos. Varios móviles pueden pedirlo: no pasa nada.
  // El conductor conduce: no se espera su respuesta.
  // Quien ha salido del juego tampoco cuenta.
  // Con sala, juegan solo los de la sala (y quien ha salido tampoco cuenta).
  const roundLobby = round?.lobby_id && lobby?.id === round.lobby_id ? lobby : null;
  const playerPool = roundLobby ? lobbyPlayers(roundLobby, members) : members;
  const playerIds = playerPool.filter((member) => member.role !== 'conductor' && !leftBy.has(member.user_id)).map((member) => member.user_id);
  /** En una ronda de sala, quien no está en la sala mira, pero no juega. */
  const spectator = roundLobby !== null && myId !== null && !roundLobby.players.includes(myId);
  const needed = isGuessWho ? expectedAnswers(playerIds, adderId) : playerIds.length;
  const answeredCount = [...answeredBy].filter((id) => !leftBy.has(id)).length;
  // En el bingo, answeredBy son quienes han cantado línea: la ronda sigue hasta el bingo o el tiempo.
  const everyone = !isBingo && needed > 0 && answeredCount >= needed;
  const iLeft = myId !== null && leftBy.has(myId);
  useEffect(() => {
    activeRoundRef.current = round !== null && round.status === 'activa' ? round.id : null;
  }, [round]);
  useEffect(() => {
    if (!active || roundId === null || revealedRef.current === roundId) return;
    if ((endsAt !== null && now >= endsAt) || everyone) {
      revealedRef.current = roundId;
      void revealRound(roundId).catch(() => {
        revealedRef.current = null;
      });
    }
  }, [active, roundId, endsAt, now, everyone]);

  const startProbable = async () => {
    const question = pickQuestion(usedQuestionIds);
    if (question === null) throw new AppError('Ya habéis jugado todas las preguntas de este viaje.');
    const roundOptions: GameOption[] = members.map((member) => ({
      id: member.user_id,
      label: member.display_name,
      avatarKind: member.avatar_kind,
      avatarValue: member.avatar_value,
    }));
    await createRound(sessionId, 'probable', { questionId: question.id, question: question.text, options: roundOptions }, null, PROBABLE_SECONDS);
  };

  /** En los juegos musicales el fragmento suena en el móvil del conductor: tiene que estar en la sala. */
  const requireDriver = () => {
    if (session !== null && !online.has(session.hostId)) {
      throw new AppError('El conductor tiene que tener abierto el Modo conductor: la canción suena en su móvil.');
    }
  };

  const startGuess = async () => {
    const blocker = guessWhoBlocker({ players: members.length });
    if (blocker !== null) throw new AppError(GUESS_WHO_BLOCKER_MESSAGES[blocker]);
    requireDriver();
    await startGuessWho(sessionId, GUESS_WHO_SECONDS);
  };

  /** Trivial: la pregunta sale de los sitios de Wikipedia cerca de este móvil (o del coche). */
  const startTrivial = async () => {
    let here: { lat: number; lon: number } | null = null;
    try {
      here = await getMyPosition();
    } catch (err) {
      if (metrics?.last_lat == null || metrics.last_lon == null) throw err;
      here = { lat: metrics.last_lat, lon: metrics.last_lon };
    }
    const places = await fetchNearbyPlaces(here);
    const question = buildTrivia(places, Math.random, usedTrivialIds);
    if (question === null) {
      throw new AppError('No hay bastantes sitios de Wikipedia a menos de 10 km. Probad al pasar por un pueblo o una ciudad.');
    }
    await createRound(sessionId, 'trivial', question.payload, question.solution, TRIVIAL_SECONDS);
  };

  /** Bingo: un cartón distinto para cada pasajero que está en el coche ahora. */
  const startBingo = async () => {
    const pool = lobby?.status === 'jugando' && lobby.game === 'bingo' ? lobbyPlayers(lobby, members) : members;
    const players = pool.filter((member) => member.role !== 'conductor').map((member) => member.user_id);
    if (players.length === 0) throw new AppError('Hace falta al menos un pasajero para jugar al bingo.');
    await createRound(sessionId, 'bingo', { cards: makeCards(players, Math.random) }, null, BINGO_SECONDS);
  };

  const startPlates = async () => {
    await createRound(sessionId, 'matriculas', { challenge: pickChallenge(Math.random, usedPlateChallenges) }, null, PLATE_SECONDS);
  };

  /**
   * Canciones famosas de un género: cada ronda hace una búsqueda nueva del género (artistas, épocas,
   * estilos…, sin repetir en el viaje) y manda candidatas que aún no se han mandado, de artistas
   * distintos. El servidor elige la buena sin repetir canción en el viaje.
   */
  const startGenre = async (genre: MusicGenre) => {
    const pool = genrePoolRef.current.get(genre.id) ?? { tracks: [], queries: new Set<string>(), sent: new Set<string>() };
    genrePoolRef.current.set(genre.id, pool);
    const query = nextQuery(genre, pool.queries, Math.random);
    if (query !== null) {
      try {
        const found = await searchYouTube(query, 20);
        pool.queries.add(query);
        const known = new Set(pool.tracks.map((track) => track.videoId));
        // Lo nuevo va delante: así la ronda sale sobre todo de la última búsqueda.
        pool.tracks = [...found.filter((track) => !known.has(track.videoId)), ...pool.tracks];
      } catch (err) {
        if (pool.tracks.length === 0) throw err;
      }
    }
    const candidates = buildQuizCandidates(pool.tracks, pool.sent, Math.random);
    if (candidates === null) throw new AppError(`No hemos encontrado bastantes canciones de ${genre.label}. Prueba con otro género.`);
    for (const candidate of candidates) pool.sent.add(candidate.trackId);
    await startGenreQuiz(sessionId, genre, candidates, SONG_QUIZ_SECONDS);
  };

  /** «Adivina la canción»: el fragmento suena en el Modo conductor, así que tiene que estar abierto. */
  const startQuiz = async (mode: SongQuizMode, genre: MusicGenre | null) => {
    requireDriver();
    if (mode === 'genero') {
      if (genre === null) throw new AppError('Elige un género.');
      await startGenre(genre);
    } else await startSongQuiz(sessionId, SONG_QUIZ_SECONDS);
  };

  const startGame = async (game: GameId) => {
    if (game === 'probable') await startProbable();
    else if (game === 'trivial') await startTrivial();
    else if (game === 'matriculas') await startPlates();
    else if (game === 'bingo') await startBingo();
    else if (game === 'quien_la_puso') await startGuess();
    else if (game === 'adivina_cancion') await startQuiz('viaje', null);
  };

  /** La primera ronda (o la siguiente) de la sala, con sus opciones. */
  const startLobbyRound = async (room: Lobby) => {
    if (room.game === 'adivina_cancion') await startQuiz(room.options.mode ?? 'viaje', genreById(room.options.genre));
    else await startGame(room.game as GameId);
  };

  /** Elegido el modo de «Adivina la canción», se abre su sala con esas opciones. */
  const startQuizFromSetup = async (mode: SongQuizMode, genre: MusicGenre | null) => {
    setStarting('adivina_cancion');
    setActionError(null);
    try {
      await openLobby(sessionId, 'adivina_cancion', { mode, genre: genre?.id ?? null, genreLabel: genre?.label ?? null });
      setQuizSetup(false);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setStarting(null);
    }
  };

  /** Del catálogo: se abre la sala del juego («Adivina la canción» y el Kilómetro de oro, antes su preparación). */
  const start = async (game: GameId) => {
    setActionError(null);
    if (game === 'adivina_cancion') {
      setQuizSetup(true);
      return;
    }
    if (game === 'llegada') {
      setArrivalSetup(true);
      return;
    }
    setStarting(game);
    try {
      await openLobby(sessionId, game, {});
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setStarting(null);
    }
  };

  /** Acciones de la sala: unirse, salir, iniciar (o siguiente ronda) y cerrar. */
  const lobbyAction = async (action: 'join' | 'leave' | 'start' | 'close') => {
    if (lobby === null) return;
    setLobbyBusy(true);
    setActionError(null);
    try {
      if (action === 'join') await joinLobby(lobby.id);
      else if (action === 'leave') await leaveLobby(lobby.id);
      else if (action === 'close') await closeLobby(lobby.id);
      else {
        if (lobby.status === 'abierta') await startLobby(lobby.id);
        await startLobbyRound({ ...lobby, status: 'jugando' });
      }
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setLobbyBusy(false);
    }
  };

  const vote = async (option: string) => {
    if (round === null || myId === null) return;
    vibrate();
    setPicked({ roundId: round.id, option });
    setActionError(null);
    try {
      await submitAnswer(round.id, { option });
      setMyAnswerLocal({ round_id: round.id, user_id: myId, answer: { option }, points: 0, created_at: new Date().toISOString() });
      markAnswered(myId);
      send('ronda', { roundId: round.id, userId: myId });
    } catch (err) {
      setPicked(null);
      setActionError(errorMessage(err));
    }
  };

  /** Cazamatrículas: se comprueba aquí para avisar al momento, y el servidor lo vuelve a comprobar. */
  const sendPlate = async (text: string): Promise<boolean> => {
    if (round === null || myId === null || challenge === null) return false;
    setActionError(null);
    const plate = normalizePlate(text);
    if (plate === null) {
      setActionError('Escribe la matrícula como 1234 BCD (cuatro números y tres consonantes).');
      return false;
    }
    if (!plateMatches(challenge, plate)) {
      setActionError(`${formatPlate(plate)} no cumple el reto. ¡Sigue buscando!`);
      return false;
    }
    try {
      const points = await submitPlate(round.id, plate);
      vibrate();
      const position = points === 10 ? answeredBy.size + 1 : [100, 75, 50, 25].indexOf(points) + 1;
      setMyAnswerLocal({ round_id: round.id, user_id: myId, answer: { plate, position }, points, created_at: new Date().toISOString() });
      markAnswered(myId);
      send('ronda', { roundId: round.id, userId: myId });
      return true;
    } catch (err) {
      setActionError(errorMessage(err));
      return false;
    }
  };

  /** Bingo: marca una casilla. Las marcas no se quitan: tócala solo cuando la veas. */
  const markCell = async (item: string) => {
    if (round === null || myId === null || myBingo === null) return;
    setMarking(item);
    setActionError(null);
    try {
      const result = readBingoResult(await bingoMark(round.id, item));
      const newLine = result.line !== null && myBingo.line === null;
      setMyAnswerLocal({
        round_id: round.id,
        user_id: myId,
        answer: { marked: [...myBingo.marked, item], ...(result.line !== null ? { line: result.line } : {}), ...(result.bingo ? { bingo: true } : {}) },
        points: result.points,
        created_at: new Date().toISOString(),
      });
      if (result.bingo) {
        vibrate();
        setCheer({ roundId: round.id, text: `¡BINGO! +${result.points} puntos` });
      } else if (newLine) {
        vibrate();
        markAnswered(myId);
        send('ronda', { roundId: round.id, userId: myId });
        setCheer({ roundId: round.id, text: `¡Línea! Eres el ${result.line}º en cantarla: +${result.points} puntos` });
      }
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setMarking(null);
    }
  };

  const next = async () => {
    if (round === null) return;
    const game = round.game as GameId;
    setStarting(game);
    setActionError(null);
    try {
      await closeRound(round.id);
      // Sigue con las mismas opciones: las de la sala o, sin sala, las de la ronda.
      if (roundLobby) await startLobbyRound(roundLobby);
      else if (game === 'adivina_cancion' && quiz?.mode === 'genero') await startQuiz('genero', genreById(quiz.genre));
      else await startGame(game);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setStarting(null);
    }
  };

  // Si nadie acierta la canción, se enseña la respuesta unos segundos y pasa sola a la siguiente
  // (la pasa el móvil de quien empezó el juego, para que no salgan dos a la vez). Nadie puntúa.
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  const quizRevealedId = isSongQuiz && round !== null && round.status === 'revelada' ? round.id : null;
  const autoNext = quizRevealedId !== null && round !== null && round.created_by === myId;
  const quizNeverSounded = quizRevealedId !== null && clipStartedAt === null;
  useEffect(() => {
    if (!autoNext || quizRevealedId === null || autoNextRef.current === quizRevealedId) return;
    // Si el fragmento no llegó a sonar (Modo conductor cerrado), no se sigue sola: se avisa.
    if (quizNeverSounded) return;
    const timer = setTimeout(() => {
      if (!nobodyGuessed(answersRef.current)) return;
      autoNextRef.current = quizRevealedId;
      void next();
    }, NEXT_SONG_DELAY_MS);
    return () => clearTimeout(timer);
    // next cambia en cada render; el temporizador solo depende de la ronda revelada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoNext, quizRevealedId, quizNeverSounded]);

  const finish = async () => {
    if (round === null) return;
    closingRef.current = round.id;
    setExitBusy(true);
    try {
      // Terminar el juego cierra su sala (y la ronda); sin sala, solo la ronda.
      if (roundLobby) await closeLobby(roundLobby.id);
      else await closeRound(round.id);
    } catch (err) {
      closingRef.current = null;
      setActionError(errorMessage(err));
    } finally {
      setExitBusy(false);
    }
  };

  /** Salir del juego en marcha (o volver). Los demás lo saben por el aviso `ronda`. */
  const setLeft = async (left: boolean) => {
    if (round === null || myId === null) return;
    setExitBusy(true);
    setActionError(null);
    try {
      // Con sala, salir del juego es salir de la sala (y volver, unirse otra vez).
      if (left) {
        if (roundLobby) await leaveLobby(roundLobby.id);
        await leaveRound(round.id);
      } else {
        if (roundLobby) await joinLobby(roundLobby.id);
        if (leftBy.has(myId)) await rejoinRound(round.id);
      }
      markLeft(myId, left);
      if (left) setPicked(null);
      send('ronda', { roundId: round.id, userId: myId, left });
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setExitBusy(false);
    }
  };

  const result = useMemo(() => {
    const votes = answers
      .map((row) => {
        const answer = row.answer as { option?: unknown } | null;
        return { userId: row.user_id, option: typeof answer?.option === 'string' ? answer.option : '' };
      })
      .filter((row) => row.option !== '');
    return tally(votes, options);
  }, [answers, options]);
  const myPoints = answers.find((row) => row.user_id === myId)?.points ?? 0;
  const info = round ? gameInfo(round.game) : undefined;

  // La sala del juego: quién está dentro y quién puede iniciarla (o pasar a la siguiente ronda) y cerrarla.
  const roomPlayers = lobbyPlayers(lobby, members).filter((member) => member.role !== 'conductor');
  const roomManager = lobby !== null && myId !== null && (lobby.createdBy === myId || isAdmin);
  const roomCanStart = lobby?.status === 'jugando' ? roomManager && roomPlayers.length > 0 : canStartLobby(lobby, myId, isAdmin, roomPlayers.length);
  const roomCreator = lobby ? (members.find((member) => member.user_id === lobby.createdBy)?.display_name ?? 'alguien') : '';
  const renderRoom = (room: Lobby) => (
    <GameRoom
      lobby={room}
      info={gameInfo(room.game)}
      players={roomPlayers}
      creatorName={roomCreator}
      myId={myId}
      isHost={isHost}
      canStart={round === null && roomCanStart}
      startLabel={room.status === 'jugando' ? 'Siguiente ronda' : 'Iniciar juego'}
      canClose={roomManager}
      busy={lobbyBusy}
      onJoin={() => void (round !== null && active ? setLeft(false) : lobbyAction('join'))}
      onLeave={() => void lobbyAction('leave')}
      onStart={() => void lobbyAction('start')}
      onClose={() => void lobbyAction('close')}
    />
  );
  const trivialSolution = isTrivial ? readTrivialSolution(solution) : null;
  const memberById = useMemo(() => new Map(members.map((member) => [member.user_id, member])), [members]);
  const finders = useMemo(
    () =>
      [...answeredBy].flatMap((id) => {
        const member = memberById.get(id);
        return member ? [{ id, name: member.display_name, avatarKind: member.avatar_kind, avatarValue: member.avatar_value }] : [];
      }),
    [answeredBy, memberById],
  );
  const plateRows = useMemo<PlateRow[]>(
    () =>
      answers
        .flatMap((row): PlateRow[] => {
          const found = readPlateAnswer(row.answer);
          const member = memberById.get(row.user_id);
          if (!found || !member) return [];
          return [
            {
              id: row.user_id,
              name: member.display_name,
              avatarKind: member.avatar_kind,
              avatarValue: member.avatar_value,
              plate: found.plate,
              position: found.position,
              points: row.points,
            },
          ];
        })
        .sort((a, b) => a.position - b.position),
    [answers, memberById],
  );
  const myPlate = isPlates && myAnswer ? readPlateAnswer(myAnswer.answer) : null;
  const bingoRows = useMemo<BingoRow[]>(
    () =>
      answers
        .flatMap((row): BingoRow[] => {
          const member = memberById.get(row.user_id);
          if (!member) return [];
          const answer = readBingoAnswer(row.answer);
          return [
            {
              id: row.user_id,
              name: member.display_name,
              avatarKind: member.avatar_kind,
              avatarValue: member.avatar_value,
              marked: answer.marked.length,
              line: answer.line,
              bingo: answer.bingo,
              points: row.points,
            },
          ];
        })
        .sort((a, b) => b.points - a.points || b.marked - a.marked),
    [answers, memberById],
  );
  const bingoWinner = bingoRows.find((row) => row.bingo) ?? null;
  const cheerText = cheer !== null && cheer.roundId === round?.id ? cheer.text : null;
  const solutionId = readSolutionOption(solution);
  const solutionOption = solutionId ? (options.find((option) => option.id === solutionId) ?? null) : null;

  const myResult = (() => {
    if (isBingo) {
      if (myPoints > 0) return `Has sumado ${myPoints} puntos`;
      return isHost ? 'Tú conducías: el bingo era para los pasajeros.' : 'Esta vez no has cantado nada.';
    }
    if (isPlates) {
      if (myPoints > 0) return `¡Has cazado la tuya! +${myPoints} puntos`;
      return isHost ? 'Tú conducías: este reto era para los pasajeros.' : 'Esta vez no la has encontrado.';
    }
    if (myPoints > 0) return `¡Has acertado! +${myPoints} puntos`;
    if (isGuessWho && solutionId !== null && solutionId === myId) return '¡Era tuya! A ver si alguien te ha pillado.';
    return myOption ? 'Esta vez no has acertado.' : 'No has votado.';
  })();

  return (
    <Screen>
      <ScreenHeader eyebrow="Para todo el coche" title="Juegos" />
      {error ? <Notice message={error} /> : null}
      {actionError ? <Notice message={actionError} /> : null}
      {lobbyError ? <Notice message={lobbyError} /> : null}
      {endedNotice && round === null ? <Notice tone="info" message={endedNotice} /> : null}
      <ArrivalBet arrival={arrival} people={members} myId={myId} />

      {loading && round === null ? (
        <ActivityIndicator color={colors.primary} />
      ) : round === null && lobby !== null ? (
        <View style={styles.block}>
          {renderRoom(lobby)}
          <TripRanking standings={ranking.standings} error={ranking.error} />
        </View>
      ) : round === null && arrivalSetup && (arrival.phase === 'none' || arrival.phase === 'result') ? (
        <ArrivalSetup
          arrival={arrival}
          sessionId={sessionId}
          isAdmin={isAdmin}
          onCancel={() => setArrivalSetup(false)}
          onStarted={() => setArrivalSetup(false)}
        />
      ) : round === null && quizSetup ? (
        <SongQuizSetup
          busy={starting === 'adivina_cancion'}
          onStart={(mode, genre) => void startQuizFromSetup(mode, genre)}
          onCancel={() => setQuizSetup(false)}
        />
      ) : round === null ? (
        <>
          <GameLobby
            players={members.length}
            starting={starting}
            onStart={(game) => void start(game.id)}
            hidden={arrival.phase === 'betting' || arrival.phase === 'waiting' ? ['llegada'] : []}
          />
          <TripRanking standings={ranking.standings} error={ranking.error} />
        </>
      ) : active && iLeft ? (
        <View style={styles.block}>
          <LeftGameCard
            gameName={info?.name ?? 'el juego'}
            canEnd={canManage}
            busy={exitBusy}
            onRejoin={() => void setLeft(false)}
            onEnd={() => void finish()}
          />
          <TripRanking standings={ranking.standings} error={ranking.error} />
        </View>
      ) : active && spectator && roundLobby ? (
        <View style={styles.block}>
          {renderRoom(roundLobby)}
          <TripRanking standings={ranking.standings} error={ranking.error} />
        </View>
      ) : active ? (
        <View style={styles.block}>
          <View style={styles.question}>
            <View style={styles.questionTop}>
              <Badge label={quiz?.genreLabel ? `${info?.name ?? 'Juego'} · ${quiz.genreLabel}` : (info?.name ?? 'Juego')} tone="primary" />
              {endsAt && !waitingClip ? <Countdown secondsLeft={secondsLeft} totalSeconds={totalSeconds} /> : null}
            </View>
            {guess ? <GuessWhoSong title={guess.title} artist={guess.artist} albumArtUrl={guess.albumArtUrl} /> : null}
            <AppText variant="display" accessibilityRole="header">
              {guess
                ? '¿Quién ha puesto esta canción?'
                : quiz
                  ? '¿Qué canción suena?'
                  : trivia
                    ? trivia.question
                    : challenge
                      ? describeChallenge(challenge)
                      : isBingo
                        ? '¡A buscar por la ventanilla!'
                        : (probable.question ?? '¿…?')}
            </AppText>
            {isBingo ? (
              <AppText variant="label" color={colors.textSecondary}>
                Toca cada casilla cuando la veas (no se puede desmarcar). Primera línea: 30, 20 o 10 puntos según el orden.
                Cartón completo: 100 más y se acaba la ronda.
              </AppText>
            ) : null}
            {trivia?.clue ? (
              <View style={styles.clue}>
                <Ionicons name="book-outline" size={18} color={colors.primary} />
                <AppText style={styles.flex} color={colors.textSecondary}>
                  «{trivia.clue}»
                </AppText>
              </View>
            ) : null}
            {challenge ? (
              <AppText variant="label" color={colors.textSecondary}>
                Por ejemplo: {challengeExample(challenge)}. Solo valen las matrículas nuevas (4 números y 3 letras).
              </AppText>
            ) : null}
            {quiz ? (
              <View style={styles.progress}>
                <Ionicons name="volume-high" size={18} color={colors.primary} />
                <AppText variant="label" color={colors.textSecondary}>
                  Escucha: suenan {quiz.clipSeconds} segundos en el coche
                </AppText>
              </View>
            ) : null}
            <View style={styles.progress}>
              <Ionicons name="people" size={18} color={colors.textSecondary} />
              <AppText variant="label" color={colors.textSecondary}>
                {isBingo
                  ? `${answeredBy.size} ${answeredBy.size === 1 ? 'ha cantado' : 'han cantado'} línea`
                  : `${answeredCount} de ${needed} ${isPlates ? 'la han encontrado' : 'han votado'}`}
                {leftBy.size > 0 ? ` · ${leftBy.size} ${leftBy.size === 1 ? 'ha salido' : 'han salido'}` : ''}
              </AppText>
            </View>
          </View>
          {isBingo ? (
            <>
              {cheerText ? <Notice tone="success" message={cheerText} /> : null}
              {isHost ? (
                <Notice tone="info" message="Tú conduces: el bingo es para los pasajeros. Al final verás quién ha ganado." />
              ) : myCard ? (
                <BingoCard card={myCard} marked={myMarked} disabled={secondsLeft <= 0} marking={marking} onMark={(item) => void markCell(item)} />
              ) : (
                <Notice tone="info" message="Esta ronda empezó antes de que entraras: no tienes cartón. Espera a la siguiente." />
              )}
              <PlateFinders people={finders} emptyText="Nadie ha cantado línea todavía." />
            </>
          ) : isPlates ? (
            <>
              {isHost ? (
                <Notice tone="info" message="Tú conduces: que busquen los pasajeros. Al final verás quién ha ganado." />
              ) : (
                <PlateEntry
                  disabled={secondsLeft <= 0}
                  found={myPlate ? { plate: myPlate.plate, points: myPoints } : null}
                  onSubmit={sendPlate}
                />
              )}
              <PlateFinders people={finders} />
            </>
          ) : iPutIt ? (
            <View style={styles.secret}>
              <Ionicons name="eye-off" size={28} color={colors.primary} />
              <AppText variant="heading">La has puesto tú</AppText>
              <AppText color={colors.textSecondary} style={styles.center}>
                Esta vez no respondes. ¡Disimula y no te delates!
              </AppText>
            </View>
          ) : (
            <>
              {waitingClip ? (
                <Notice tone="info" message="Preparando la canción en el Modo conductor… En cuanto suene tendréis 10 segundos." />
              ) : isMusicGame ? (
                <AppText variant="label" color={colors.primaryText} style={styles.center}>
                  ¡Rápido! Cuanto antes aciertes, más puntos: de 100 a 50.
                </AppText>
              ) : null}
              <OptionList options={options} selected={myOption} disabled={secondsLeft <= 0 || waitingClip} onSelect={(id) => void vote(id)} />
              <AppText variant="caption" color={colors.textTertiary} style={styles.center}>
                {myOption
                  ? isMusicGame
                    ? 'Si cambias de respuesta, cuenta el tiempo del último cambio.'
                    : 'Puedes cambiar tu voto mientras quede tiempo.'
                  : quiz
                    ? 'Toca la canción que creas. Nadie verá las respuestas hasta el final.'
                    : trivia
                      ? 'Toca el sitio que creas. Nadie verá las respuestas hasta el final.'
                      : 'Toca a quien creas. Nadie verá los votos hasta el final.'}
              </AppText>
            </>
          )}
          <GameExitActions
            canEnd={canManage}
            busy={exitBusy}
            onLeave={() => void setLeft(true)}
            onEnd={() => void finish()}
          />
        </View>
      ) : (
        <View style={styles.block}>
          <View style={styles.question}>
            <Badge label="Resultado" tone="primary" />
            {isBingo ? (
              <AppText variant="display" color={colors.primaryText}>
                {bingoWinner ? `¡Bingo de ${bingoWinner.name}!` : 'Nadie ha cantado bingo'}
              </AppText>
            ) : challenge ? (
              <AppText variant="title">{describeChallenge(challenge)}</AppText>
            ) : trivia ? (
              trivialSolution && solutionOption ? (
                <View style={styles.winnerText}>
                  <AppText variant="caption" color={colors.textSecondary}>
                    {trivia.kind === 'mas_cerca' ? 'El más cercano era…' : 'Era…'}
                  </AppText>
                  <AppText variant="display" color={colors.primaryText}>
                    {solutionOption.label}
                  </AppText>
                  <AppText variant="label" color={colors.textSecondary}>
                    A {formatKm(trivialSolution.distanceM)} de donde se hizo la pregunta
                  </AppText>
                  {trivialSolution.extract ? (
                    <AppText color={colors.textSecondary} numberOfLines={5}>
                      {trivialSolution.extract}
                    </AppText>
                  ) : null}
                </View>
              ) : (
                <ActivityIndicator color={colors.primary} />
              )
            ) : quiz ? (
              solutionOption ? (
                <View style={styles.winnerText}>
                  <AppText variant="caption" color={colors.textSecondary}>
                    Era…
                  </AppText>
                  <AppText variant="display" color={colors.primaryText}>
                    {solutionOption.label}
                  </AppText>
                  {solutionOption.detail ? <AppText color={colors.textSecondary}>{solutionOption.detail}</AppText> : null}
                </View>
              ) : (
                <ActivityIndicator color={colors.primary} />
              )
            ) : guess ? (
              <>
                <GuessWhoSong title={guess.title} artist={guess.artist} albumArtUrl={guess.albumArtUrl} />
                {solutionOption ? (
                  <View style={styles.winner}>
                    <Avatar kind={solutionOption.avatarKind ?? 'preset'} value={solutionOption.avatarValue ?? ''} size={48} />
                    <AppText variant="display" color={colors.primaryText} style={styles.flex}>
                      La puso {solutionOption.label}
                    </AppText>
                  </View>
                ) : (
                  <ActivityIndicator color={colors.primary} />
                )}
              </>
            ) : (
              <>
                <AppText variant="title">{probable.question ?? ''}</AppText>
                {result.winners.length > 0 ? (
                  <AppText variant="display" color={colors.primaryText}>
                    {result.winners.map((id) => options.find((option) => option.id === id)?.label ?? '').join(' y ')}
                  </AppText>
                ) : (
                  <AppText color={colors.textSecondary}>Nadie ha votado esta vez.</AppText>
                )}
              </>
            )}
            <AppText variant="label" color={myPoints > 0 ? colors.success : colors.textSecondary}>
              {myResult}
            </AppText>
          </View>
          {isMusicGame && !active && clipStartedAt === null ? (
            <Notice message="La canción no llegó a sonar: el conductor tiene que tener abierto el Modo conductor." />
          ) : isSongQuiz && nobodyGuessed(answers) ? (
            <Notice
              tone="info"
              message={
                autoNext
                  ? 'Nadie la ha adivinado: nadie suma puntos. Pasamos a la siguiente canción en unos segundos…'
                  : 'Nadie la ha adivinado: nadie suma puntos. Enseguida suena la siguiente.'
              }
            />
          ) : null}
          {isBingo ? (
            <>
              <BingoRanking rows={bingoRows} />
              {myCard ? <BingoCard card={myCard} marked={myMarked} disabled marking={null} /> : null}
            </>
          ) : isPlates ? (
            <PlateRanking rows={plateRows} />
          ) : (
            <ResultsBars result={result} options={options} icon={isTrivial ? 'location' : 'musical-notes'} />
          )}
          {canManage ? (
            <View style={styles.actions}>
              <Button
                label={isGuessWho || isSongQuiz ? 'Otra canción' : isPlates ? 'Otro reto' : isBingo ? 'Otro cartón' : 'Otra pregunta'}
                icon="refresh"
                size="lg"
                loading={starting !== null}
                onPress={() => void next()}
              />
              <Button label="Terminar juego" variant="secondary" icon="stop-circle-outline" loading={exitBusy} onPress={() => void finish()} />
            </View>
          ) : (
            <View style={styles.actions}>
              <AppText color={colors.textSecondary} style={styles.center}>
                Quien lanzó el juego decide si seguís.
              </AppText>
              <Button label="Salir del juego" variant="secondary" icon="exit-outline" onPress={() => round !== null && setDismissedId(round.id)} />
            </View>
          )}
          <TripRanking standings={ranking.standings} error={ranking.error} />
        </View>
      )}
      <View style={styles.bottomSpace} />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    block: { gap: spacing.md },
    question: {
      gap: spacing.sm + 2,
      padding: spacing.md + 4,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    questionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    progress: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    secret: {
      alignItems: 'center',
      gap: spacing.xs,
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: c.primarySoft,
    },
    winner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
    winnerText: { gap: 2 },
    clue: {
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.sm + 4,
      borderRadius: radius.md,
      backgroundColor: c.surface,
    },
    flex: { flex: 1 },
    center: { textAlign: 'center' },
    actions: { gap: spacing.sm },
    bottomSpace: { height: 72 },
  });
