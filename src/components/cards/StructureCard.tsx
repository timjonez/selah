import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { StructureCardData, VerseRef } from '../../types/selah';
import { CardActionBar } from './CardActionBar';

interface StructureCardProps {
  card: StructureCardData;
  height: number;
  topInset: number;
  bottomInset: number;
  isSaved: boolean;
  onGoDeeper: (ref?: VerseRef) => void;
  onToggleSave: () => void;
  onExport: () => void;
}

export const StructureCard: React.FC<StructureCardProps> = ({
  card,
  height,
  topInset,
  bottomInset,
  isSaved,
  onGoDeeper,
  onToggleSave,
  onExport,
}) => {
  // Default focus on the pivot tier if present
  const pivotIdx = Math.max(
    0,
    card.tiers.findIndex((t) => t.pair === null),
  );
  const [selectedIdx, setSelectedIdx] = useState(pivotIdx);
  const activeTier = card.tiers[selectedIdx] ?? card.tiers[0];

  const handleSelect = (idx: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setSelectedIdx(idx);
  };

  // Compute tier indentation for chiasms & staircases
  const getIndent = (idx: number): number => {
    const n = card.tiers.length;
    if (card.pattern === 'chiasm') {
      const distFromEdge = Math.min(idx, n - 1 - idx);
      return distFromEdge * 14;
    }
    if (card.pattern === 'steps') {
      return idx * 8;
    }
    return 0;
  };

  // Left-margin SVG arcs pairing mirrored chiasm tiers
  const rowHeight = card.tiers.length >= 6 ? 42 : 48;
  const svgH = card.tiers.length * rowHeight;
  const svgW = 34;

  const pairArcs: Array<{ from: number; to: number }> = [];
  const used = new Set<number>();
  card.tiers.forEach((t, i) => {
    if (used.has(i) || !t.pair) return;
    const matchIdx = card.tiers.findIndex(
      (other, j) => j > i && other.label === t.pair,
    );
    if (matchIdx !== -1) {
      used.add(i);
      used.add(matchIdx);
      pairArcs.push({ from: i, to: matchIdx });
    }
  });

  return (
    <View style={[styles.container, { height }]}>
      <LinearGradient
        colors={['#171310', '#0F0D0B', '#181410']}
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
          <View style={styles.typeBadge}>
            <Ionicons name="git-compare-outline" size={12} color={COLORS.goldBright} />
            <Text style={styles.typeBadgeText}>
              {card.pattern === 'chiasm'
                ? 'CHIASTIC ARCHITECTURE'
                : card.pattern === 'steps'
                ? 'STEPWISE PARALLELISM'
                : 'POETIC SYMMETRY'}
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {card.title}
          </Text>
          <Text style={styles.subtitle}>{card.subtitle}</Text>
        </View>

        {/* Interactive Architectural Diagram */}
        <View style={styles.diagramRow}>
          {/* Left SVG Mirror Arcs */}
          <View style={styles.arcGutter}>
            <Svg width={svgW} height={svgH}>
              {pairArcs.map(({ from, to }, idx) => {
                const y1 = from * rowHeight + rowHeight / 2;
                const y2 = to * rowHeight + rowHeight / 2;
                const midY = (y1 + y2) / 2;
                const depth = Math.max(4, svgW - 10 - idx * 7);
                const isLit = selectedIdx === from || selectedIdx === to;
                return (
                  <Path
                    key={`${from}-${to}`}
                    d={`M ${svgW - 2} ${y1} Q ${depth} ${midY} ${svgW - 2} ${y2}`}
                    fill="none"
                    stroke={isLit ? COLORS.goldBright : COLORS.gold}
                    strokeWidth={isLit ? 2 : 1.1}
                    strokeOpacity={isLit ? 0.95 : 0.3}
                  />
                );
              })}
              {card.tiers.map((t, i) => {
                const y = i * rowHeight + rowHeight / 2;
                const isPivot = t.pair === null;
                const isLit =
                  i === selectedIdx ||
                  (activeTier?.pair != null && t.label === activeTier.pair);
                return (
                  <Circle
                    key={`dot-${i}`}
                    cx={svgW - 4}
                    cy={y}
                    r={isPivot ? 4.5 : isLit ? 3.8 : 2.5}
                    fill={
                      isPivot || isLit ? COLORS.goldBright : 'rgba(214, 174, 94, 0.35)'
                    }
                  />
                );
              })}
            </Svg>
          </View>

          {/* Interactive Tiers */}
          <View style={styles.tiersCol}>
            {card.tiers.map((tier, idx) => {
              const isSelected = idx === selectedIdx;
              const isMirror =
                !isSelected &&
                activeTier?.pair != null &&
                tier.label === activeTier.pair;
              const isPivot = tier.pair === null;

              return (
                <Pressable
                  key={`${tier.label}-${idx}`}
                  onPress={() => handleSelect(idx)}
                  style={[
                    styles.tierRow,
                    {
                      height: rowHeight - 5,
                      marginLeft: getIndent(idx),
                    },
                    isPivot && styles.tierPivot,
                    isMirror && styles.tierMirror,
                    isSelected && styles.tierSelected,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Inspect ${tier.label}: ${tier.heading}`}
                >
                  <View
                    style={[
                      styles.labelPill,
                      (isSelected || isPivot) && styles.labelPillGold,
                    ]}
                  >
                    <Text
                      style={[
                        styles.labelText,
                        (isSelected || isPivot) && styles.labelTextGold,
                      ]}
                    >
                      {tier.label}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.tierHeading,
                      (isSelected || isPivot) && styles.tierHeadingActive,
                    ]}
                    numberOfLines={1}
                  >
                    {tier.heading}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Selected Tier Scripture & Structural Commentary */}
        {activeTier ? (
          <View style={styles.detailCard}>
            <View style={styles.detailTop}>
              <Text style={styles.detailRef}>
                {activeTier.label} · {activeTier.ref}
                {activeTier.pair ? `  (mirrors ${activeTier.pair})` : '  (CENTER PIVOT)'}
              </Text>
              <Pressable
                onPress={() =>
                  onGoDeeper({
                    book: activeTier.book,
                    chapter: activeTier.chapter,
                    verse: activeTier.verse,
                  })
                }
                style={styles.readLink}
              >
                <Text style={styles.readLinkText}>Chapter →</Text>
              </Pressable>
            </View>
            <Text style={styles.detailVerse} numberOfLines={3}>
              “{activeTier.text}”
            </Text>
            <Text style={styles.detailNote} numberOfLines={2}>
              {activeTier.note}
            </Text>
          </View>
        ) : null}

        <CardActionBar
          refLabel={card.ref}
          isSaved={isSaved}
          onGoDeeper={() =>
            activeTier
              ? onGoDeeper({
                  book: activeTier.book,
                  chapter: activeTier.chapter,
                  verse: activeTier.verse,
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
    gap: 4,
  },
  typeBadge: {
    alignSelf: 'flex-start',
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
  title: {
    fontFamily: FONTS.display,
    fontSize: 28,
    lineHeight: 31,
    color: COLORS.ink,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  diagramRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arcGutter: {
    width: 36,
    alignItems: 'flex-end',
  },
  tiersCol: {
    flex: 1,
    gap: 5,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(26, 22, 18, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  tierPivot: {
    backgroundColor: 'rgba(214, 174, 94, 0.14)',
    borderColor: COLORS.borderStrong,
  },
  tierMirror: {
    borderColor: 'rgba(214, 174, 94, 0.55)',
    backgroundColor: 'rgba(214, 174, 94, 0.08)',
  },
  tierSelected: {
    borderColor: COLORS.goldBright,
    backgroundColor: 'rgba(214, 174, 94, 0.22)',
  },
  labelPill: {
    minWidth: 28,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(244, 237, 225, 0.08)',
    alignItems: 'center',
  },
  labelPillGold: {
    backgroundColor: COLORS.gold,
  },
  labelText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    color: COLORS.inkSoft,
  },
  labelTextGold: {
    color: COLORS.bg,
  },
  tierHeading: {
    flex: 1,
    fontFamily: FONTS.serifMedium,
    fontSize: 15,
    color: COLORS.inkSoft,
  },
  tierHeadingActive: {
    color: COLORS.ink,
  },
  detailCard: {
    backgroundColor: 'rgba(26, 22, 18, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 13,
    gap: 6,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailRef: {
    flex: 1,
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    letterSpacing: 0.4,
    color: COLORS.goldBright,
  },
  readLink: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  readLinkText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    color: COLORS.goldBright,
  },
  detailVerse: {
    fontFamily: FONTS.serif,
    fontSize: 16.5,
    lineHeight: 22.5,
    color: COLORS.ink,
  },
  detailNote: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.inkMuted,
  },
});
