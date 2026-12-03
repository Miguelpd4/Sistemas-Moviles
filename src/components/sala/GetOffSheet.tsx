import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, Notice, Sheet } from '@/components/ui';
import { useNfcScan } from '@/hooks/useNfcScan';
import { errorMessage } from '@/lib/errors';
import { checkGetOffTag, getOffSummary } from '@/lib/getOff';
import { leaveSession } from '@/services/supabase/sessions';
import { spacing, useTheme } from '@/theme';

type Props = {
  visible: boolean;
  sessionId: string;
  carCode: string;
  /** El viaje ya ha arrancado (entonces pagas tus km). */
  started: boolean;
  /** Ya has tocado la pegatina (has llegado desde ella con la app cerrada): no hace falta otra vez. */
  viaSticker: boolean;
  onClose: () => void;
  /** Ya te has bajado: volver al inicio. */
  onDone: () => void;
};

type Step = 'confirmar' | 'leyendo' | 'hecho';

/**
 * «Bajarme» (#30): en Android y en iPhone se toca la pegatina del coche para confirmar que te bajas (si no
 * funciona, «Bajarme sin la pegatina»); en la web o sin NFC, basta con confirmar.
 */
export function GetOffSheet({ visible, sessionId, carCode, started, viaSticker, onClose, onDone }: Props) {
  const { colors } = useTheme();
  const nfc = useNfcScan();
  const [step, setStep] = useState<Step>('confirmar');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (step === 'leyendo') nfc.cancel();
    if (step === 'hecho') {
      onDone();
      return;
    }
    setStep('confirmar');
    setError(null);
    nfc.clearError();
    onClose();
  };

  const getOff = async () => {
    setBusy(true);
    setError(null);
    try {
      await leaveSession(sessionId);
      setStep('hecho');
    } catch (err) {
      setError(errorMessage(err, 'No se ha podido bajar del viaje. Revisa la conexión y vuelve a intentarlo.'));
    } finally {
      setBusy(false);
    }
  };

  const scan = async () => {
    setError(null);
    setStep('leyendo');
    const code = await nfc.start();
    setStep('confirmar');
    if (code === null) return; // Cancelada o con error (el error está en nfc.error).
    const problem = checkGetOffTag(code, carCode);
    if (problem) setError(problem);
    else await getOff();
  };

  if (step === 'hecho') {
    return (
      <Sheet visible={visible} title="¡Buen viaje!" description="Te has bajado del coche." onClose={close}>
        <View style={styles.done}>
          <MaterialCommunityIcons name="hand-wave" size={44} color={colors.primary} />
          <AppText color={colors.textSecondary} style={styles.flex}>
            {getOffSummary(started)}
          </AppText>
        </View>
        <Button label="Volver al inicio" icon="home-outline" onPress={onDone} />
      </Sheet>
    );
  }

  const withSticker = nfc.supported === true && !viaSticker;
  return (
    <Sheet
      visible={visible}
      title={viaSticker ? '¿Te bajas del coche?' : 'Bajarme del coche'}
      description={
        step === 'leyendo'
          ? Platform.OS === 'ios'
            ? 'Acerca la parte de arriba del iPhone a la pegatina del coche y mantenlo quieto.'
            : 'Acerca la parte de atrás del móvil a la pegatina del coche y mantenlo quieto.'
          : viaSticker
            ? 'Has tocado la pegatina del coche en el que vas. Si te bajas, dejas tu asiento libre.'
            : withSticker
              ? 'Toca la pegatina del coche al bajarte: así se cierra tu parte del viaje.'
              : 'Dejarás tu asiento libre y no verás la música ni los juegos.'
      }
      onClose={close}
    >
      <AppText variant="caption" color={colors.textSecondary}>
        {getOffSummary(started)}
      </AppText>
      {error ?? nfc.error ? <Notice message={error ?? nfc.error ?? ''} /> : null}
      {step === 'leyendo' ? (
        <>
          <View style={styles.done} accessible accessibilityLabel="Esperando la pegatina">
            <MaterialCommunityIcons name="nfc-variant" size={44} color={colors.primary} />
            <AppText variant="heading" style={styles.flex}>
              Esperando la pegatina…
            </AppText>
          </View>
          <Button label="Cancelar" variant="ghost" onPress={() => nfc.cancel()} />
        </>
      ) : (
        <>
          {withSticker ? (
            <>
              <Button label="Tocar la pegatina para bajarme" icon="phone-portrait-outline" loading={busy} onPress={() => void scan()} />
              <Button label="Bajarme sin la pegatina" variant="ghost" disabled={busy} onPress={() => void getOff()} />
            </>
          ) : (
            <Button label="Sí, me bajo" icon="exit-outline" variant="danger" loading={busy} onPress={() => void getOff()} />
          )}
          <Button label="Me quedo en el coche" variant="secondary" disabled={busy} onPress={close} />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  done: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
