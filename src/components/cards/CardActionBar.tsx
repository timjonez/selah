import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';

interface CardActionBarProps {
  refLabel: string;
  isSaved: boolean;
  onGoDeeper: () => void;
  onToggleSave: () => void;
  onExport: () => void;
  extraAction?: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    active?: boolean;
    onPress: () => void;
  };
}

function triggerLightHaptic() {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

export const CardActionBar: React.FC<CardActionBarProps> = ({
  refLabel,
  isSaved,
  onGoDeeper,
  onToggleSave,
  onExport,
  extraAction,
}) => {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => {
          triggerLightHaptic();
          onGoDeeper();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Go deeper into ${refLabel}`}
        style={({ pressed }) => [styles.deeperBtn, pressed && styles.pressed]}
      >
        <Ionicons name="book-outline" size={16} color={COLORS.goldBright} />
        <Text style={styles.deeperLabel} numberOfLines={1}>
          {extraAction ? refLabel : `Go Deeper · ${refLabel}`}
        </Text>
        <Ionicons name="chevron-forward" size={14} color={COLORS.gold} />
      </Pressable>

      <View style={styles.iconGroup}>
        {extraAction ? (
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              extraAction.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={extraAction.label}
            style={({ pressed }) => [
              styles.iconBtn,
              extraAction.active && styles.iconBtnActive,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={extraAction.icon}
              size={19}
              color={extraAction.active ? COLORS.goldBright : COLORS.inkSoft}
            />
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onToggleSave();
          }}
          accessibilityRole="button"
          accessibilityLabel={isSaved ? 'Remove from saved gallery' : 'Save card to gallery'}
          style={({ pressed }) => [
            styles.iconBtn,
            isSaved && styles.iconBtnActive,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={19}
            color={isSaved ? COLORS.goldBright : COLORS.inkSoft}
          />
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onExport();
          }}
          accessibilityRole="button"
          accessibilityLabel="Export clean poster artwork"
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <Ionicons name="share-outline" size={19} color={COLORS.inkSoft} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  deeperBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(20, 17, 14, 0.86)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  deeperLabel: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    letterSpacing: 0.2,
    color: COLORS.ink,
  },
  iconGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 17, 14, 0.84)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  iconBtnActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(214, 174, 94, 0.16)',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
});
