import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, MOODS, RADIUS, SPACING } from '../theme/tokens';
import type { MoodFilter } from '../types/selah';

interface MoodTunerModalProps {
  visible: boolean;
  activeMood: MoodFilter;
  totalFeedCount: number;
  discoveredCount: number;
  discoverLoading: boolean;
  discoverError: string | null;
  discoverStatus: string | null;
  onSelectMood: (mood: MoodFilter) => void;
  onShuffleFeed: () => void;
  onDiscoverMetArt: () => void;
  onClose: () => void;
}

export const MoodTunerModal: React.FC<MoodTunerModalProps> = ({
  visible,
  activeMood,
  totalFeedCount,
  discoveredCount,
  discoverLoading,
  discoverError,
  discoverStatus,
  onSelectMood,
  onShuffleFeed,
  onDiscoverMetArt,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>MOOD & THEME TUNER</Text>
              <Text style={styles.title}>Steer the stillness</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close mood tuner"
            >
              <Ionicons name="close" size={19} color={COLORS.ink} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <View style={styles.moodGrid}>
              {MOODS.map((m) => {
                const selected = m.id === activeMood;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => {
                      onSelectMood(m.id);
                      onClose();
                    }}
                    style={[
                      styles.moodCard,
                      selected && {
                        borderColor: m.accent,
                        backgroundColor: 'rgba(214, 174, 94, 0.14)',
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <View style={styles.moodCardTop}>
                      <View style={[styles.dot, { backgroundColor: m.accent }]} />
                      <Text style={styles.moodLabel}>{m.label}</Text>
                      {selected ? (
                        <Ionicons name="checkmark-circle" size={16} color={m.accent} />
                      ) : null}
                    </View>
                    <Text style={styles.moodTagline}>{m.tagline}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Shuffle + Online Fine Art Expansion */}
            <Pressable
              onPress={() => {
                onShuffleFeed();
                onClose();
              }}
              style={styles.shuffleBtn}
              accessibilityRole="button"
              accessibilityLabel="Shuffle feed order for a fresh session"
            >
              <Ionicons name="shuffle-outline" size={16} color={COLORS.goldBright} />
              <Text style={styles.shuffleBtnText}>
                Shuffle {totalFeedCount} Cards for a Fresh Session
              </Text>
            </Pressable>

            <View style={styles.metBox}>
              <View style={styles.metHeader}>
                <Ionicons name="color-palette-outline" size={18} color={COLORS.goldBright} />
                <View style={styles.metHeaderText}>
                  <Text style={styles.metTitle}>Expand Sacred Art Gallery</Text>
                  <Text style={styles.metSub}>
                    40 bundled masterpieces offline · {discoveredCount} discovered live from The Met · endless stream enabled
                  </Text>
                </View>
              </View>

              {discoverError ? (
                <Text style={styles.errorText}>{discoverError}</Text>
              ) : discoverStatus ? (
                <Text style={styles.statusText}>{discoverStatus}</Text>
              ) : null}

              <Pressable
                onPress={onDiscoverMetArt}
                disabled={discoverLoading}
                style={[styles.metBtn, discoverLoading && styles.metBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Discover more public domain paintings from The Metropolitan Museum of Art"
              >
                {discoverLoading ? (
                  <ActivityIndicator size="small" color={COLORS.bg} />
                ) : (
                  <Ionicons name="sparkles-outline" size={15} color={COLORS.bg} />
                )}
                <Text style={styles.metBtnText}>
                  {discoverLoading
                    ? 'Curating from The Met Museum…'
                    : 'Discover 3 New Met Museum Works'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 5, 4, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '84%',
    backgroundColor: COLORS.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  kicker: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.5,
    color: COLORS.gold,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 29,
    color: COLORS.ink,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 14,
  },
  moodGrid: {
    gap: 9,
  },
  moodCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  moodCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  moodLabel: {
    flex: 1,
    fontFamily: FONTS.display,
    fontSize: 21,
    color: COLORS.ink,
  },
  moodTagline: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: COLORS.inkMuted,
    paddingLeft: 16,
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  shuffleBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12.5,
    color: COLORS.goldBright,
  },
  metBox: {
    backgroundColor: 'rgba(15, 13, 11, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 15,
    gap: 11,
    marginTop: 4,
  },
  metHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  metHeaderText: {
    flex: 1,
    gap: 2,
  },
  metTitle: {
    fontFamily: FONTS.display,
    fontSize: 20,
    color: COLORS.ink,
  },
  metSub: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: '#E07A68',
  },
  statusText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.sage,
  },
  metBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    borderRadius: RADIUS.pill,
    paddingVertical: 12,
  },
  metBtnDisabled: {
    opacity: 0.7,
  },
  metBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 13,
    color: COLORS.bg,
  },
});
