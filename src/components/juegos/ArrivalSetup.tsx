import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, IconTile, Notice, PressableScale } from '@/components/ui';
import type { ArrivalBetState } from '@/hooks/useArrivalBet';
import { errorMessage } from '@/lib/errors';
import { ARRIVAL_POINTS, arrivalSourceText, clockLabel, defaultArrivalGuess, shiftBet } from '@/lib/games/llegada';
import { vibrate } from '@/services/device/feedback';
import { fonts, radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type Props = {
  arrival: ArrivalBetState;
  sessionId: string;
  /** Conductor o copiloto: pueden ir a poner el destino. */
  isAdmin: boolean;
  onCancel: () => void;
  onStarted: () => void;
};

const STEPS = [-5, -1, 1, 5] as const;

/**
 * Antes de empezar el «Kilómetro de oro» (#76): las reglas, la hora de referencia (la del mapa si
 * hay ruta; si no, a ojo) y «Empezar las apuestas». Nunca se queda sin hacer nada: lo que falte se
 * explica aquí mismo, al lado del botón.
 */
export function ArrivalSetup({ arrival, sessionId, isAdmin, onCancel, onStarted }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const accent = colors.accents.amber;
  // Mientras no se toque, la hora sigue a la del mapa (o a la propuesta a ojo); al tocarla, se queda.
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggested = arrival.source === 'mapa' && arrival.eta !== null ? arrival.eta : defaultArrivalGuess(arrival.now);
  const at = chosen ?? suggested;
  const calculating = arrival.source === 'calculando';

  const move = (minutes: number) => {
    vibrate('light');
    setChosen(shiftBet(at, minutes, arrival.now + 60_000));
  };

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await arrival.start(at);
      onStarted();
    } catch (err) {
      setError(errorMessage(err, 'No se ha podido empezar el Kilómetro de oro. Revisa la conexión y vuelve a intentarlo.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={[styles.stripe, { backgroundColor: accent.solid }]} />
      <View style={styles.head}>
        <IconTile icon="flag-checkered" tint="amber" solid size={52} />
        <View style={styles.flex}>
          <AppText variant="overline" color={accent.text}>
            Kilómetro de oro
          </AppText>
          <AppText variant="heading" numberOfLines={2}>
            {arrival.destinationName ? `¿A qué hora llegáis a ${arrival.destinationName}?` : '¿A qué hora llegáis?'}
          </AppText>
        </View>
      </View>

      <View style={styles.rules} accessible>
        <Rule icon="timer-outline" text="Todos tienen 5 minutos para apostar la hora de llegada." color={colors.textSecondary} />
        <Rule
          icon="trophy-outline"
          text={`Gana quien más se acerque: ${ARRIVAL_POINTS.join(', ')} puntos. Mientras tanto se puede jugar a lo demás.`}
          color={colors.textSecondary}
        />
        <Rule
          icon="flag-outline"
          text={
            arrival.destinationName
              ? 'Al llegar al destino el Modo conductor lo resuelve solo; si no, el conductor o el copiloto pulsan «¡Hemos llegado!», o se resuelve al finalizar el viaje.'
              : 'Lo resuelven el conductor o el copiloto con «¡Hemos llegado!»; si no, se resuelve al finalizar el viaje.'
          }
          color={colors.textSecondary}
        />
      </View>

      {arrival.tripEnded ? (
        <Notice tone="info" message="El viaje ya ha terminado: el Kilómetro de oro se juega durante el viaje." />
      ) : (
        <>
          <View style={styles.reference}>
            <View style={styles.sourceRow}>
              {calculating ? (
                <ActivityIndicator size="small" color={accent.text} />
              ) : (
                <Ionicons name={arrival.source === 'mapa' ? 'map-outline' : 'hand-left-outline'} size={18} color={accent.text} />
              )}
              <AppText variant="caption" color={colors.textSecondary} style={styles.flex}>
                {chosen !== null ? 'Hora elegida por ti.' : arrivalSourceText(arrival.source, arrival.destinationName, arrival.routeProblem)}
              </AppText>
            </View>
            <AppText style={styles.clock} accessibilityLabel={`Hora de referencia: las ${clockLabel(at)}`} numberOfLines={1}>
              {clockLabel(at)}
            </AppText>
            <View style={styles.picker}>
              {STEPS.map((step) => (
                <StepButton key={step} step={step} onPress={() => move(step)} />
              ))}
            </View>
            <AppText variant="caption" color={colors.textTertiary} style={styles.center}>
              Es la pista que verán todos al apostar. Cada uno apuesta la suya.
            </AppText>
          </View>

          {arrival.destinationName === null && isAdmin ? (
            <Button
              label="Poner el destino primero"
              variant="secondary"
              icon="flag-outline"
              onPress={() => router.navigate({ pathname: '/sala/[sessionId]/viaje', params: { sessionId } })}
            />
          ) : null}
          {error ? <Notice message={error} /> : null}
          <Button label="Empezar las apuestas" icon="flag" size="lg" loading={busy} onPress={() => void start()} />
        </>
      )}
      <Button label="Volver a los juegos" variant="ghost" disabled={busy} onPress={onCancel} />
    </View>
  );
}

function Rule({ icon, text, color }: { icon: 'timer-outline' | 'trophy-outline' | 'flag-outline'; text: string; color: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.rule}>
      <Ionicons name={icon} size={18} color={color} />
      <AppText variant="caption" color={color} style={styles.flex}>
        {text}
      </AppText>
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
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },
    flex: { flex: 1 },
    center: { textAlign: 'center' },
    rules: { gap: spacing.xs + 2 },
    rule: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    reference: { gap: spacing.sm, padding: spacing.sm + 4, borderRadius: radius.md, backgroundColor: c.surface },
    sourceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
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
  });
