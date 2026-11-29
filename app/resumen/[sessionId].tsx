import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CarHero } from '@/components/coche/CarHero';
import { TripRanking } from '@/components/juegos/TripRanking';
import { MemoryWall } from '@/components/recuerdos/MemoryWall';
import { TripWrapped, type WrappedPerson } from '@/components/wrapped/TripWrapped';
import { SettlementCard } from '@/components/pagos/SettlementCard';
import { ShareTripSection } from '@/components/share/ShareTripSection';
import { AppText, Avatar, Badge, Button, Notice, Screen, ScreenHeader, SectionHeader, Skeleton, SkeletonCards, StatTile } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useTripMoney } from '@/hooks/useTripMoney';
import { useTripRanking } from '@/hooks/useTripRanking';
import { errorMessage } from '@/lib/errors';
import { formatDuration, formatEuros, formatKm } from '@/lib/format';
import { co2SavedKg, tripDateLabel } from '@/lib/history';
import { tripMoney } from '@/lib/tripMoney';
import { getSessionMembers, getSessionWithCar, type SessionWithCar } from '@/services/supabase/sessions';
import { getTripMetrics, type TripMetrics } from '@/services/supabase/trip';
import { spacing, useStyles, type Palette } from '@/theme';
import type { SessionMember } from '@/types/session';

/**
 * Resumen del viaje: distancia, tiempo, quién iba y el reparto de los gastos con quién paga a quién
 * (#25), el ranking final de los juegos (#33), el COPI Wrapped con la música del viaje (#35) y el
 * muro de fotos del viaje, que se borra 7 días después (#34).
 */
export default function ResumenScreen() {
  const styles = useStyles(makeStyles);
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const [session, setSession] = useState<SessionWithCar | null>(null);
  const [members, setMembers] = useState<SessionMember[]>([]);
  // Todos los que llegaron a entrar (también quien se bajó antes), para el DJ del Wrapped.
  const [everyone, setEveryone] = useState<SessionMember[]>([]);
  const [metrics, setMetrics] = useState<TripMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const myId = user?.id ?? null;
  const money = useTripMoney(sessionId ?? null, session?.status === 'finalizada');

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    Promise.all([getSessionWithCar(sessionId), getSessionMembers(sessionId), getTripMetrics(sessionId)])
      .then(([nextSession, nextMembers, nextMetrics]) => {
        if (!active) return;
        setSession(nextSession);
        setMembers(nextMembers.filter((member) => member.status === 'dentro'));
        setEveryone(nextMembers);
        setMetrics(nextMetrics);
      })
      .catch((err: unknown) => active && setError(errorMessage(err, 'No se ha podido cargar el resumen.')));
    return () => {
      active = false;
    };
  }, [sessionId]);

  const distance = metrics?.distance_m ?? 0;
  const seconds = metrics?.duration_s ?? 0;
  const summary =
    money.expenses !== null && money.payments !== null
      ? tripMoney(money.expenses, money.payments, members.map((member) => member.user_id), myId)
      : null;
  const started = session?.startedAt !== null;
  const names = useMemo(() => new Map(members.map((member) => [member.user_id, member.display_name])), [members]);
  const people = useMemo(
    () =>
      new Map<string, WrappedPerson>(
        everyone.map((member) => [member.user_id, { name: member.display_name, avatarKind: member.avatar_kind, avatarValue: member.avatar_value }]),
      ),
    [everyone],
  );
  const ranking = useTripRanking(sessionId ?? null);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        eyebrow={session?.endedAt ? `Fin del viaje · ${tripDateLabel(session.endedAt)}` : 'Fin del viaje'}
        title={session?.destination ? `¡Habéis llegado a ${session.destination.name}!` : '¡Habéis llegado!'}
        back={router.canGoBack()}
      />
      {error ? <Notice message={error} /> : null}
      {session === null && error === null ? (
        <>
          <Skeleton height={300} rounded={28} />
          <SkeletonCards count={2} />
        </>
      ) : null}

      {session ? (
        <>
          <CarHero car={session.car} code={session.nfcCode} overline="Viaje terminado">
            <Badge label={started ? 'Finalizado' : 'Cerrado sin salir'} tone={started ? 'success' : 'neutral'} />
          </CarHero>

          <View style={styles.grid}>
            <StatTile icon="map-marker-distance" tint="blue" label="Distancia" value={formatKm(distance)} />
            <StatTile icon="timer-outline" tint="violet" label="Duración" value={formatDuration(seconds)} />
            <StatTile icon="account-group" tint="teal" label="Personas" value={String(members.length)} />
            <StatTile icon="leaf" tint="green" label="CO₂ ahorrado" value={`${co2SavedKg(distance, members.length).toLocaleString('es-ES')} kg`} />
            <StatTile icon="gas-station" tint="amber" label="Gasolina" value={summary ? formatEuros(summary.fuelCents) : '…'} />
            <StatTile icon="cash-multiple" tint="pink" label="Total del viaje" value={summary ? formatEuros(summary.totalCents) : '…'} />
          </View>

          {money.error ? <Notice message={money.error} /> : null}
          {summary ? (
            <SettlementCard money={summary} people={everyone} myId={myId} pay={{ payees: money.payees, onMarkPaid: money.markPaid }} />
          ) : null}

          {started ? <TripRanking standings={ranking.standings} error={ranking.error} final={session.status === 'finalizada'} /> : null}
          {started ? <TripWrapped sessionId={session.id} people={people} /> : null}
          {started && session.status === 'finalizada' ? (
            <ShareTripSection
              session={session}
              distanceM={distance}
              durationS={seconds}
              people={members.length}
              co2Kg={co2SavedKg(distance, members.length)}
              standings={ranking.standings}
              myId={myId}
            />
          ) : null}

          <View style={styles.people}>
            <SectionHeader title="Quién iba" aside={`${members.length} personas`} />
            <View style={styles.avatars}>
              {members.map((member) => (
                <View key={member.user_id} style={styles.person}>
                  <Avatar kind={member.avatar_kind} value={member.avatar_value} size={56} label={member.display_name} />
                  <AppText variant="caption" numberOfLines={1} style={styles.center}>
                    {member.display_name}
                  </AppText>
                </View>
              ))}
            </View>
          </View>

          {started ? <MemoryWall sessionId={session.id} endedAt={session.endedAt} myId={myId} names={names} /> : null}
        </>
      ) : null}

      <Button label="Volver al inicio" icon="home" size="lg" onPress={() => router.replace('/')} />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 4 },
    center: { textAlign: 'center' },
    people: { gap: spacing.md },
    avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    person: { width: 72, alignItems: 'center', gap: 4 },
  });
