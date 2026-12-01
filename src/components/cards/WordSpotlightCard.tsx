import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { VerseRef, WordSpotlightCardData } from '../../types/selah';
import { BOOKS } from '../../data/bibleStore';
import { KjvText } from '../KjvText';
import { CardActionBar } from './CardActionBar';

interface WordSpotlightCardProps {
  card: WordSpotlightCardData;
  height: number;
  width: number;
  topInset: number;
  bottomInset: number;
  isSaved: boolean;
  onGoDeeper: (ref?: VerseRef) => void;
  onToggleSave: () => void;
  onExport: () => void;
}

export const WordSpotlightCard: React.FC<WordSpotlightCardProps> = ({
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
  const [anchorIdx, setAnchorIdx] = useState(0);
  const [showLexicon, setShowLexicon] = useState(false);

  const activeAnchor = card.anchors[anchorIdx] ?? card.anchors[0];
  const chartW = Math.min(width - SPACING.lg * 2 - 24, 390);
  const chartH = 54;

  const { maxCount, peakBook } = useMemo(() => {
    let max = 1;
    let peakId = 1;
    card.bookCounts.forEach((cnt, idx) => {
      if (cnt > max) {
        max = cnt;
        peakId = idx + 1;
      }
    });
    return { maxCount: max, peakBook: BOOKS[peakId - 1] };
  }, [card.bookCounts]);

  const handleSelectAnchor = (idx: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setAnchorIdx(idx);
  };

  return (
    <View style={[styles.container, { height }]}>
      <LinearGradient
        colors={
          card.language === 'Hebrew'
            ? ['#1B140E', '#110E0B', '#18130E']
            : ['#10151C', '#0F0D0B', '#161310']
        }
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
        {/* Top Kicker */}
        <View style={styles.topRow}>
          <View style={styles.typeBadge}>
            <Ionicons name="language-outline" size={12} color={COLORS.goldBright} />
            <Text style={styles.typeBadgeText}>
              {card.language.toUpperCase()} WORD · {card.strongs}
            </Text>
          </View>
          <Text style={styles.occText}>{card.totalOccurrences}× in Scripture</Text>
        </View>

        {/* Monumental Hebrew / Greek Word Medallion */}
        <View style={styles.heroWrap}>
          <View style={styles.haloSvg} pointerEvents="none">
            <Svg width={210} height={124}>
              <Circle
                cx={105}
                cy={62}
                r={56}
                stroke={COLORS.gold}
                strokeOpacity={0.2}
                strokeWidth={1}
                fill="rgba(214, 174, 94, 0.04)"
              />
              <Circle
                cx={105}
                cy={62}
                r={44}
                stroke={COLORS.gold}
                strokeOpacity={0.14}
                strokeWidth={1}
                strokeDasharray="2 4"
                fill="none"
              />
            </Svg>
          </View>
          <Text style={styles.scriptWord} adjustsFontSizeToFit numberOfLines={1}>
            {card.script}
          </Text>
          <Text style={styles.translit}>
            {card.transliteration}{' '}
            <Text style={styles.pron}>({card.pronunciation})</Text>
          </Text>
          <Text style={styles.gloss}>{card.gloss}</Text>
        </View>

        {/* 66-Book Real Frequency Sparkline */}
        <View style={styles.sparkCard}>
          <View style={styles.sparkHeader}>
            <Text style={styles.sparkTitle}>WHERE IT APPEARS ACROSS 66 BOOKS</Text>
            <Text style={styles.sparkPeak}>
              Peak: {peakBook?.name} ({maxCount}×)
            </Text>
          </View>
          <View style={styles.sparkSvgWrap}>
            <Svg width={chartW} height={chartH}>
              {/* OT / NT divider line at book 39 */}
              <Line
                x1={(39 / 66) * chartW}
                y1={2}
                x2={(39 / 66) * chartW}
                y2={chartH - 4}
                stroke={COLORS.inkMuted}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
              {card.bookCounts.map((cnt, idx) => {
                const x = (idx / 66) * chartW;
                const barW = Math.max(2, chartW / 66 - 1.1);
                const barH = cnt > 0 ? Math.max(4, (cnt / maxCount) * (chartH - 12)) : 2;
                const book = BOOKS[idx];
                const isAnchorBook = activeAnchor?.book === idx + 1;
                return (
                  <Rect
                    key={idx}
                    x={x}
                    y={chartH - 4 - barH}
                    width={barW}
                    height={barH}
                    rx={1}
                    fill={
                      isAnchorBook
                        ? COLORS.goldBright
                        : cnt > 0
                        ? book?.divisionColor ?? COLORS.gold
                        : 'rgba(244,237,225,0.1)'
                    }
                    opacity={cnt > 0 ? (isAnchorBook ? 1 : 0.78) : 0.4}
                  />
                );
              })}
            </Svg>
          </View>
          <View style={styles.sparkFooter}>
            <Text style={styles.sparkAxis}>GEN</Text>
            <Text style={styles.sparkAxis}>PSALMS</Text>
            <Text style={styles.sparkAxis}>OLD | NEW</Text>
            <Text style={styles.sparkAxis}>REV</Text>
          </View>
        </View>

        {/* Interactive Anchor Verses + Reflection / Lexicon Toggle */}
        <View style={styles.verseSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.anchorChips}
          >
            {card.anchors.map((a, idx) => {
              const active = idx === anchorIdx;
              return (
                <Pressable
                  key={a.ref}
                  onPress={() => handleSelectAnchor(idx)}
                  style={[styles.anchorChip, active && styles.anchorChipActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`Read ${card.transliteration} in ${a.ref}`}
                >
                  <Text style={[styles.anchorChipText, active && styles.anchorChipTextActive]}>
                    {a.ref}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {activeAnchor ? (
            <Pressable
              onPress={() =>
                onGoDeeper({
                  book: activeAnchor.book,
                  chapter: activeAnchor.chapter,
                  verse: activeAnchor.verse,
                })
              }
              style={styles.verseBox}
            >
              <KjvText
                rawText={activeAnchor.rawText}
                highlightRanges={activeAnchor.highlights}
                style={styles.anchorVerseText}
                numberOfLines={4}
              />
            </Pressable>
          ) : null}

          {/* Toggle Reflection vs BDB / Thayer Lexicon */}
          <Pressable
            onPress={() => setShowLexicon((v) => !v)}
            style={styles.noteBox}
            accessibilityRole="button"
            accessibilityLabel="Switch between reflection and Hebrew or Greek lexicon"
          >
            <View style={styles.noteHeader}>
              <Text style={styles.noteTabLabel}>
                {showLexicon ? card.lexiconSource.toUpperCase() : 'WORD INSIGHT'}
              </Text>
              <Text style={styles.noteSwitch}>
                {showLexicon ? 'Show reflection' : 'View lexicon →'}
              </Text>
            </View>
            <Text style={styles.noteBody} numberOfLines={3}>
              {showLexicon ? `\u200E${card.lexiconNote}` : card.reflection}
            </Text>
          </Pressable>
        </View>

        <CardActionBar
          refLabel={activeAnchor?.ref ?? card.transliteration}
          isSaved={isSaved}
          onGoDeeper={() =>
            activeAnchor
              ? onGoDeeper({
                  book: activeAnchor.book,
                  chapter: activeAnchor.chapter,
                  verse: activeAnchor.verse,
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
  occText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  heroWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    position: 'relative',
  },
  haloSvg: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scriptWord: {
    fontSize: 54,
    lineHeight: 68,
    color: COLORS.goldBright,
    fontFamily: FONTS.displayBold,
    textAlign: 'center',
  },
  translit: {
    fontFamily: FONTS.display,
    fontSize: 26,
    lineHeight: 30,
    color: COLORS.ink,
    marginTop: 2,
  },
  pron: {
    fontFamily: FONTS.serifItalic,
    fontSize: 18,
    color: COLORS.inkMuted,
  },
  gloss: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    letterSpacing: 0.6,
    color: COLORS.gold,
    textAlign: 'center',
    marginTop: 4,
  },
  sparkCard: {
    backgroundColor: 'rgba(24, 20, 17, 0.88)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sparkHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sparkTitle: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9,
    letterSpacing: 1.1,
    color: COLORS.inkMuted,
  },
  sparkPeak: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10.5,
    color: COLORS.gold,
  },
  sparkSvgWrap: {
    alignItems: 'center',
  },
  sparkFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sparkAxis: {
    fontFamily: FONTS.sans,
    fontSize: 8.5,
    letterSpacing: 0.8,
    color: COLORS.inkMuted,
  },
  verseSection: {
    gap: 8,
  },
  anchorChips: {
    gap: 7,
    paddingVertical: 2,
  },
  anchorChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: 'rgba(26, 22, 18, 0.72)',
  },
  anchorChipActive: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.goldTint,
  },
  anchorChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  anchorChipTextActive: {
    color: COLORS.goldBright,
  },
  verseBox: {
    backgroundColor: 'rgba(26, 22, 18, 0.86)',
    borderLeftWidth: 2,
    borderLeftColor: COLORS.gold,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  anchorVerseText: {
    fontFamily: FONTS.serif,
    fontSize: 17.5,
    lineHeight: 24,
    color: COLORS.ink,
  },
  noteBox: {
    backgroundColor: 'rgba(18, 15, 12, 0.76)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteTabLabel: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: COLORS.gold,
  },
  noteSwitch: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10.5,
    color: COLORS.inkMuted,
  },
  noteBody: {
    fontFamily: FONTS.serif,
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.inkSoft,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
