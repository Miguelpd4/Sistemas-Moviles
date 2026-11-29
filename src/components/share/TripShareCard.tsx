import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { Ref } from "react";
import { Image, StyleSheet, View, type HostInstance } from "react-native";

import { AppText, Glow } from "@/components/ui";
import type { ShareCard } from "@/lib/shareCard";
import { darkColors, fonts, radius, spacing } from "@/theme";

/** Tamaño de la tarjeta en pantalla (9:16). Se exporta a 1080 × 1920. */
export const SHARE_CARD_WIDTH = 324;
export const SHARE_CARD_HEIGHT = 576;

type Props = { card: ShareCard; domain: string; ref?: Ref<HostInstance> };

const c = darkColors;

/**
 * La imagen del viaje para compartir (#78). Siempre en el estilo «Noche» de la marca, sea cual sea
 * el tema de la app, y con el texto a tamaño fijo para que la imagen salga igual en todos los móviles.
 */
export function TripShareCard({ card, domain, ref }: Props) {
  return (
    // El marco redondea la vista previa; la imagen que se exporta (la vista de dentro) sale con esquinas rectas.
    <View style={styles.frame}>
      <View
        ref={ref}
        collapsable={false}
        style={styles.card}
        accessible
        accessibilityLabel={card.message}
      >
        <Glow color={c.glow} cx={0.95} cy={0.02} />
        <Glow color={c.primarySoft} cx={0.05} cy={1} />

        <View style={styles.head}>
          <View style={styles.mark}>
            <AppText
              style={styles.markText}
              color={c.textOnPrimary}
              maxFontSizeMultiplier={1}
            >
              C
            </AppText>
          </View>
          <AppText
            style={styles.brand}
            color={c.text}
            maxFontSizeMultiplier={1}
          >
            COPI
          </AppText>
          <AppText
            style={styles.date}
            color={c.textSecondary}
            numberOfLines={1}
            maxFontSizeMultiplier={1}
          >
            {card.overline}
          </AppText>
        </View>

        <AppText
          style={styles.title}
          color={c.text}
          numberOfLines={2}
          maxFontSizeMultiplier={1}
        >
          {card.title}
        </AppText>

        <View>
          <AppText
            style={styles.hero}
            color={c.primary}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1}
          >
            {card.heroValue}
          </AppText>
          <AppText
            style={styles.heroLabel}
            color={c.textSecondary}
            maxFontSizeMultiplier={1}
          >
            {card.heroLabel}
          </AppText>
        </View>

        <View style={styles.stats}>
          {card.stats.map((stat) => (
            <View key={stat.label} style={styles.stat}>
              <AppText
                style={styles.statValue}
                color={c.text}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1}
              >
                {stat.value}
              </AppText>
              <AppText
                style={styles.statLabel}
                color={c.textSecondary}
                numberOfLines={1}
                maxFontSizeMultiplier={1}
              >
                {stat.label}
              </AppText>
            </View>
          ))}
        </View>

        {card.song ? (
          <Row
            icon="music-note"
            tint={c.accents.pink}
            label="Canción del viaje"
          >
            {`${card.song.title} · ${card.song.artist}`}
          </Row>
        ) : null}
        {card.winner ? (
          <Row
            icon="trophy"
            tint={c.accents.amber}
            label="Ganador de los juegos"
          >
            {card.winner}
          </Row>
        ) : null}

        <View style={styles.flex} />
        {card.photos.length > 0 ? (
          <View style={styles.photos}>
            {card.photos.map((url) => (
              <Image
                key={url}
                source={{ uri: url }}
                style={styles.photo}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <AppText
            style={styles.slogan}
            color={c.text}
            maxFontSizeMultiplier={1}
          >
            Toca. Sube. Viaja.
          </AppText>
          <AppText
            style={styles.domain}
            color={c.textTertiary}
            numberOfLines={1}
            maxFontSizeMultiplier={1}
          >
            {domain}
          </AppText>
        </View>
      </View>
    </View>
  );
}

function Row({
  icon,
  tint,
  label,
  children,
}: {
  icon: "music-note" | "trophy";
  tint: { solid: string; soft: string };
  label: string;
  children: string;
}) {
  return (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: tint.soft }]}>
        <MaterialCommunityIcons name={icon} size={18} color={tint.solid} />
      </View>
      <View style={styles.flex}>
        <AppText
          style={styles.rowLabel}
          color={c.textSecondary}
          maxFontSizeMultiplier={1}
        >
          {label}
        </AppText>
        <AppText
          style={styles.rowText}
          color={c.text}
          numberOfLines={1}
          maxFontSizeMultiplier={1}
        >
          {children}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: "center", borderRadius: radius.lg, overflow: "hidden" },
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    padding: spacing.lg - 2,
    gap: spacing.sm + 4,
    backgroundColor: c.background,
    overflow: "hidden",
  },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.primary,
  },
  markText: { fontFamily: fonts.black, fontSize: 18, lineHeight: 22 },
  brand: {
    fontFamily: fonts.black,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 1.5,
  },
  date: {
    flex: 1,
    textAlign: "right",
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.8,
    marginTop: spacing.xs,
  },
  hero: {
    fontFamily: fonts.black,
    fontSize: 60,
    lineHeight: 64,
    letterSpacing: -2.4,
  },
  heroLabel: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 16 },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: c.surface,
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.black,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    padding: spacing.sm + 2,
    borderRadius: radius.sm,
    backgroundColor: c.surfaceRaised,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 13 },
  rowText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18 },
  flex: { flex: 1 },
  photos: { flexDirection: "row", gap: spacing.sm },
  photo: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.sm,
    backgroundColor: c.surfaceStrong,
  },
  footer: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  slogan: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 18 },
  domain: {
    flex: 1,
    textAlign: "right",
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
  },
});
