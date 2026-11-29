import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type ActionsProps = {
  /** Quien empezó el juego (o el conductor o el copiloto): puede terminarlo para todos. */
  canEnd: boolean;
  /** Mostrar «Salir del juego» (no tiene sentido si ya has salido). */
  canLeave?: boolean;
  busy: boolean;
  onLeave: () => void;
  onEnd: () => void;
  leaveLabel?: string;
};

/**
 * Salir de un juego en marcha y, para quien lo empezó, terminarlo para todos cuando quiera. Terminar
 * pide confirmación porque saca del juego a todo el coche.
 */
export function GameExitActions({ canEnd, canLeave = true, busy, onLeave, onEnd, leaveLabel = 'Salir del juego' }: ActionsProps) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <View style={styles.confirm} accessibilityLiveRegion="polite">
        <AppText variant="bodyStrong">¿Terminar el juego para todos?</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          Se acaba ahora mismo en todos los móviles. Si no se ha visto el resultado, la partida no puntúa.
        </AppText>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label="Sí, terminar" variant="danger" icon="stop-circle-outline" loading={busy} onPress={onEnd} />
          </View>
          <View style={styles.flex}>
            <Button label="Seguir" variant="secondary" disabled={busy} onPress={() => setConfirming(false)} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {canLeave ? (
        <View style={styles.flex}>
          <Button label={leaveLabel} variant="secondary" icon="exit-outline" disabled={busy} onPress={onLeave} />
        </View>
      ) : null}
      {canEnd ? (
        <View style={styles.flex}>
          <Button label="Terminar juego" variant="ghost" icon="stop-circle-outline" disabled={busy} onPress={() => setConfirming(true)} />
        </View>
      ) : null}
    </View>
  );
}

type LeftProps = {
  gameName: string;
  canEnd: boolean;
  busy: boolean;
  onRejoin: () => void;
  onEnd: () => void;
};

/** Has salido de un juego que sigue en marcha para los demás: puedes volver mientras dure. */
export function LeftGameCard({ gameName, canEnd, busy, onRejoin, onEnd }: LeftProps) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="exit-outline" size={24} color={colors.textSecondary} />
        <View style={styles.flex}>
          <AppText variant="heading">Has salido de «{gameName}»</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            Sigue en marcha para los demás. Puedes volver mientras dure.
          </AppText>
        </View>
      </View>
      <Button label="Volver al juego" icon="enter-outline" loading={busy} onPress={onRejoin} />
      {canEnd ? <GameExitActions canEnd canLeave={false} busy={busy} onLeave={() => undefined} onEnd={onEnd} /> : null}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
    flex: { flex: 1, minWidth: 140 },
    confirm: {
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: c.dangerSoft,
      borderWidth: 1,
      borderColor: c.danger,
    },
    card: {
      gap: spacing.sm + 4,
      padding: spacing.md + 4,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.border,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },
  });
