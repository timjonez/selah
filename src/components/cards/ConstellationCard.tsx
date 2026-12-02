import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import type {
  ConstellationCardData,
  ConstellationNode,
  VerseRef,
} from '../../types/selah';
import {
  BOOKS,
  buildConstellationAnchor,
  getConstellationNodesForVerse,
  getDynamicBookRibbon,
} from '../../data/bibleStore';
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

interface TrailStep {
  book: number;
  chapter: number;
  verse: number;
  shortLabel: string;
}

function hapticSelect() {
  if (Platform.OS !== 'web') {
    Haptics.selectionAsync().catch(() => {});
  }
}

function hapticDive() {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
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
  // Breadcrumb trail for unlimited multi-layer diving (starts at card.anchor)
  const [trail, setTrail] = useState<TrailStep[]>([
    {
      book: card.anchor.book,
      chapter: card.anchor.chapter,
      verse: card.anchor.verse,
      shortLabel: `${card.anchor.abbrev} ${card.anchor.chapter}:${card.anchor.verse}`,
    },
  ]);
  const [selectedL1Idx, setSelectedL1Idx] = useState<number>(0);
  const [selectedL2Idx, setSelectedL2Idx] = useState<number | null>(null);

  const currentStep = trail[trail.length - 1];
  const isAtRoot = trail.length === 1;

  // Hydrate current center anchor, ribbon, and Layer-1 orbital stars
  const { currentAnchor, layer1Nodes, bookRibbon, totalLinks } = useMemo(() => {
    if (isAtRoot) {
      return {
        currentAnchor: card.anchor,
        layer1Nodes: card.nodes,
        bookRibbon: card.bookRibbon,
        totalLinks: card.totalXrefs,
      };
    }
    const anchor = buildConstellationAnchor(
      currentStep.book,
      currentStep.chapter,
      currentStep.verse,
    );
    const exclude = new Set(
      trail.slice(0, -1).map((t) => `${t.book}:${t.chapter}:${t.verse}`),
    );
    const nodes = getConstellationNodesForVerse(
      currentStep.book,
      currentStep.chapter,
      currentStep.verse,
      exclude,
      7,
    );
    const dyn = getDynamicBookRibbon(
      currentStep.book,
      currentStep.chapter,
      currentStep.verse,
    );
    return {
      currentAnchor: anchor,
      layer1Nodes: nodes,
      bookRibbon: dyn.bookRibbon,
      totalLinks: dyn.totalLinks,
    };
  }, [card, currentStep, isAtRoot, trail]);

  const safeL1Idx = Math.min(selectedL1Idx, Math.max(0, layer1Nodes.length - 1));
  const selectedL1Node: ConstellationNode | undefined = layer1Nodes[safeL1Idx];

  // Dynamically bloom Layer-2 sub-branches outward from whichever Layer-1 star is selected!
  const layer2Nodes: ConstellationNode[] = useMemo(() => {
    if (!selectedL1Node) return [];
    const exclude = new Set<string>([
      `${currentAnchor.book}:${currentAnchor.chapter}:${currentAnchor.verse}`,
      ...layer1Nodes.map((n) => `${n.book}:${n.chapter}:${n.verse}`),
    ]);
    return getConstellationNodesForVerse(
      selectedL1Node.book,
      selectedL1Node.chapter,
      selectedL1Node.verse,
      exclude,
      4,
    );
  }, [currentAnchor, layer1Nodes, selectedL1Node]);

  const activeInspectedNode: ConstellationNode | undefined =
    selectedL2Idx !== null && layer2Nodes[selectedL2Idx]
      ? layer2Nodes[selectedL2Idx]
      : selectedL1Node;

  const isInspectingL2 =
    selectedL2Idx !== null && Boolean(layer2Nodes[selectedL2Idx]);

  // SVG Geometry: Compact inner ring (Layer 1) + outer fan bloom (Layer 2)
  const svgWidth = Math.min(width - SPACING.lg * 2, 420);
  const svgHeight = Math.max(222, Math.min(272, Math.floor(height * 0.31)));
  const cx = svgWidth / 2;
  const cy = svgHeight / 2 + 4;
  const rx1 = Math.min(svgWidth * 0.255, 96);
  const ry1 = Math.min(svgHeight * 0.24, 62);
  const rx2 = Math.min(svgWidth * 0.425, 158);
  const ry2 = Math.min(svgHeight * 0.405, 104);

  const l1Positions = useMemo(() => {
    const count = layer1Nodes.length || 1;
    return layer1Nodes.map((node, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return {
        node,
        angle,
        x: cx + Math.cos(angle) * rx1,
        y: cy + Math.sin(angle) * ry1,
      };
    });
  }, [layer1Nodes, cx, cy, rx1, ry1]);

  const l2Positions = useMemo(() => {
    const parent = l1Positions[safeL1Idx];
    if (!parent || layer2Nodes.length === 0) return [];
    const count = layer2Nodes.length;
    const spread = count <= 2 ? 0.55 : count === 3 ? 0.85 : 1.05;
    return layer2Nodes.map((node, i) => {
      const offset =
        count === 1 ? 0 : ((i / (count - 1)) - 0.5) * spread;
      const angle = parent.angle + offset;
      const rawX = cx + Math.cos(angle) * rx2;
      const rawY = cy + Math.sin(angle) * ry2;
      const x = Math.max(24, Math.min(svgWidth - 24, rawX));
      const y = Math.max(20, Math.min(svgHeight - 20, rawY));
      return { node, x, y, parentX: parent.x, parentY: parent.y };
    });
  }, [cx, cy, l1Positions, layer2Nodes, rx2, ry2, safeL1Idx, svgHeight, svgWidth]);

  // 66-book canonical rainbow arc ribbon
  const ribbonW = svgWidth;
  const ribbonH = 38;
  const anchorX = ((currentAnchor.book - 0.5) / 66) * ribbonW;

  const handleSelectL1 = (idx: number) => {
    hapticSelect();
    setSelectedL1Idx(idx);
    setSelectedL2Idx(null);
  };

  const handleSelectL2 = (idx: number) => {
    hapticSelect();
    setSelectedL2Idx(idx);
  };

  const handleBranchInto = (target: ConstellationNode) => {
    hapticDive();
    const step: TrailStep = {
      book: target.book,
      chapter: target.chapter,
      verse: target.verse,
      shortLabel: `${target.abbrev} ${target.chapter}:${target.verse}`,
    };
    setTrail((prev) => {
      // If diving directly into a Layer-2 star, preserve the Layer-1 bridge in the breadcrumb trail!
      if (isInspectingL2 && selectedL1Node) {
        const bridge: TrailStep = {
          book: selectedL1Node.book,
          chapter: selectedL1Node.chapter,
          verse: selectedL1Node.verse,
          shortLabel: `${selectedL1Node.abbrev} ${selectedL1Node.chapter}:${selectedL1Node.verse}`,
        };
        return [...prev, bridge, step].slice(-6);
      }
      return [...prev, step].slice(-6);
    });
    setSelectedL1Idx(0);
    setSelectedL2Idx(null);
  };

  const handleJumpBreadcrumb = (idx: number) => {
    hapticSelect();
    setTrail((prev) => prev.slice(0, idx + 1));
    setSelectedL1Idx(0);
    setSelectedL2Idx(null);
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
            paddingTop: topInset + 58,
            paddingBottom: Math.max(bottomInset, 14) + 12,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.headerBlock}>
          <View style={styles.badgeRow}>
            <View style={styles.typeBadge}>
              <Ionicons name="sparkles-outline" size={12} color={COLORS.goldBright} />
              <Text style={styles.typeBadgeText}>
                {isAtRoot ? 'CONSTELLATION' : `LAYER ${trail.length} BRANCH`}
              </Text>
            </View>
            <Text style={styles.xrefCount} numberOfLines={1}>
              {totalLinks} links · {bookRibbon.length} books
            </Text>
          </View>

          <Text style={styles.title} numberOfLines={1}>
            {isAtRoot ? card.title : `${currentAnchor.ref} Constellation`}
          </Text>
          <Text style={styles.anchorQuote} numberOfLines={2}>
            “{currentAnchor.text}” —{' '}
            <Text style={styles.anchorRef}>{currentAnchor.ref}</Text>
          </Text>
        </View>

        {/* Depth Breadcrumb Trail (visible whenever user branches deeper!) */}
        {trail.length > 1 ? (
          <View style={styles.trailRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.trailChips}
            >
              {trail.map((step, idx) => {
                const isLast = idx === trail.length - 1;
                return (
                  <React.Fragment key={`${step.shortLabel}-${idx}`}>
                    <Pressable
                      onPress={() => handleJumpBreadcrumb(idx)}
                      style={[
                        styles.trailChip,
                        isLast && styles.trailChipActive,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Jump back to ${step.shortLabel}`}
                    >
                      <Text
                        style={[
                          styles.trailChipText,
                          isLast && styles.trailChipTextActive,
                        ]}
                      >
                        {step.shortLabel}
                      </Text>
                    </Pressable>
                    {!isLast ? (
                      <Ionicons
                        name="chevron-forward"
                        size={11}
                        color={COLORS.inkMuted}
                      />
                    ) : null}
                  </React.Fragment>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={() => handleJumpBreadcrumb(0)}
              style={styles.resetBtn}
              accessibilityRole="button"
              accessibilityLabel="Reset constellation to root verse"
            >
              <Text style={styles.resetBtnText}>Root</Text>
            </Pressable>
          </View>
        ) : null}

        {/* 66-Book Canonical Arc Ribbon */}
        <View style={styles.ribbonWrap}>
          <Svg width={ribbonW} height={ribbonH}>
            {bookRibbon.map((entry) => {
              const tx = ((entry.bookId - 0.5) / 66) * ribbonW;
              const dist = Math.abs(tx - anchorX);
              const arcPeak = Math.max(
                4,
                ribbonH - 10 - Math.min(ribbonH - 13, dist * 0.17),
              );
              const midX = (anchorX + tx) / 2;
              const book = BOOKS[entry.bookId - 1];
              const isSelectedBook = activeInspectedNode?.book === entry.bookId;
              return (
                <Path
                  key={entry.bookId}
                  d={`M ${anchorX} ${ribbonH - 9} Q ${midX} ${arcPeak} ${tx} ${ribbonH - 9}`}
                  fill="none"
                  stroke={
                    isSelectedBook
                      ? COLORS.goldBright
                      : book?.divisionColor ?? COLORS.gold
                  }
                  strokeWidth={
                    isSelectedBook ? 2 : Math.min(1.5, 0.7 + entry.count * 0.18)
                  }
                  strokeOpacity={isSelectedBook ? 0.96 : 0.42}
                />
              );
            })}
            {BOOKS.map((b, idx) => {
              const x = (idx / 66) * ribbonW;
              const bw = Math.max(2, ribbonW / 66 - 0.6);
              const isAnchor = b.id === currentAnchor.book;
              return (
                <Rect
                  key={b.id}
                  x={x}
                  y={ribbonH - (isAnchor ? 8 : 5)}
                  width={bw}
                  height={isAnchor ? 7 : 3.5}
                  rx={1}
                  fill={isAnchor ? COLORS.goldBright : b.divisionColor}
                  opacity={isAnchor ? 1 : 0.62}
                />
              );
            })}
          </Svg>
          <View style={styles.ribbonLabels}>
            <Text style={styles.ribbonLabel}>GENESIS</Text>
            <Text style={styles.ribbonLabel}>PSALMS</Text>
            <Text style={styles.ribbonLabel}>GOSPELS</Text>
            <Text style={styles.ribbonLabel}>REVELATION</Text>
          </View>
        </View>

        {/* Interactive Dual-Layer Branching Star Constellation */}
        <View style={styles.constellationWrap}>
          <Svg width={svgWidth} height={svgHeight}>
            <Defs>
              <RadialGradient id="starGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={COLORS.goldBright} stopOpacity="0.48" />
                <Stop offset="100%" stopColor={COLORS.gold} stopOpacity="0" />
              </RadialGradient>
            </Defs>

            {/* Inner (Layer 1) & Outer (Layer 2) Astrolabe Rings */}
            <Circle
              cx={cx}
              cy={cy}
              r={Math.min(rx1, ry1)}
              stroke={COLORS.gold}
              strokeOpacity={0.14}
              strokeWidth={1}
              strokeDasharray="3 5"
              fill="none"
            />
            <Circle
              cx={cx}
              cy={cy}
              r={Math.min(rx2, ry2) * 0.94}
              stroke={COLORS.gold}
              strokeOpacity={0.1}
              strokeWidth={1}
              fill="none"
            />

            {/* Layer-1 Filaments (Center -> Layer 1 Stars) */}
            {l1Positions.map(({ node, x, y }, idx) => {
              const active = idx === safeL1Idx;
              return (
                <Line
                  key={`l1-line-${node.ref}`}
                  x1={cx}
                  y1={cy}
                  x2={x}
                  y2={y}
                  stroke={active ? COLORS.goldBright : node.divisionColor}
                  strokeWidth={active ? 2 : 1}
                  strokeOpacity={active ? 0.95 : 0.28}
                  strokeDasharray={active ? undefined : '2 4'}
                />
              );
            })}

            {/* Layer-2 Branch Filaments (Selected Layer 1 Star -> 4 Layer 2 Sub-Branches!) */}
            {l2Positions.map(({ node, x, y, parentX, parentY }, idx) => {
              const activeL2 = selectedL2Idx === idx;
              return (
                <Line
                  key={`l2-line-${node.ref}`}
                  x1={parentX}
                  y1={parentY}
                  x2={x}
                  y2={y}
                  stroke={activeL2 ? COLORS.goldBright : node.divisionColor}
                  strokeWidth={activeL2 ? 2 : 1.15}
                  strokeOpacity={activeL2 ? 0.96 : 0.62}
                />
              );
            })}

            {/* Center Anchor Star */}
            <Circle cx={cx} cy={cy} r={30} fill="url(#starGlow)" />
            <Circle
              cx={cx}
              cy={cy}
              r={16}
              fill="#1E1812"
              stroke={COLORS.goldBright}
              strokeWidth={1.8}
            />
            <SvgText
              x={cx}
              y={cy + 3}
              fill={COLORS.goldBright}
              fontSize={8.5}
              fontWeight="700"
              textAnchor="middle"
            >
              {currentAnchor.abbrev} {currentAnchor.chapter}
            </SvgText>

            {/* Layer-1 Orbital Stars */}
            {l1Positions.map(({ node, x, y }, idx) => {
              const active = idx === safeL1Idx;
              const dimmed = !active && selectedL2Idx !== null;
              const labelY = Math.max(
                12,
                Math.min(
                  svgHeight - 6,
                  y + (y < cy ? (active ? -19 : -11) : active ? 24 : 16),
                ),
              );
              const labelX = Math.max(28, Math.min(svgWidth - 28, x));
              return (
                <G key={`l1-${node.ref}`} onPress={() => handleSelectL1(idx)}>
                  {active ? (
                    <Circle
                      cx={x}
                      cy={y}
                      r={14}
                      fill={node.divisionColor}
                      fillOpacity={0.22}
                      stroke={COLORS.goldBright}
                      strokeWidth={1.2}
                    />
                  ) : null}
                  <Circle cx={x} cy={y} r={20} fill="transparent" />
                  <Circle
                    cx={x}
                    cy={y}
                    r={active ? 6.5 : 4.5}
                    fill={active ? COLORS.goldBright : node.divisionColor}
                    fillOpacity={dimmed ? 0.55 : 1}
                    stroke="#0F0D0B"
                    strokeWidth={1.3}
                  />
                  <SvgText
                    x={labelX}
                    y={labelY}
                    fill={active ? COLORS.goldBright : COLORS.inkSoft}
                    fillOpacity={dimmed ? 0.55 : 0.92}
                    fontSize={active ? 9.5 : 8.5}
                    fontWeight={active ? '700' : '500'}
                    textAnchor="middle"
                  >
                    {node.abbrev} {node.chapter}:{node.verse}
                  </SvgText>
                </G>
              );
            })}

            {/* Layer-2 Blooming Sub-Branch Stars */}
            {l2Positions.map(({ node, x, y }, idx) => {
              const active = selectedL2Idx === idx;
              const labelY = Math.max(
                11,
                Math.min(
                  svgHeight - 5,
                  y + (y < cy ? (active ? -14 : -10) : active ? 18 : 14),
                ),
              );
              const labelX = Math.max(28, Math.min(svgWidth - 28, x));
              return (
                <G key={`l2-${node.ref}`} onPress={() => handleSelectL2(idx)}>
                  {active ? (
                    <Circle
                      cx={x}
                      cy={y}
                      r={11}
                      fill={node.divisionColor}
                      fillOpacity={0.28}
                      stroke={COLORS.goldBright}
                      strokeWidth={1.2}
                    />
                  ) : null}
                  <Circle cx={x} cy={y} r={18} fill="transparent" />
                  <Circle
                    cx={x}
                    cy={y}
                    r={active ? 5.2 : 3.6}
                    fill={active ? COLORS.goldBright : node.divisionColor}
                    stroke="#0F0D0B"
                    strokeWidth={1.1}
                  />
                  <SvgText
                    x={labelX}
                    y={labelY}
                    fill={active ? COLORS.ink : COLORS.gold}
                    fontSize={active ? 9.5 : 8.2}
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

        {/* Connected Verse Inspector + Branch Deeper Button */}
        {activeInspectedNode ? (
          <View style={styles.inspectorCard}>
            <View style={styles.inspectorTop}>
              <View style={styles.inspectorRefRow}>
                <View
                  style={[
                    styles.divDot,
                    { backgroundColor: activeInspectedNode.divisionColor },
                  ]}
                />
                <Text style={styles.inspectorRef} numberOfLines={1}>
                  {activeInspectedNode.ref}
                </Text>
                <Text style={styles.inspectorSpan} numberOfLines={1}>
                  {isInspectingL2 && selectedL1Node
                    ? `· L2 via ${selectedL1Node.abbrev} ${selectedL1Node.chapter}:${selectedL1Node.verse}`
                    : activeInspectedNode.bookDistance === 0
                    ? '· Same book'
                    : activeInspectedNode.bookDistance === 1
                    ? '· 1 book away'
                    : `· ${activeInspectedNode.bookDistance} books away`}
                </Text>
              </View>

              <View style={styles.inspectorBtns}>
                <Pressable
                  onPress={() => handleBranchInto(activeInspectedNode)}
                  style={styles.branchPill}
                  accessibilityRole="button"
                  accessibilityLabel={`Branch constellation from ${activeInspectedNode.ref}`}
                >
                  <Ionicons name="git-branch-outline" size={12} color={COLORS.bg} />
                  <Text style={styles.branchPillText}>Branch</Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    onGoDeeper({
                      book: activeInspectedNode.book,
                      chapter: activeInspectedNode.chapter,
                      verse: activeInspectedNode.verse,
                    })
                  }
                  style={styles.jumpPill}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${activeInspectedNode.ref} in chapter reader`}
                >
                  <Text style={styles.jumpPillText}>Read →</Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.inspectorVerse} numberOfLines={3}>
              “{activeInspectedNode.text}”
            </Text>
            <Text style={styles.tapHint} numberOfLines={1}>
              {isInspectingL2
                ? 'Tap Branch to re-center on this star & unlock Layer 3+'
                : `Layer 2 bloomed (${layer2Nodes.length} outer stars) · Tap an outer star or Branch`}
            </Text>
          </View>
        ) : null}

        <CardActionBar
          refLabel={currentAnchor.ref}
          isSaved={isSaved}
          onGoDeeper={() =>
            onGoDeeper({
              book: currentAnchor.book,
              chapter: currentAnchor.chapter,
              verse: currentAnchor.verse,
            })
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
  headerBlock: {
    gap: 5,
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
    fontSize: 25,
    lineHeight: 28,
    color: COLORS.ink,
  },
  anchorQuote: {
    fontFamily: FONTS.serif,
    fontSize: 15,
    lineHeight: 20,
    color: COLORS.inkSoft,
  },
  anchorRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11.5,
    color: COLORS.gold,
  },
  trailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trailChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trailChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(26, 22, 18, 0.85)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  trailChipActive: {
    backgroundColor: COLORS.goldTint,
    borderColor: COLORS.borderStrong,
  },
  trailChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10.5,
    color: COLORS.inkMuted,
  },
  trailChipTextActive: {
    color: COLORS.goldBright,
  },
  resetBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resetBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    color: COLORS.gold,
  },
  ribbonWrap: {
    alignItems: 'center',
  },
  ribbonLabels: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 1,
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
    backgroundColor: 'rgba(26, 22, 18, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 6,
  },
  inspectorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  inspectorRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
  },
  divDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  inspectorRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12,
    color: COLORS.goldBright,
    flexShrink: 0,
  },
  inspectorSpan: {
    fontFamily: FONTS.sans,
    fontSize: 10.5,
    color: COLORS.inkMuted,
    flexShrink: 1,
  },
  inspectorBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.gold,
  },
  branchPillText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    color: COLORS.bg,
  },
  jumpPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  jumpPillText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    color: COLORS.goldBright,
  },
  inspectorVerse: {
    fontFamily: FONTS.serif,
    fontSize: 15.5,
    lineHeight: 21,
    color: COLORS.ink,
  },
  tapHint: {
    fontFamily: FONTS.sans,
    fontSize: 10.5,
    color: COLORS.inkMuted,
  },
});
