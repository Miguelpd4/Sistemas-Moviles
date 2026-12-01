import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Button, Notice, Switch } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { pushStatusText, type PushStatus } from '@/lib/notifications';
import { disablePush, enablePush, getPushStatus } from '@/services/notifications/push';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

/**
 * Perfil → Notificaciones (#36): activar o desactivar los avisos con la app cerrada (viaje
 * terminado, turno de DJ y pagos pendientes) en este móvil.
 */
export function NotificationsCard() {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getPushStatus()
      .then((next) => active && setStatus(next))
      .catch(() => active && setStatus('sin_configurar'));
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      setStatus(on ? await enablePush() : await disablePush());
    } catch (err) {
      setError(errorMessage(err, 'No se han podido cambiar las notificaciones.'));
    } finally {
      setBusy(false);
    }
  };

  if (status === null) return null;
  const canToggle = status === 'activadas' || status === 'desactivadas';
  return (
    <View style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">
        Notificaciones
      </AppText>
      {canToggle ? (
        <Switch
          label="Avisos con la app cerrada"
          description={pushStatusText(status)}
          value={status === 'activadas'}
          disabled={busy}
          onChange={(value) => void toggle(value)}
        />
      ) : (
        <AppText color={colors.textSecondary}>{pushStatusText(status)}</AppText>
      )}
      {status === 'denegadas' ? (
        <Button label="Abrir los ajustes del móvil" variant="secondary" icon="settings-outline" onPress={() => void Linking.openSettings()} />
      ) : null}
      {error ? <Notice message={error} /> : null}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: { gap: spacing.sm + 4, padding: spacing.md + 4, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  });
