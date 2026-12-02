import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Badge, Button, IconTile, Notice, PressableScale } from '@/components/ui';

import { GameExitActions } from './GameExit';
import type { ArrivalBetState } from '@/hooks/useArrivalBet';
import { errorMessage } from '@/lib/errors';
import { clockLabel, diffLabel, shiftBet } from '@/lib/games/llegada';
import { formatClock } from '@/lib/format';
import { vibrate } from '@/services/device/feedback';
import { fonts, radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type Person = { user_id: string; display_name: string; avatar_kind: string; avatar_value: string };

type Props = { arrival: ArrivalBetState; people: readonly Person[]; myId: string | null };

const STEPS = [-5, -1, 1, 5] as const;

/**
 * «Kilómetro de oro» (#76) en la pestaña Juegos, encima de lo demás porque dura todo el viaje:
 * apostar la hora (5 min), esperar a llegar y ver quién se acercó más.
 */
export function ArrivalBet({ arrival, people, myId }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const accent = colors.accents.amber;
  const roundId = arrival.round?.id ?? null;
  // Lo que estoy eligiendo va con su ronda: en otra ronda se olvida solo.
  const [draft, setDraft] = useState<{ roundId: string; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Un resultado que ya he visto y he cerrado yo (sin cerrarlo para todos).
  const [hiddenId, setHiddenId] = useState<string | null>(null);
  if (arrival.round === null || roundId === null || hiddenId === roundId) return null;

  const base = arrival.myBet ?? arrival.proposedAt ?? arrival.eta ?? arrival.now;
  const choice = draft !== null && draft.roundId === roundId ? draft.at : base;
  const byId = new Map(people.map((person) => [person.user_id, person]));
  const name = (id: string) => (id === myId ? 'Tú' : (byId.get(id)?.display_name ?? 'Alguien'));

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const move = (minutes: number) => {
    vibrate('light');
    setDraft({ roundId, at: shiftBet(choice, minutes, arrival.now) });
  };

  return (
    <View style={styles.card}>
      <View style={[styles.stripe, { backgroundColor: accent.solid }]} />
      <View style={styles.head}>
        <IconTile icon="flag-checkered" tint="amber" solid size={44} />
        <View style={styles.flex}>
          <View style={styles.overline}>
            <AppText variant="overline" color={accent.text} style={styles.flex} numberOfLines={1}>
              Kilómetro de oro
            </AppText>
            {arrival.phase === 'betting' ? (
              <Badge label={`Quedan ${formatClock(arrival.secondsLeft * 1000)}`} tone="primary" />
            ) : arrival.phase === 'waiting' ? (
              <Badge label="Cerradas" tone="neutral" />
            ) : null}
          </View>
          <AppText variant="heading" numberOfLines={2}>
            {arrival.phase === 'result'
              ? `Llegasteis a las ${arrival.arrivedAt !== null ? clockLabel(arrival.arrivedAt) : '—'}`
              : `¿A qué hora llegáis${arrival.destinationName ? ` a ${arrival.destinationName}` : ''}?`}
          </AppText>
        </View>
      </View>
      {error ? <Notice message={error} /> : null}

      {arrival.iLeft && arrival.phase !== 'result' ? (
        <>
          <AppText color={colors.textSecondary}>Has salido de este juego. Sigue para los demás hasta que lleguéis.</AppText>
          <Button label="Volver al juego" icon="enter-outline" loading={busy} onPress={() => void run(arrival.rejoin)} />
          {arrival.canClose ? (
            <GameExitActions canEnd canLeave={false} busy={busy} onLeave={() => undefined} onEnd={() => void run(arrival.close)} />
          ) : null}
        </>
      ) : arrival.phase === 'betting' ? (
        <>
          <AppText variant="caption" color={colors.textSecondary}>
            {arrival.proposedAt !== null ? `La pista: las ${clockLabel(arrival.proposedAt)}. ¿Te fías? ` : ''}Gana quien más se acerque: 100, 60 y 30 puntos.
          </AppText>
          <AppText style={styles.clock} accessibilityLabel={`Tu apuesta: las ${clockLabel(choice)}`} numberOfLines={1}>
            {clockLabel(choice)}
          </AppText>
          <View style={styles.picker}>
            {STEPS.map((step) => (
              <StepButton key={step} step={step} onPress={() => move(step)} />
            ))}
          </View>
          <Button
            label={arrival.myBet === null ? `Apostar por las ${clockLabel(choice)}` : arrival.myBet === choice ? 'Apuesta guardada' : `Cambiar a las ${clockLabel(choice)}`}
            icon={arrival.myBet === choice ? 'checkmark' : 'flag'}
            loading={busy}
            disabled={arrival.myBet === choice}
            onPress={() => void run(() => arrival.bet(choice))}
          />
          <AppText variant="caption" color={colors.textTertiary} style={styles.center}>
            {arrival.bettors === 0 ? 'Nadie ha apostado todavía.' : `${arrival.bettors} ${arrival.bettors === 1 ? 'apuesta' : 'apuestas'} hasta ahora.`}
          </AppText>
          <GameExitActions canEnd={arrival.canClose} busy={busy} onLeave={() => void run(arrival.leave)} onEnd={() => void run(arrival.close)} />
        </>
      ) : arrival.phase === 'waiting' ? (
        <>
          <View style={styles.mine}>
            <Ionicons name="time-outline" size={20} color={accent.text} />
            <AppText style={styles.flex}>
              {arrival.myBet !== null ? `Tu apuesta: las ${clockLabel(arrival.myBet)}.` : 'No llegaste a apostar.'} Se decide al llegar.
            </AppText>
          </View>
          <AppText variant="caption" color={colors.textSecondary}>
            {arrival.destinationName
              ? `Al llegar a ${arrival.destinationName}, el Modo conductor lo resuelve solo. Si no, el conductor o el copiloto pulsan «¡Hemos llegado!», o se resuelve al finalizar el viaje.`
              : 'El conductor o el copiloto lo resolverán al llegar con «¡Hemos llegado!»; si no, se resuelve solo al finalizar el viaje.'}
          </AppText>
          {arrival.canArrive ? <Button label="¡Hemos llegado!" icon="flag" loading={busy} onPress={() => void run(arrival.arrive)} /> : null}
          <GameExitActions canEnd={arrival.canClose} busy={busy} onLeave={() => void run(arrival.leave)} onEnd={() => void run(arrival.close)} />
        </>
      ) : (
        <>
          {arrival.results.length === 0 ? (
            <AppText color={colors.textSecondary}>Nadie apostó esta vez.</AppText>
          ) : (
            <View style={styles.results}>
              {arrival.results.map((row) => {
                const person = byId.get(row.userId);
                return (
                  <View
                    key={row.userId}
                    style={[styles.result, row.userId === myId && { backgroundColor: accent.soft }]}
                    accessible
                    accessibilityLabel={`${row.place}º, ${name(row.userId)}: las ${clockLabel(row.at)}, ${diffLabel(row.at, arrival.arrivedAt ?? row.at)}, ${row.points} puntos`}
                  >
                    <AppText variant="bodyStrong" style={styles.place}>
                      {row.place}º
                    </AppText>
                    {person ? <Avatar kind={person.avatar_kind} value={person.avatar_value} size={32} /> : null}
                    <View style={styles.flex}>
                      <AppText variant="bodyStrong" numberOfLines={1}>
                        {name(row.userId)} · {clockLabel(row.at)}
                      </AppText>
                      <AppText variant="caption" color={colors.textSecondary}>
                        {diffLabel(row.at, arrival.arrivedAt ?? row.at)}
                      </AppText>
                    </View>
                    <AppText variant="heading" color={row.points > 0 ? accent.text : colors.textTertiary}>
                      +{row.points}
                    </AppText>
                  </View>
                );
              })}
            </View>
          )}
          {arrival.canClose ? (
            <Button label="Terminar juego" variant="secondary" icon="stop-circle-outline" loading={busy} onPress={() => void run(arrival.close)} />
          ) : (
            <Button label="Salir del juego" variant="secondary" icon="exit-outline" onPress={() => setHiddenId(roundId)} />
          )}
        </>
      )}
    </View>
  );
}

function StepButton({ step, onPress }: { step: number; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${step > 0 ? 'Más' : 'Menos'} ${Math.abs(step)} ${Math.abs(step) === 1 ? 'minuto' : 'minutos'}`}
      onPress={onPress}
      style={styles.step}
      haptic={false}
    >
      <AppText variant="label" color={colors.text}>
        {step > 0 ? `+${step}` : `−${Math.abs(step)}`}
      </AppText>
    </PressableScale>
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
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 4 },
    overline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 24 },
    flex: { flex: 1 },
    center: { textAlign: 'center' },
    picker: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
    clock: { textAlign: 'center', fontFamily: fonts.black, fontSize: 48, lineHeight: 54, letterSpacing: -1.2, color: c.text },
    step: {
      minWidth: 56,
      height: 44,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surfaceStrong,
    },
    mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm + 4, borderRadius: radius.md, backgroundColor: c.surface },
    results: { gap: spacing.xs + 2 },
    result: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, padding: spacing.sm, borderRadius: radius.md },
    place: { width: 28, textAlign: 'center' },
  });
