import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { TimelineCardData, VerseRef } from '../../types/selah';
import { CardActionBar } from './CardActionBar';

interface TimelineCardProps {
  card: TimelineCardData;
  height: number;
  width: number;
  topInset: number;
  bottomInset: number;
  isSaved: boolean;
  onGoDeeper: (ref?: VerseRef) => void;
  onToggleSave: () => void;
  onExport: () => void;
}

export const TimelineCard: React.FC<TimelineCardProps> = ({
  card,
  height,
  width,
  topInset,
  bottomInset,
  isSaved,
  onGoDeeper,
  onToggleSave,
  onExport,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const activeWp = card.waypoints[stepIdx] ?? card.waypoints[0];

  const svgW = Math.min(width - SPACING.lg * 2, 420);
  const svgH = 148;
  const count = card.waypoints.length;
  const padX = 28;
  const stepX = count > 1 ? (svgW - padX * 2) / (count - 1) : 0;

  // Gentle sine wave path for the golden canonical thread
  const points = card.waypoints.map((wp, i) => {
    const x = padX + i * stepX;
    const y = svgH / 2 + Math.sin((i / Math.max(1, count - 1)) * Math.PI * 1.45) * 24;
    return { wp, x, y };
  });

  const pathD = points
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cpx = (prev.x + pt.x) / 2;
      return `C ${cpx} ${prev.y} ${cpx} ${pt.y} ${pt.x} ${pt.y}`;
    })
    .join(' ');

  const selectStep = (next: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setStepIdx(Math.max(0, Math.min(count - 1, next)));
  };

  return (
    <View style={[styles.container, { height }]}>
      <LinearGradient
        colors={['#121614', '#0F0D0B', '#19140E']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={[
          styles.inner,
          {
            paddingTop: topInset + 60,
            paddingBottom: Math.max(bottomInset, 14) + 14,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.topRow}>
            <View style={styles.typeBadge}>
              <Ionicons name="compass-outline" size={12} color={COLORS.goldBright} />
              <Text style={styles.typeBadgeText}>CANONICAL THREAD & TIMELINE</Text>
            </View>
            <Text style={styles.stepCounter}>
              {stepIdx + 1} / {count}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {card.title}
          </Text>
          <Text style={styles.subtitle}>{card.subtitle}</Text>
        </View>

        {/* Interactive SVG Golden Thread Path */}
        <View style={styles.svgCard}>
          <Svg width={svgW} height={svgH}>
            {/* Horizon baseline */}
            <Line
              x1={padX}
              y1={svgH / 2}
              x2={svgW - padX}
              y2={svgH / 2}
              stroke={COLORS.inkMuted}
              strokeOpacity={0.16}
              strokeDasharray="3 4"
            />
            {/* Golden thread */}
            <Path
              d={pathD}
              fill="none"
              stroke={COLORS.gold}
              strokeWidth={2}
              strokeOpacity={0.55}
            />
            {/* Waypoint Medallions */}
            {points.map(({ wp, x, y }, idx) => {
              const active = idx === stepIdx;
              const visited = idx <= stepIdx;
              const labelAbove = idx % 2 === 0;
              return (
                <G key={wp.ref} onPress={() => selectStep(idx)}>
                  <Circle cx={x} cy={y} r={22} fill="transparent" />
                  {active ? (
                    <Circle
                      cx={x}
                      cy={y}
                      r={16}
                      fill={wp.divisionColor}
                      fillOpacity={0.22}
                      stroke={COLORS.goldBright}
                      strokeWidth={1.5}
                    />
                  ) : null}
                  <Circle
                    cx={x}
                    cy={y}
                    r={active ? 7 : 5}
                    fill={active ? COLORS.goldBright : visited ? wp.divisionColor : '#2B241E'}
                    stroke={visited ? COLORS.gold : COLORS.inkMuted}
                    strokeWidth={1.4}
                  />
                  <SvgText
                    x={x}
                    y={labelAbove ? y - 20 : y + 26}
                    fill={active ? COLORS.goldBright : COLORS.inkSoft}
                    fontSize={active ? 10 : 9}
                    fontWeight={active ? '700' : '500'}
                    textAnchor="middle"
                  >
                    {wp.era}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        </View>

        {/* Active Waypoint Showcase */}
        {activeWp ? (
          <View style={styles.waypointCard}>
            <View style={styles.wpHeader}>
              <View style={styles.wpMeta}>
                <View
                  style={[styles.eraDot, { backgroundColor: activeWp.divisionColor }]}
                />
                <Text style={styles.wpEra}>
                  {activeWp.era.toUpperCase()} · {activeWp.testament}
                </Text>
              </View>
              <Text style={styles.wpRef}>{activeWp.ref}</Text>
            </View>

            <Text style={styles.wpLabel}>{activeWp.label}</Text>
            <Text style={styles.wpVerse}>“{activeWp.text}”</Text>

            {/* Step controls */}
            <View style={styles.stepControls}>
              <Pressable
                onPress={() => selectStep(stepIdx - 1)}
                disabled={stepIdx === 0}
                style={[styles.stepBtn, stepIdx === 0 && styles.stepBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Previous milestone in timeline"
              >
                <Ionicons name="arrow-back" size={14} color={COLORS.inkSoft} />
                <Text style={styles.stepBtnText}>Earlier</Text>
              </Pressable>

              <Pressable
                onPress={() => selectStep(stepIdx + 1)}
                disabled={stepIdx === count - 1}
                style={[
                  styles.stepBtn,
                  styles.stepBtnPrimary,
                  stepIdx === count - 1 && styles.stepBtnDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Next milestone in timeline"
              >
                <Text style={styles.stepBtnPrimaryText}>
                  {stepIdx === count - 1 ? 'Fulfilled' : 'Next Era'}
                </Text>
                <Ionicons name="arrow-forward" size={14} color={COLORS.goldBright} />
              </Pressable>
            </View>
          </View>
        ) : null}

        <Text style={styles.insightLine} numberOfLines={2}>
          {card.insight}
        </Text>

        <CardActionBar
          refLabel={activeWp?.ref ?? card.ref}
          isSaved={isSaved}
          onGoDeeper={() =>
            activeWp
              ? onGoDeeper({
                  book: activeWp.book,
                  chapter: activeWp.chapter,
                  verse: activeWp.verse,
                })
              : onGoDeeper()
          }
          onToggleSave={onToggleSave}
          onExport={onExport}
        />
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
    paddingHorizontal: SPACING.lg,
    justifyContent: 'space-between',
  },
  header: {
    gap: 5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  typeBadgeText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.3,
    color: COLORS.goldBright,
  },
  stepCounter: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.gold,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 29,
    lineHeight: 33,
    color: COLORS.ink,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: FONTS.serif,
    fontSize: 15.5,
    lineHeight: 20,
    color: COLORS.inkSoft,
  },
  svgCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 17, 14, 0.7)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingVertical: 6,
  },
  waypointCard: {
    backgroundColor: 'rgba(26, 22, 18, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 16,
    gap: 8,
  },
  wpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wpMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eraDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  wpEra: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.2,
    color: COLORS.gold,
  },
  wpRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12,
    color: COLORS.goldBright,
  },
  wpLabel: {
    fontFamily: FONTS.display,
    fontSize: 23,
    lineHeight: 26,
    color: COLORS.ink,
  },
  wpVerse: {
    fontFamily: FONTS.serif,
    fontSize: 18,
    lineHeight: 26,
    color: COLORS.ink,
  },
  stepControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
  },
  stepBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(15, 13, 11, 0.65)',
  },
  stepBtnPrimary: {
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.goldTint,
  },
  stepBtnDisabled: {
    opacity: 0.36,
  },
  stepBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.inkSoft,
  },
  stepBtnPrimaryText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12,
    color: COLORS.goldBright,
  },
  insightLine: {
    fontFamily: FONTS.serifItalic,
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.inkMuted,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
