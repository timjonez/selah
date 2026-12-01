import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { SelahPauseCardData } from '../../types/selah';

interface SelahPauseCardProps {
  card: SelahPauseCardData;
  height: number;
  topInset: number;
  bottomInset: number;
  hasMoreCards: boolean;
  onContinue: () => void;
  onRestNow: () => void;
}

type BreathPhase = 'Inhale slowly' | 'Hold gently' | 'Exhale & release';

export const SelahPauseCard: React.FC<SelahPauseCardProps> = ({
  card,
  height,
  topInset,
  bottomInset,
  hasMoreCards,
  onContinue,
  onRestNow,
}) => {
  const [breathingActive, setBreathingActive] = useState(true);
  const [phase, setPhase] = useState<BreathPhase>('Inhale slowly');
  const scaleAnim = useRef(new Animated.Value(0.76)).current;
  const opacityAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (!breathingActive) {
      scaleAnim.stopAnimation();
      opacityAnim.stopAnimation();
      return;
    }

    let cancelled = false;
    let timer1: ReturnType<typeof setTimeout> | null = null;
    let timer2: ReturnType<typeof setTimeout> | null = null;

    const useNative = Platform.OS !== 'web';
    const runCycle = () => {
      if (cancelled) return;
      setPhase('Inhale slowly');
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1.08,
          duration: 4000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.9,
          duration: 4000,
          useNativeDriver: useNative,
        }),
      ]).start(({ finished }) => {
        if (!finished || cancelled) return;
        setPhase('Hold gently');
        timer1 = setTimeout(() => {
          if (cancelled) return;
          setPhase('Exhale & release');
          Animated.parallel([
            Animated.timing(scaleAnim, {
              toValue: 0.74,
              duration: 5500,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: useNative,
            }),
            Animated.timing(opacityAnim, {
              toValue: 0.42,
              duration: 5500,
              useNativeDriver: useNative,
            }),
          ]).start(({ finished: exFinished }) => {
            if (!exFinished || cancelled) return;
            timer2 = setTimeout(runCycle, 400);
          });
        }, 1800);
      });
    };

    runCycle();

    return () => {
      cancelled = true;
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      scaleAnim.stopAnimation();
      opacityAnim.stopAnimation();
    };
  }, [breathingActive, opacityAnim, scaleAnim]);

  return (
    <View style={[styles.container, { height }]}>
      <LinearGradient
        colors={['#16120D', '#0F0D0B', '#1C1610']}
        locations={[0, 0.52, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={[
          styles.inner,
          {
            paddingTop: topInset + 72,
            paddingBottom: Math.max(bottomInset, 20) + 22,
          },
        ]}
      >
        {/* Top Pause Kicker */}
        <View style={styles.kickerWrap}>
          <Text style={styles.hebrewMark}>סֶלָה</Text>
          <Text style={styles.kickerTitle}>SELAH · GENTLE PAUSE</Text>
          <Text style={styles.arcStats}>
            Arc {card.arcIndex} complete · {card.cardsInArc} passages in {card.moodLabel}
          </Text>
        </View>

        {/* Contemplative Breathing Ring */}
        <Pressable
          onPress={() => {
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            }
            setBreathingActive((v) => !v);
          }}
          style={styles.breathStage}
          accessibilityRole="button"
          accessibilityLabel="Toggle breathing guide animation"
        >
          <Animated.View
            style={[
              styles.outerRing,
              {
                transform: [{ scale: scaleAnim }],
                opacity: opacityAnim,
              },
            ]}
          />
          <View style={styles.innerCircle}>
            <Text style={styles.breathPhase}>
              {breathingActive ? phase : 'Paused'}
            </Text>
            <Text style={styles.breathHint}>
              {breathingActive ? 'tap to pause ring' : 'tap to breathe'}
            </Text>
          </View>
        </Pressable>

        {/* Reflection Prompt + Blessing */}
        <View style={styles.reflectionBlock}>
          <Text style={styles.prompt}>{card.prompt}</Text>
          <View style={styles.blessingBox}>
            <Text style={styles.blessingText}>“{card.blessing}”</Text>
            <Text style={styles.blessingRef}>— {card.blessingRef} (KJV)</Text>
          </View>
        </View>

        {/* Honest Anti-Doomscroll Exit or Continue */}
        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              }
              onRestNow();
            }}
            style={styles.restBtn}
            accessibilityRole="button"
            accessibilityLabel="Rest for now and close the scroll"
          >
            <Ionicons name="moon-outline" size={17} color={COLORS.bg} />
            <Text style={styles.restBtnText}>Rest for now</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              }
              onContinue();
            }}
            style={styles.continueBtn}
            accessibilityRole="button"
            accessibilityLabel={
              hasMoreCards ? 'Continue to the next arc' : 'Return to the start of the feed'
            }
          >
            <Text style={styles.continueBtnText}>
              {hasMoreCards ? 'Continue to next arc' : 'Begin again from top'}
            </Text>
            <Ionicons
              name={hasMoreCards ? 'arrow-down' : 'refresh-outline'}
              size={16}
              color={COLORS.goldBright}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  inner: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kickerWrap: {
    alignItems: 'center',
    gap: 5,
  },
  hebrewMark: {
    fontFamily: FONTS.displayBold,
    fontSize: 34,
    color: COLORS.goldBright,
  },
  kickerTitle: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    letterSpacing: 2.2,
    color: COLORS.gold,
  },
  arcStats: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  breathStage: {
    width: 184,
    height: 184,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: 'rgba(214, 174, 94, 0.14)',
    borderWidth: 1.5,
    borderColor: COLORS.gold,
  },
  innerCircle: {
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: '#191410',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  breathPhase: {
    fontFamily: FONTS.display,
    fontSize: 19,
    color: COLORS.ink,
    textAlign: 'center',
  },
  breathHint: {
    fontFamily: FONTS.sans,
    fontSize: 9.5,
    color: COLORS.inkMuted,
    marginTop: 4,
  },
  reflectionBlock: {
    width: '100%',
    gap: 14,
    alignItems: 'center',
  },
  prompt: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    lineHeight: 26,
    color: COLORS.inkSoft,
    textAlign: 'center',
  },
  blessingBox: {
    width: '100%',
    backgroundColor: 'rgba(26, 22, 18, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 6,
  },
  blessingText: {
    fontFamily: FONTS.serifItalic,
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.ink,
    textAlign: 'center',
  },
  blessingRef: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    color: COLORS.gold,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  restBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
  },
  restBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 14,
    color: COLORS.bg,
    letterSpacing: 0.3,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(26, 22, 18, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingVertical: 13,
  },
  continueBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13.5,
    color: COLORS.goldBright,
  },
});
