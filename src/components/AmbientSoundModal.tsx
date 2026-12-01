import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';
import { SOUNDSCAPES } from '../services/ambientAudio';
import type { SoundscapeId } from '../types/selah';

interface AmbientSoundModalProps {
  visible: boolean;
  activeId: SoundscapeId;
  volume: number;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  onSelect: (id: SoundscapeId) => void;
  onChangeVolume: (vol: number) => void;
  onClose: () => void;
}

const VOLUME_PRESETS = [
  { label: 'Whisper', value: 0.35 },
  { label: 'Gentle', value: 0.72 },
  { label: 'Warm', value: 1.0 },
];

export const AmbientSoundModal: React.FC<AmbientSoundModalProps> = ({
  visible,
  activeId,
  volume,
  isPlaying,
  isLoading,
  error,
  onSelect,
  onChangeVolume,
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
              <Text style={styles.kicker}>AMBIENT SOUNDSCAPE</Text>
              <Text style={styles.title}>Quiet accompaniment</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close soundscape modal"
            >
              <Ionicons name="close" size={19} color={COLORS.ink} />
            </Pressable>
          </View>

          <View style={styles.list}>
            {SOUNDSCAPES.map((track) => {
              const selected = track.id === activeId;
              return (
                <Pressable
                  key={track.id}
                  onPress={() => onSelect(track.id)}
                  style={[styles.trackRow, selected && styles.trackRowActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <View
                    style={[
                      styles.iconWrap,
                      selected && styles.iconWrapActive,
                    ]}
                  >
                    <Ionicons
                      name={track.icon}
                      size={18}
                      color={selected ? COLORS.bg : COLORS.gold}
                    />
                  </View>
                  <View style={styles.trackText}>
                    <Text style={styles.trackTitle}>{track.title}</Text>
                    <Text style={styles.trackSub}>{track.subtitle}</Text>
                  </View>
                  {selected ? (
                    <View style={styles.statusGroup}>
                      {track.id !== 'off' ? (
                        <Text style={styles.statusTag}>
                          {isLoading ? 'Loading…' : isPlaying ? 'Playing' : 'Ready'}
                        </Text>
                      ) : null}
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={COLORS.goldBright}
                      />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {activeId !== 'off' ? (
            <View style={styles.volRow}>
              <Text style={styles.volLabel}>LEVEL</Text>
              <View style={styles.volPills}>
                {VOLUME_PRESETS.map((p) => {
                  const active = Math.abs(volume - p.value) < 0.1;
                  return (
                    <Pressable
                      key={p.label}
                      onPress={() => onChangeVolume(p.value)}
                      style={[styles.volPill, active && styles.volPillActive]}
                    >
                      <Text
                        style={[
                          styles.volPillText,
                          active && styles.volPillTextActive,
                        ]}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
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
    backgroundColor: COLORS.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.5,
    color: COLORS.gold,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 28,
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
  list: {
    gap: 9,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  trackRowActive: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldTint,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(214, 174, 94, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: COLORS.gold,
  },
  trackText: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontFamily: FONTS.display,
    fontSize: 20,
    color: COLORS.ink,
  },
  trackSub: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  statusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusTag: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    color: COLORS.goldBright,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: '#E07A68',
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  volLabel: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    letterSpacing: 1.3,
    color: COLORS.inkMuted,
  },
  volPills: {
    flexDirection: 'row',
    gap: 8,
  },
  volPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  volPillActive: {
    backgroundColor: COLORS.goldTint,
    borderColor: COLORS.goldBright,
  },
  volPillText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  volPillTextActive: {
    color: COLORS.goldBright,
  },
});
