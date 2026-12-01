import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { ArtPlateCardData } from '../../types/selah';
import { KjvText } from '../KjvText';
import { CardActionBar } from './CardActionBar';

interface ArtPlateCardProps {
  card: ArtPlateCardData;
  height: number;
  topInset: number;
  bottomInset: number;
  isSaved: boolean;
  onGoDeeper: () => void;
  onToggleSave: () => void;
  onExport: () => void;
}

export const ArtPlateCard: React.FC<ArtPlateCardProps> = ({
  card,
  height,
  topInset,
  bottomInset,
  isSaved,
  onGoDeeper,
  onToggleSave,
  onExport,
}) => {
  const [pureArtMode, setPureArtMode] = useState(false);
  const [showPlacard, setShowPlacard] = useState(false);

  const imageSource = card.image ?? (card.remoteUri ? { uri: card.remoteUri } : undefined);

  return (
    <View style={[styles.container, { height }]}>
      {/* Full-bleed Classical Artwork */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setPureArtMode((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`${card.title} by ${card.artist}. Tap to toggle uncluttered artwork view`}
      >
        {imageSource ? (
          <Image
            source={imageSource}
            style={StyleSheet.absoluteFill}
            contentFit={pureArtMode ? 'contain' : 'cover'}
            cachePolicy="memory-disk"
            transition={450}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.bgElevated }]} />
        )}
      </Pressable>

      {/* Top readability vignette for floating header */}
      <LinearGradient
        colors={['rgba(12, 10, 8, 0.80)', 'rgba(12, 10, 8, 0.25)', 'transparent']}
        locations={[0, 0.5, 1]}
        pointerEvents="none"
        style={[styles.topGradient, { height: topInset + 110 }]}
      />

      {/* Bottom museum gallery vignette */}
      {!pureArtMode ? (
        <LinearGradient
          colors={[
            'transparent',
            'rgba(12, 10, 8, 0.58)',
            'rgba(12, 10, 8, 0.90)',
            'rgba(12, 10, 8, 0.97)',
          ]}
          locations={[0, 0.28, 0.68, 1]}
          pointerEvents="none"
          style={styles.bottomGradient}
        />
      ) : null}

      {/* Pure Art floating restore pill */}
      {pureArtMode ? (
        <View
          style={[
            styles.pureArtOverlay,
            { paddingBottom: Math.max(bottomInset, 16) + 12 },
          ]}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={() => setPureArtMode(false)}
            style={styles.pureArtPill}
            accessibilityRole="button"
            accessibilityLabel="Show Scripture overlay"
          >
            <Ionicons name="eye-outline" size={15} color={COLORS.goldBright} />
            <Text style={styles.pureArtText}>
              {card.title} · {card.artist} ({card.year}) — Tap to restore
            </Text>
          </Pressable>
        </View>
      ) : (
        <View
          style={[
            styles.contentWrap,
            {
              paddingTop: topInset + 64,
              paddingBottom: Math.max(bottomInset, 14) + 14,
            },
          ]}
          pointerEvents="box-none"
        >
          {/* Subtle top badge */}
          <View style={styles.badgeRow} pointerEvents="box-none">
            <View style={[styles.typeBadge, { borderColor: `${card.accent}66` }]}>
              <View style={[styles.dot, { backgroundColor: card.accent }]} />
              <Text style={styles.typeBadgeText}>SACRED ART PLATE</Text>
            </View>
            {card.remoteUri ? (
              <View style={styles.metBadge}>
                <Text style={styles.metBadgeText}>MET OPEN ACCESS</Text>
              </View>
            ) : null}
          </View>

          {/* Bottom Scripture & Museum Placard */}
          <View style={styles.lowerBlock}>
            <Pressable
              onPress={() => setShowPlacard((v) => !v)}
              style={styles.placardToggle}
              accessibilityRole="button"
              accessibilityLabel={`Toggle artwork details for ${card.title}`}
            >
              <View style={styles.placardHeader}>
                <Text style={styles.artistLine} numberOfLines={1}>
                  {card.artist} · {card.year}
                </Text>
                <Ionicons
                  name={showPlacard ? 'chevron-down' : 'information-circle-outline'}
                  size={16}
                  color={COLORS.gold}
                />
              </View>
              <Text style={styles.artworkTitle} numberOfLines={2}>
                {card.title}
              </Text>
              {showPlacard ? (
                <View style={styles.placardDetail}>
                  <Text style={styles.placardNote}>{card.note}</Text>
                  <Text style={styles.placardMeta}>
                    {card.medium} · {card.collection} · {card.license}
                  </Text>
                </View>
              ) : null}
            </Pressable>

            {/* Gilded rule */}
            <View style={styles.ruleRow}>
              <View style={[styles.ruleLine, { backgroundColor: card.accent }]} />
              <Text style={[styles.refKicker, { color: card.accent }]}>
                {card.ref.toUpperCase()} · KJV
              </Text>
            </View>

            <Pressable onPress={onGoDeeper} accessibilityRole="button">
              <KjvText
                rawText={card.rawText}
                hideSuperscription
                style={styles.verseText}
              />
            </Pressable>

            <CardActionBar
              refLabel={card.ref}
              isSaved={isSaved}
              onGoDeeper={onGoDeeper}
              onToggleSave={onToggleSave}
              onExport={onExport}
              extraAction={{
                icon: 'expand-outline',
                label: 'Admire artwork without overlay',
                onPress: () => setPureArtMode(true),
              }}
            />
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: COLORS.bg,
    position: 'relative',
    overflow: 'hidden',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  contentWrap: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 13, 11, 0.72)',
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  typeBadgeText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.4,
    color: COLORS.inkSoft,
  },
  metBadge: {
    backgroundColor: 'rgba(214, 174, 94, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  metBadgeText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: COLORS.goldBright,
  },
  lowerBlock: {
    gap: 10,
  },
  placardToggle: {
    backgroundColor: 'rgba(20, 17, 14, 0.68)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  placardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  artistLine: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    color: COLORS.gold,
    textTransform: 'uppercase',
  },
  artworkTitle: {
    fontFamily: FONTS.display,
    fontSize: 20,
    lineHeight: 23,
    color: COLORS.ink,
    marginTop: 2,
  },
  placardDetail: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    gap: 6,
  },
  placardNote: {
    fontFamily: FONTS.serif,
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.inkSoft,
  },
  placardMeta: {
    fontFamily: FONTS.sans,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.inkMuted,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  ruleLine: {
    width: 22,
    height: 1.5,
    borderRadius: 1,
  },
  refKicker: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  verseText: {
    fontFamily: FONTS.serif,
    fontSize: 23,
    lineHeight: 32,
    color: COLORS.ink,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  pureArtOverlay: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    bottom: 0,
    alignItems: 'center',
  },
  pureArtPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 13, 11, 0.84)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pureArtText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.inkSoft,
    flexShrink: 1,
  },
});
