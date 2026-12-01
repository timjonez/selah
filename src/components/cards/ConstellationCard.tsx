import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type { ConstellationCardData, ConstellationNode, VerseRef } from '../../types/selah';
import { BOOKS } from '../../data/bibleStore';
import { CardActionBar } from './CardActionBar';

interface ConstellationCardProps {
  card: ConstellationCardData;
  height: number;
  width: number;
  topInset: number;
  bottomInset: number;
  isSaved: boolean;
  onGoDeeper: (ref?: VerseRef) => void;
  onToggleSave: () => void;
  onExport: () => void;
}

export const ConstellationCard: React.FC<ConstellationCardProps> = ({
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
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const selectedNode: ConstellationNode | undefined = card.nodes[selectedIdx];

  const svgWidth = Math.min(width - SPACING.lg * 2, 420);
  const svgHeight = Math.max(210, Math.min(265, Math.floor(height * 0.30)));
  const cx = svgWidth / 2;
  const cy = svgHeight / 2 + 6;
  const orbitRx = Math.min(svgWidth * 0.37, 140);
  const orbitRy = Math.min(svgHeight * 0.32, 78);

  const nodePositions = useMemo(() => {
    const count = card.nodes.length || 1;
    return card.nodes.map((node, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      // Slight organic radius variation by canonical distance
      const radiusFactor = 0.84 + ((node.bookDistance % 5) / 5) * 0.24;
      return {
        node,
        x: cx + Math.cos(angle) * orbitRx * radiusFactor,
        y: cy + Math.sin(angle) * orbitRy * radiusFactor,
      };
    });
  }, [card.nodes, cx, cy, orbitRx, orbitRy]);

  // 66-book canonical rainbow arc ribbon
  const ribbonW = svgWidth;
  const ribbonH = 44;
  const anchorX = ((card.anchor.book - 0.5) / 66) * ribbonW;

  const handleSelectNode = (idx: number) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setSelectedIdx(idx);
  };

  return (
    <View style={[styles.container, { height }]}>
      <LinearGradient
        colors={['#12151C', '#0F0D0B', '#17120E']}
        locations={[0, 0.52, 1]}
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
        <View style={styles.headerBlock}>
          <View style={styles.badgeRow}>
            <View style={styles.typeBadge}>
              <Ionicons name="sparkles-outline" size={12} color={COLORS.goldBright} />
              <Text style={styles.typeBadgeText}>CONSTELLATION</Text>
            </View>
            <Text style={styles.xrefCount} numberOfLines={1}>
              {card.totalXrefs} links · {card.bookRibbon.length} books
            </Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {card.title}
          </Text>
          <Text style={styles.anchorQuote} numberOfLines={2}>
            “{card.anchor.text}” — <Text style={styles.anchorRef}>{card.anchor.ref}</Text>
          </Text>
        </View>

        {/* 66-Book Canonical Arc Ribbon */}
        <View style={styles.ribbonWrap}>
          <Svg width={ribbonW} height={ribbonH}>
            {/* Canonical Bezier arcs across the 66 books */}
            {card.bookRibbon.map((entry) => {
              const tx = ((entry.bookId - 0.5) / 66) * ribbonW;
              const dist = Math.abs(tx - anchorX);
              const arcPeak = Math.max(6, ribbonH - 12 - Math.min(ribbonH - 16, dist * 0.19));
              const midX = (anchorX + tx) / 2;
              const book = BOOKS[entry.bookId - 1];
              const isSelectedBook = selectedNode?.book === entry.bookId;
              return (
                <Path
                  key={entry.bookId}
                  d={`M ${anchorX} ${ribbonH - 10} Q ${midX} ${arcPeak} ${tx} ${ribbonH - 10}`}
                  fill="none"
                  stroke={isSelectedBook ? COLORS.goldBright : book?.divisionColor ?? COLORS.gold}
                  strokeWidth={isSelectedBook ? 2 : Math.min(1.6, 0.7 + entry.count * 0.2)}
                  strokeOpacity={isSelectedBook ? 0.95 : 0.45}
                />
              );
            })}
            {/* 66-book bar along bottom of ribbon */}
            {BOOKS.map((b, idx) => {
              const x = (idx / 66) * ribbonW;
              const bw = Math.max(2, ribbonW / 66 - 0.6);
              const isAnchor = b.id === card.anchor.book;
              return (
                <Rect
                  key={b.id}
                  x={x}
                  y={ribbonH - (isAnchor ? 9 : 6)}
                  width={bw}
                  height={isAnchor ? 8 : 4}
                  rx={1}
                  fill={isAnchor ? COLORS.goldBright : b.divisionColor}
                  opacity={isAnchor ? 1 : 0.62}
                />
              );
            })}
          </Svg>
          <View style={styles.ribbonLabels}>
            <Text style={styles.ribbonLabel}>GENESIS (OT)</Text>
            <Text style={styles.ribbonLabel}>PSALMS</Text>
            <Text style={styles.ribbonLabel}>GOSPELS</Text>
            <Text style={styles.ribbonLabel}>REVELATION</Text>
          </View>
        </View>

        {/* Interactive Orbital Star Constellation */}
        <View style={styles.constellationWrap}>
          <Svg width={svgWidth} height={svgHeight}>
            <Defs>
              <RadialGradient id="starGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={COLORS.goldBright} stopOpacity="0.45" />
                <Stop offset="100%" stopColor={COLORS.gold} stopOpacity="0" />
              </RadialGradient>
            </Defs>

            {/* Astrolabe orbital rings */}
            <Circle
              cx={cx}
              cy={cy}
              r={Math.min(orbitRx, orbitRy) * 0.56}
              stroke={COLORS.gold}
              strokeOpacity={0.14}
              strokeWidth={1}
              strokeDasharray="3 5"
              fill="none"
            />
            <Circle
              cx={cx}
              cy={cy}
              r={Math.min(orbitRx, orbitRy) * 0.96}
              stroke={COLORS.gold}
              strokeOpacity={0.12}
              strokeWidth={1}
              fill="none"
            />

            {/* Filaments from anchor star to satellites */}
            {nodePositions.map(({ node, x, y }, idx) => {
              const active = idx === selectedIdx;
              return (
                <Line
                  key={`line-${node.ref}`}
                  x1={cx}
                  y1={cy}
                  x2={x}
                  y2={y}
                  stroke={active ? COLORS.goldBright : node.divisionColor}
                  strokeWidth={active ? 2 : 1}
                  strokeOpacity={active ? 0.92 : 0.36}
                  strokeDasharray={active ? undefined : '2 4'}
                />
              );
            })}

            {/* Center Anchor Star */}
            <Circle cx={cx} cy={cy} r={34} fill="url(#starGlow)" />
            <Circle
              cx={cx}
              cy={cy}
              r={18}
              fill="#1E1812"
              stroke={COLORS.goldBright}
              strokeWidth={1.8}
            />
            <SvgText
              x={cx}
              y={cy + 3.5}
              fill={COLORS.goldBright}
              fontSize={9}
              fontWeight="700"
              textAnchor="middle"
            >
              {BOOKS[card.anchor.book - 1]?.abbrev} {card.anchor.chapter}
            </SvgText>

            {/* Interactive Satellite Star Nodes */}
            {nodePositions.map(({ node, x, y }, idx) => {
              const active = idx === selectedIdx;
              return (
                <G key={node.ref} onPress={() => handleSelectNode(idx)}>
                  {active ? (
                    <Circle
                      cx={x}
                      cy={y}
                      r={20}
                      fill={node.divisionColor}
                      fillOpacity={0.22}
                      stroke={COLORS.goldBright}
                      strokeWidth={1.2}
                    />
                  ) : null}
                  {/* Generous invisible hit circle for easy thumb tapping */}
                  <Circle cx={x} cy={y} r={22} fill="transparent" />
                  <Circle
                    cx={x}
                    cy={y}
                    r={active ? 7.5 : 5}
                    fill={active ? COLORS.goldBright : node.divisionColor}
                    stroke="#0F0D0B"
                    strokeWidth={1.5}
                  />
                  <SvgText
                    x={x}
                    y={y + (y < cy ? (active ? -24 : -13) : (active ? 30 : 19))}
                    fill={active ? COLORS.ink : COLORS.inkSoft}
                    fontSize={active ? 10.5 : 9.5}
                    fontWeight={active ? '700' : '500'}
                    textAnchor="middle"
                  >
                    {node.abbrev} {node.chapter}:{node.verse}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        </View>

        {/* Connected Verse Inspector (updates live as user taps stars!) */}
        {selectedNode ? (
          <View style={styles.inspectorCard}>
            <View style={styles.inspectorTop}>
              <View style={styles.inspectorRefRow}>
                <View
                  style={[
                    styles.divDot,
                    { backgroundColor: selectedNode.divisionColor },
                  ]}
                />
                <Text style={styles.inspectorRef}>{selectedNode.ref}</Text>
                <Text style={styles.inspectorSpan}>
                  ·{' '}
                  {selectedNode.bookDistance === 0
                    ? 'Same book'
                    : selectedNode.bookDistance === 1
                    ? '1 book away'
                    : `${selectedNode.bookDistance} books away`}{' '}
                  ({selectedNode.testament})
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  onGoDeeper({
                    book: selectedNode.book,
                    chapter: selectedNode.chapter,
                    verse: selectedNode.verse,
                  })
                }
                style={styles.jumpPill}
                accessibilityRole="button"
                accessibilityLabel={`Open ${selectedNode.ref} in chapter reader`}
              >
                <Text style={styles.jumpPillText}>Read →</Text>
              </Pressable>
            </View>
            <Text style={styles.inspectorVerse} numberOfLines={3}>
              “{selectedNode.text}”
            </Text>
            <Text style={styles.tapHint}>
              Tap any star above to trace Scripture interpreting Scripture
            </Text>
          </View>
        ) : null}

        <CardActionBar
          refLabel={card.anchor.ref}
          isSaved={isSaved}
          onGoDeeper={() => onGoDeeper()}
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
  headerBlock: {
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
  xrefCount: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 27,
    lineHeight: 30,
    color: COLORS.ink,
  },
  anchorQuote: {
    fontFamily: FONTS.serif,
    fontSize: 15.5,
    lineHeight: 21,
    color: COLORS.inkSoft,
  },
  anchorRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11.5,
    color: COLORS.gold,
  },
  ribbonWrap: {
    alignItems: 'center',
    marginTop: 2,
  },
  ribbonLabels: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  ribbonLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 8.5,
    letterSpacing: 1,
    color: COLORS.inkMuted,
  },
  constellationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspectorCard: {
    backgroundColor: 'rgba(26, 22, 18, 0.9)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 13,
    gap: 6,
  },
  inspectorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inspectorRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  divDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  inspectorRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12.5,
    color: COLORS.goldBright,
  },
  inspectorSpan: {
    fontFamily: FONTS.sans,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  jumpPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  jumpPillText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    color: COLORS.goldBright,
  },
  inspectorVerse: {
    fontFamily: FONTS.serif,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  tapHint: {
    fontFamily: FONTS.sans,
    fontSize: 10.5,
    color: COLORS.inkMuted,
  },
});
