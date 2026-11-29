import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';

import { AppText, Button, Notice, SectionHeader } from '@/components/ui';
import { env } from '@/config/env';
import { useMemories } from '@/hooks/useMemories';
import { useTripWrapped } from '@/hooks/useTripWrapped';
import { errorMessage } from '@/lib/errors';
import type { Standings } from '@/lib/ranking';
import { buildShareCard, shareFileName } from '@/lib/shareCard';
import { vibrate } from '@/services/device/feedback';
import { shareView } from '@/services/share/shareImage';
import type { SessionWithCar } from '@/services/supabase/sessions';
import { spacing, useTheme } from '@/theme';

import { TripShareCard } from './TripShareCard';

type Props = {
  session: SessionWithCar;
  distanceM: number;
  durationS: number;
  people: number;
  co2Kg: number;
  standings: Standings | null;
  myId: string | null;
};

const domain = env.webUrl.replace(/^https?:\/\//, '');

/**
 * Tarjeta del viaje para compartir (#78), en el Resumen: la vista previa tal cual saldrá la imagen
 * y el botón que la comparte (o la descarga en un navegador que no deja compartir archivos).
 */
export function ShareTripSection({ session, distanceM, durationS, people, co2Kg, standings, myId }: Props) {
  const { colors } = useTheme();
  const ref = useRef<HostInstance>(null);
  const { wrapped } = useTripWrapped(session.id);
  const { memories } = useMemories(session.id, myId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const top = wrapped?.topTracks[0] ?? null;
  const card = useMemo(
    () =>
      buildShareCard({
        destinationName: session.destination?.name ?? null,
        carName: session.carName,
        endedAt: session.endedAt,
        distanceM,
        durationS,
        people,
        co2Kg,
        song: top ? { title: top.title, artist: top.artist } : null,
        winners: (standings?.winners ?? []).map((row) => ({ name: row.name, points: row.points })),
        photoUrls: (memories ?? []).map((memory) => memory.url),
        isDemo: session.isDemo,
      }),
    [session, distanceM, durationS, people, co2Kg, top, standings, memories],
  );

  const share = async () => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const result = await shareView(ref, {
        fileName: shareFileName(session.destination?.name ?? null, session.endedAt),
        title: card.title,
        message: card.message,
      });
      vibrate('success');
      setDone(result === 'downloaded' ? 'Imagen descargada: ya puedes subirla a WhatsApp o Instagram.' : null);
    } catch (err) {
      setError(errorMessage(err, 'No se ha podido compartir la tarjeta del viaje.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.section}>
      <SectionHeader title="Comparte el viaje" />
      <AppText variant="caption" color={colors.textSecondary}>
        Una imagen con los km, el CO₂ ahorrado, la canción del viaje, quién ganó y vuestras fotos, lista para WhatsApp o Instagram.
      </AppText>
      <TripShareCard ref={ref} card={card} domain={domain} />
      {error ? <Notice message={error} /> : null}
      {done ? <Notice tone="success" message={done} /> : null}
      <Button label="Compartir viaje" icon="share-social" loading={busy} onPress={() => void share()} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm + 4 },
});
