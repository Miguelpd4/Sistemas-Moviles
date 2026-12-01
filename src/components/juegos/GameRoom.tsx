import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, IconTile } from '@/components/ui';
import type { GameInfo } from '@/games/registry';
import { lobbyOptionsLabel, type Lobby } from '@/lib/games/lobby';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type Person = { user_id: string; display_name: string; avatar_kind: string; avatar_value: string };

type Props = {
  lobby: Lobby;
  info: GameInfo | undefined;
  /** Los de la sala que siguen en el coche. */
  players: readonly Person[];
  creatorName: string;
  myId: string | null;
  isHost: boolean;
  canStart: boolean;
  canClose: boolean;
  /** «Iniciar juego» o, entre rondas, «Siguiente ronda». */
  startLabel?: string;
  busy: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onStart: () => void;
  onClose: () => void;
};

/**
 * La sala de un juego antes de empezar (o entre rondas): quién se ha unido, «Unirme» / «Salir de la
 * sala» y, para quien la abrió, «Iniciar juego». Hasta que no se inicia, no suena ni empieza nada.
 */
export function GameRoom({ lobby, info, players, creatorName, myId, isHost, canStart, canClose, startLabel = 'Iniciar juego', busy, onJoin, onLeave, onStart, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const accent = colors.accents[info?.tint ?? 'blue'];
  const joined = myId !== null && lobby.players.includes(myId);
  const options = lobbyOptionsLabel(lobby.options);
  const playing = lobby.status === 'jugando';

  return (
    <View style={styles.card}>
      <View style={[styles.stripe, { backgroundColor: accent.solid }]} />
      <View style={styles.head}>
        <IconTile icon={info?.icon ?? 'gamepad-variant'} tint={info?.tint ?? 'blue'} solid size={52} />
        <View style={styles.flex}>
          <AppText variant="overline" color={accent.text}>
            {playing ? 'Partida en marcha' : lobby.createdBy === myId ? 'Tu sala' : `Sala de ${creatorName}`}
          </AppText>
          <AppText variant="heading" numberOfLines={2}>
            {info?.name ?? 'Juego'}
          </AppText>
          {options ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {options}
            </AppText>
          ) : null}
        </View>
      </View>

      <AppText variant="caption" color={colors.textSecondary}>
        {playing
          ? 'Puedes unirte a la partida cuando quieras. Solo juegan los de la sala.'
          : 'Únete si quieres jugar. Cuando estéis listos, quien abrió la sala pulsa «Iniciar juego».'}
      </AppText>

      <View style={styles.players} accessible accessibilityLabel={`En la sala: ${players.map((p) => p.display_name).join(', ') || 'nadie todavía'}`}>
        <AppText variant="label">
          {players.length === 0 ? 'Aún no hay nadie' : `${players.length} ${players.length === 1 ? 'jugador' : 'jugadores'}`}
        </AppText>
        <View style={styles.avatars}>
          {players.map((person) => (
            <View key={person.user_id} style={styles.person}>
              <Avatar kind={person.avatar_kind} value={person.avatar_value} size={44} />
              <AppText variant="caption" numberOfLines={1} style={styles.name}>
                {person.user_id === myId ? 'Tú' : person.display_name}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      {isHost ? (
        <View style={styles.note}>
          <Ionicons name="car-sport-outline" size={18} color={colors.textSecondary} />
          <AppText variant="caption" color={colors.textSecondary} style={styles.flex}>
            Tú conduces: no juegas, pero puedes iniciar o cerrar la sala.
          </AppText>
        </View>
      ) : joined ? (
        <Button label="Salir de la sala" variant="secondary" icon="exit-outline" disabled={busy} onPress={onLeave} />
      ) : (
        <Button label={playing ? 'Unirme a la partida' : 'Unirme'} icon="enter-outline" loading={busy} onPress={onJoin} />
      )}
      {canStart ? <Button label={startLabel} icon="play" size="lg" loading={busy} onPress={onStart} /> : null}
      {canClose ? <Button label={playing ? 'Terminar juego' : 'Cerrar la sala'} variant="ghost" disabled={busy} onPress={onClose} /> : null}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm + 4,
      padding: spacing.md + 4,
      paddingLeft: spacing.md + 8,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },
    flex: { flex: 1 },
    players: { gap: spacing.sm, padding: spacing.sm + 4, borderRadius: radius.md, backgroundColor: c.surface },
    avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 4 },
    person: { alignItems: 'center', width: 60, gap: 4 },
    name: { textAlign: 'center' },
    note: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  });
