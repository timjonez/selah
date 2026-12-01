import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, MOODS, RADIUS, SPACING } from '../theme/tokens';
import type { MoodFilter, SoundscapeId } from '../types/selah';

interface TopChromeProps {
  topInset: number;
  mood: MoodFilter;
  soundscape: SoundscapeId;
  savedCount: number;
  cardPositionLabel: string;
  onOpenMood: () => void;
  onOpenSound: () => void;
  onOpenSaved: () => void;
}

export const TopChrome: React.FC<TopChromeProps> = ({
  topInset,
  mood,
  soundscape,
  savedCount,
  cardPositionLabel,
  onOpenMood,
  onOpenSound,
  onOpenSaved,
}) => {
  const moodMeta = MOODS.find((m) => m.id === mood) ?? MOODS[0];
  const soundOn = soundscape !== 'off';

  return (
    <View
      style={[styles.wrap, { paddingTop: Math.max(topInset, 10) + 6 }]}
      pointerEvents="box-none"
    >
      <View style={styles.bar}>
        {/* Brand + Position */}
        <View style={styles.brandGroup}>
          <Text style={styles.wordmark}>Selah</Text>
          <Text style={styles.posText}>{cardPositionLabel}</Text>
        </View>

        {/* Mood Pill */}
        <Pressable
          onPress={onOpenMood}
          style={({ pressed }) => [styles.moodPill, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Change mood filter, currently ${moodMeta.label}`}
        >
          <View style={[styles.moodDot, { backgroundColor: moodMeta.accent }]} />
          <Text style={styles.moodText} numberOfLines={1}>
            {moodMeta.label}
          </Text>
          <Ionicons name="chevron-down" size={13} color={COLORS.inkSoft} />
        </Pressable>

        {/* Right Controls: Sound + Saved */}
        <View style={styles.rightControls}>
          <Pressable
            onPress={onOpenSound}
            style={({ pressed }) => [
              styles.circleBtn,
              soundOn && styles.circleBtnActive,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              soundOn ? 'Ambient soundscape active, tap to adjust' : 'Open ambient soundscape controls'
            }
          >
            <Ionicons
              name={soundOn ? 'volume-medium-outline' : 'volume-mute-outline'}
              size={17}
              color={soundOn ? COLORS.goldBright : COLORS.inkSoft}
            />
          </Pressable>

          <Pressable
            onPress={onOpenSaved}
            style={({ pressed }) => [
              styles.circleBtn,
              savedCount > 0 && styles.savedBtnHasItems,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Open saved gallery, ${savedCount} saved`}
          >
            <Ionicons
              name={savedCount > 0 ? 'bookmarks' : 'bookmarks-outline'}
              size={16}
              color={savedCount > 0 ? COLORS.goldBright : COLORS.inkSoft}
            />
            {savedCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {savedCount > 99 ? '99+' : savedCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: SPACING.md,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: 'rgba(15, 13, 11, 0.66)',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  wordmark: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    color: COLORS.goldBright,
    letterSpacing: 0.6,
  },
  posText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10,
    color: COLORS.inkMuted,
  },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 15, 12, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: 165,
  },
  moodDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  moodText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.ink,
    flexShrink: 1,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(18, 15, 12, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  circleBtnActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(214, 174, 94, 0.18)',
  },
  savedBtnHasItems: {
    borderColor: COLORS.borderStrong,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9,
    color: COLORS.bg,
  },
  pressed: {
    opacity: 0.76,
    transform: [{ scale: 0.96 }],
  },
});
