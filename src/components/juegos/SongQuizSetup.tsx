import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, IconTile, PressableScale } from '@/components/ui';
import type { SongQuizMode } from '@/lib/games/adivinaCancion';
import { GENRES, type MusicGenre } from '@/lib/games/genres';
import { radius, spacing, useStyles, useTheme, type Palette } from '@/theme';

type Props = {
  busy: boolean;
  onStart: (mode: SongQuizMode, genre: MusicGenre | null) => void;
  onCancel: () => void;
};

/**
 * Antes de «Adivina la canción»: jugar con las canciones que ya han sonado en el viaje o con
 * canciones famosas de un género (reggaetón, pop, rock…). Suenan 10 s de un momento al azar.
 */
export function SongQuizSetup({ busy, onStart, onCancel }: Props) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const accent = colors.accents.pink;
  const [mode, setMode] = useState<SongQuizMode>('viaje');
  const [genre, setGenre] = useState<MusicGenre | null>(null);
  const ready = mode === 'viaje' || genre !== null;

  const option = (value: SongQuizMode, icon: 'car-sport' | 'globe-outline', title: string, text: string) => {
    const selected = mode === value;
    return (
      <PressableScale
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${title}. ${text}`}
        onPress={() => setMode(value)}
        style={[styles.option, selected && { borderColor: accent.solid, backgroundColor: accent.soft }]}
        scaleTo={0.98}
      >
        <Ionicons name={icon} size={24} color={selected ? accent.text : colors.textSecondary} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {text}
          </AppText>
        </View>
        <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? accent.text : colors.textTertiary} />
      </PressableScale>
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <IconTile icon="music-circle" tint="pink" solid size={48} />
        <View style={styles.flex}>
          <AppText variant="overline" color={accent.text}>
            Adivina la canción
          </AppText>
          <AppText variant="heading">¿Con qué canciones jugáis?</AppText>
        </View>
      </View>
      <AppText variant="caption" color={colors.textSecondary}>
        Suenan 10 segundos de un momento cualquiera de la canción en el Modo conductor. Si nadie la acierta, nadie puntúa y pasa sola a la siguiente. Primero se abre una sala para que entre quien quiera.
      </AppText>

      <View style={styles.options} accessibilityRole="radiogroup">
        {option('viaje', 'car-sport', 'Canciones del viaje', 'Las que ya han sonado o están en la cola de Música. Hacen falta 3 distintas.')}
        {option('genero', 'globe-outline', 'Canciones famosas', 'Elige un género: cada ronda busca artistas y épocas distintas en YouTube.')}
      </View>

      {mode === 'genero' ? (
        <View style={styles.genres}>
          <AppText variant="label" color={colors.textSecondary}>
            Elige el género
          </AppText>
          <View style={styles.chips}>
            {GENRES.map((item) => {
              const selected = genre?.id === item.id;
              return (
                <PressableScale
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={item.label}
                  onPress={() => setGenre(item)}
                  style={[styles.chip, selected && { backgroundColor: accent.solid, borderColor: accent.solid }]}
                  scaleTo={0.95}
                >
                  <AppText variant="label" color={selected ? colors.textOnPrimary : colors.text}>
                    {item.label}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
        </View>
      ) : null}

      <Button
        label={mode === 'genero' && genre ? `Abrir sala: ${genre.label}` : mode === 'genero' ? 'Elige un género' : 'Abrir sala: canciones del viaje'}
        icon="play"
        size="lg"
        loading={busy}
        disabled={!ready}
        onPress={() => onStart(mode, mode === 'genero' ? genre : null)}
      />
      <Button label="Volver a los juegos" variant="ghost" disabled={busy} onPress={onCancel} />
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      gap: spacing.sm + 4,
      padding: spacing.md + 4,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.border,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },
    flex: { flex: 1 },
    options: { gap: spacing.sm },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 4,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    genres: { gap: spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
  });
