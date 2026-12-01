import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, PressableScale } from '@/components/ui';
import type { VoiceState } from '@/hooks/useVoiceCommands';
import { driverColors, fonts, radius, spacing, useTheme } from '@/theme';

/**
 * Botón «Hablar» del Modo conductor (#37): grande, de un toque. Enseña lo que ha oído y lo que
 * responde (que además se dice en voz alta).
 */
function TalkButtonBase({ voice }: { voice: VoiceState }) {
  const { colors } = useTheme();
  const { listening, heard, reply, error } = voice;
  return (
    <View style={styles.wrap}>
      <PressableScale
        onPress={voice.talk}
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Escuchando. Toca para parar' : 'Hablar: di una orden'}
        accessibilityHint="Por ejemplo: salta la canción, cuánto falta o qué tiempo hace"
        style={[styles.button, { backgroundColor: listening ? driverColors.accent : driverColors.surface, borderColor: driverColors.accent }]}
      >
        <Ionicons name={listening ? 'radio' : 'mic'} size={34} color={listening ? colors.textOnPrimary : driverColors.accent} />
        <AppText style={styles.label} color={listening ? colors.textOnPrimary : driverColors.text}>
          {listening ? 'Escuchando…' : 'Hablar'}
        </AppText>
      </PressableScale>
      {heard ? (
        <AppText variant="bodyStrong" color={driverColors.textSecondary} numberOfLines={2}>
          «{heard}»
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="bodyStrong" color={colors.warning}>
          {error}
        </AppText>
      ) : reply ? (
        <AppText variant="heading" color={driverColors.text}>
          {reply}
        </AppText>
      ) : null}
    </View>
  );
}

export const TalkButton = memo(TalkButtonBase);

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 72,
    borderRadius: radius.md,
    borderWidth: 2,
  },
  label: { fontFamily: fonts.black, fontSize: 28, lineHeight: 34 },
});
