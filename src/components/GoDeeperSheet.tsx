import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';
import type { VerseRef } from '../types/selah';
import {
  formatVerseRef,
  getBookMeta,
  getChapterVerses,
  getStrongsEntry,
  getVersePlainText,
  getVerseRawText,
  getVerseStudy,
} from '../data/bibleStore';
import { KjvText } from './KjvText';

type DeeperTab = 'chapter' | 'xrefs' | 'words';

interface GoDeeperSheetProps {
  visible: boolean;
  initialRef: VerseRef | null;
  onClose: () => void;
  onExploreConstellation?: (ref: VerseRef) => void;
}

export const GoDeeperSheet: React.FC<GoDeeperSheetProps> = ({
  visible,
  initialRef,
  onClose,
  onExploreConstellation,
}) => {
  const [activeRef, setActiveRef] = useState<VerseRef>(
    initialRef ?? { book: 19, chapter: 23, verse: 1 },
  );
  const [tab, setTab] = useState<DeeperTab>('chapter');
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const chapterScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (initialRef) {
      setActiveRef(initialRef);
      setTab('chapter');
      setSelectedWordIdx(0);
    }
  }, [initialRef, visible]);

  const bookMeta = useMemo(() => getBookMeta(activeRef.book), [activeRef.book]);
  const chapterVerses = useMemo(
    () => getChapterVerses(activeRef.book, activeRef.chapter),
    [activeRef.book, activeRef.chapter],
  );
  const study = useMemo(
    () => getVerseStudy(activeRef.book, activeRef.chapter, activeRef.verse),
    [activeRef.book, activeRef.chapter, activeRef.verse],
  );
  const studyXrefs = study?.xrefs ?? [];
  const studyWords = study?.words ?? [];

  const activeWordSpan = studyWords[selectedWordIdx];
  const activeStrongs = activeWordSpan ? getStrongsEntry(activeWordSpan.c) : null;

  const canPrevChapter = activeRef.chapter > 1;
  const canNextChapter = activeRef.chapter < bookMeta.chapters;

  const navigateChapter = (delta: number) => {
    const nextCh = Math.max(1, Math.min(bookMeta.chapters, activeRef.chapter + delta));
    setActiveRef({ book: activeRef.book, chapter: nextCh, verse: 1 });
    setSelectedWordIdx(0);
    chapterScrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const jumpToVerse = (b: number, c: number, v: number) => {
    setActiveRef({ book: b, chapter: c, verse: v });
    setSelectedWordIdx(0);
    setTab('chapter');
    chapterScrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Top Modal Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>
              {bookMeta.division.toUpperCase()} · {bookMeta.testament} · KJV
            </Text>
            <Text style={styles.title}>
              {bookMeta.name} {activeRef.chapter}
              <Text style={styles.verseHighlightRef}> :{activeRef.verse}</Text>
            </Text>
          </View>

          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close Go Deeper reader"
          >
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>

        {/* 3-Tab Segmented Switcher */}
        <View style={styles.tabRow}>
          {(
            [
              { id: 'chapter', label: 'Chapter', icon: 'book-outline' },
              {
                id: 'xrefs',
                label: `Cross-Refs${studyXrefs.length ? ` (${studyXrefs.length})` : ''}`,
                icon: 'git-network-outline',
              },
              {
                id: 'words',
                label: `Word Study${studyWords.length ? ` (${studyWords.length})` : ''}`,
                icon: 'language-outline',
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={item.icon}
                  size={14}
                  color={active ? COLORS.goldBright : COLORS.inkMuted}
                />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tab 1: Full Offline KJV Chapter */}
        {tab === 'chapter' ? (
          <View style={styles.bodyFlex}>
            <ScrollView
              ref={chapterScrollRef}
              contentContainerStyle={styles.chapterContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.chapterHint}>
                Tap any verse to focus it for Cross-Refs or Word Study
              </Text>
              {chapterVerses.map((raw, idx) => {
                const vNum = idx + 1;
                const isSelected = vNum === activeRef.verse;
                const hasStudy = Boolean(getVerseStudy(activeRef.book, activeRef.chapter, vNum));
                return (
                  <Pressable
                    key={vNum}
                    onPress={() => {
                      setActiveRef({ ...activeRef, verse: vNum });
                      setSelectedWordIdx(0);
                    }}
                    style={[styles.verseRow, isSelected && styles.verseRowActive]}
                  >
                    <View style={styles.verseNumCol}>
                      <Text style={[styles.verseNum, isSelected && styles.verseNumActive]}>
                        {vNum}
                      </Text>
                      {hasStudy ? <View style={styles.studyDot} /> : null}
                    </View>
                    <View style={styles.verseBodyCol}>
                      <KjvText
                        rawText={raw}
                        style={[
                          styles.chapterVerseText,
                          isSelected && styles.chapterVerseTextActive,
                        ]}
                      />
                    </View>
                  </Pressable>
                );
              })}

              {/* Prev / Next Chapter Controls */}
              <View style={styles.chapterNav}>
                <Pressable
                  onPress={() => navigateChapter(-1)}
                  disabled={!canPrevChapter}
                  style={[styles.navBtn, !canPrevChapter && styles.navBtnDisabled]}
                >
                  <Ionicons name="arrow-back" size={15} color={COLORS.goldBright} />
                  <Text style={styles.navBtnText}>
                    {canPrevChapter ? `${bookMeta.abbrev} ${activeRef.chapter - 1}` : 'Start'}
                  </Text>
                </Pressable>
                <Text style={styles.navMid}>
                  Chapter {activeRef.chapter} of {bookMeta.chapters}
                </Text>
                <Pressable
                  onPress={() => navigateChapter(1)}
                  disabled={!canNextChapter}
                  style={[styles.navBtn, !canNextChapter && styles.navBtnDisabled]}
                >
                  <Text style={styles.navBtnText}>
                    {canNextChapter ? `${bookMeta.abbrev} ${activeRef.chapter + 1}` : 'End'}
                  </Text>
                  <Ionicons name="arrow-forward" size={15} color={COLORS.goldBright} />
                </Pressable>
              </View>
            </ScrollView>
          </View>
        ) : null}

        {/* Tab 2: Treasury of Scripture Knowledge Cross-References */}
        {tab === 'xrefs' ? (
          <ScrollView
            style={styles.bodyFlex}
            contentContainerStyle={styles.panelContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.focusVerseCard}>
              <Text style={styles.focusRef}>
                {formatVerseRef(activeRef.book, activeRef.chapter, activeRef.verse)}
              </Text>
              <KjvText
                rawText={getVerseRawText(activeRef.book, activeRef.chapter, activeRef.verse)}
                hideSuperscription
                style={styles.focusVerseText}
              />
            </View>

            {studyXrefs.length > 0 ? (
              <View style={styles.listGap}>
                <View style={styles.xrefHeaderRow}>
                  <Text style={styles.sectionKicker}>
                    TREASURY OF SCRIPTURE KNOWLEDGE · {studyXrefs.length} LINKS
                  </Text>
                  {onExploreConstellation ? (
                    <Pressable
                      onPress={() => {
                        onExploreConstellation(activeRef);
                        onClose();
                      }}
                      style={styles.constLaunchBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Open verse as interactive branching constellation"
                    >
                      <Ionicons name="sparkles-outline" size={12} color={COLORS.bg} />
                      <Text style={styles.constLaunchText}>Open Constellation</Text>
                    </Pressable>
                  ) : null}
                </View>
                {studyXrefs.map(([xb, xc, xv]) => {
                  const targetBook = getBookMeta(xb);
                  const refStr = formatVerseRef(xb, xc, xv);
                  const text = getVersePlainText(xb, xc, xv);
                  return (
                    <Pressable
                      key={`${xb}:${xc}:${xv}`}
                      onPress={() => jumpToVerse(xb, xc, xv)}
                      style={styles.xrefItem}
                      accessibilityRole="button"
                      accessibilityLabel={`Jump to ${refStr}`}
                    >
                      <View style={styles.xrefTop}>
                        <View style={styles.xrefRefRow}>
                          <View
                            style={[
                              styles.divDot,
                              { backgroundColor: targetBook.divisionColor },
                            ]}
                          />
                          <Text style={styles.xrefRef}>{refStr}</Text>
                          <Text style={styles.xrefDiv}>· {targetBook.division}</Text>
                        </View>
                        <Ionicons name="arrow-forward" size={14} color={COLORS.gold} />
                      </View>
                      <Text style={styles.xrefText}>“{text}”</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Ionicons name="sparkles-outline" size={26} color={COLORS.gold} />
                <Text style={styles.emptyTitle}>Cross-references indexed on featured verses</Text>
                <Text style={styles.emptyBody}>
                  Look for the subtle gold dot next to verse numbers in the Chapter tab to inspect
                  Treasury of Scripture Knowledge cross-references and Hebrew/Greek word studies.
                </Text>
                {initialRef ? (
                  <Pressable
                    onPress={() =>
                      jumpToVerse(initialRef.book, initialRef.chapter, initialRef.verse)
                    }
                    style={styles.emptyBtn}
                  >
                    <Text style={styles.emptyBtnText}>
                      Return to {formatVerseRef(initialRef.book, initialRef.chapter, initialRef.verse)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </ScrollView>
        ) : null}

        {/* Tab 3: Interactive Hebrew / Greek Word Study */}
        {tab === 'words' ? (
          <ScrollView
            style={styles.bodyFlex}
            contentContainerStyle={styles.panelContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.focusVerseCard}>
              <Text style={styles.focusRef}>
                {formatVerseRef(activeRef.book, activeRef.chapter, activeRef.verse)} · INTERLINEAR STUDY
              </Text>
              <KjvText
                rawText={getVerseRawText(activeRef.book, activeRef.chapter, activeRef.verse)}
                hideSuperscription
                highlightRanges={
                  activeWordSpan ? [[activeWordSpan.s, activeWordSpan.e]] : undefined
                }
                style={styles.focusVerseText}
              />
            </View>

            {studyWords.length > 0 ? (
              <View style={styles.listGap}>
                <Text style={styles.sectionKicker}>
                  TAP ANY WORD TO INSPECT ORIGINAL {bookMeta.testament === 'OT' ? 'HEBREW' : 'GREEK'}
                </Text>
                <View style={styles.wordChipsWrap}>
                  {studyWords.map((span, idx) => {
                    const active = idx === selectedWordIdx;
                    return (
                      <Pressable
                        key={`${span.c}-${idx}`}
                        onPress={() => setSelectedWordIdx(idx)}
                        style={[styles.wordChip, active && styles.wordChipActive]}
                      >
                        <Text style={[styles.wordChipEnglish, active && styles.wordChipEnglishActive]}>
                          {span.w.replace(/[\[\],.;:!?<<>>]/g, '').trim() || span.c}
                        </Text>
                        <Text style={styles.wordChipCode}>{span.c}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activeStrongs ? (
                  <View style={styles.lexCard}>
                    <View style={styles.lexHeader}>
                      <Text style={styles.lexScript}>{activeStrongs.script}</Text>
                      <View style={styles.lexMeta}>
                        <Text style={styles.lexLemma}>
                          {activeStrongs.lemma} ({activeStrongs.code})
                        </Text>
                        <Text style={styles.lexPron}>
                          {activeStrongs.lang} · {activeStrongs.pronunciation}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.lexDivider} />

                    <Text style={styles.lexSectionTitle}>STRONG&apos;S DEFINITION</Text>
                    <Text style={styles.lexBody}>
                      {activeStrongs.def.replace(/\s*\n\s*See [HG]\d+\s*$/i, '').trim()}
                    </Text>

                    <Text style={[styles.lexSectionTitle, { marginTop: 10 }]}>
                      {activeStrongs.lang === 'Hebrew'
                        ? 'BROWN-DRIVER-BRIGGS HEBREW LEXICON'
                        : "THAYER'S GREEK LEXICON"}
                    </Text>
                    <Text style={[styles.lexBody, styles.lexLtr]}>
                      {'\u200E'}
                      {activeStrongs.lex}
                    </Text>

                    <Text style={styles.lexAttribution}>
                      {activeStrongs.lang === 'Hebrew'
                        ? 'BDB data via Open Scriptures Hebrew Bible Project (CC BY 4.0) · Strong’s 1890 (PD)'
                        : 'Thayer’s Lexicon (CC0) · Strong’s 1890 (PD)'}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Ionicons name="language-outline" size={26} color={COLORS.gold} />
                <Text style={styles.emptyTitle}>Word study ready on featured verses</Text>
                <Text style={styles.emptyBody}>
                  Select a verse marked with a gold dot in the Chapter tab, or return to this
                  card&apos;s anchor verse to inspect every Strong&apos;s and BDB/Thayer entry.
                </Text>
                {initialRef ? (
                  <Pressable
                    onPress={() => {
                      setActiveRef(initialRef);
                      setSelectedWordIdx(0);
                    }}
                    style={styles.emptyBtn}
                  >
                    <Text style={styles.emptyBtnText}>
                      Return to {formatVerseRef(initialRef.book, initialRef.chapter, initialRef.verse)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.4,
    color: COLORS.gold,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 30,
    color: COLORS.ink,
  },
  verseHighlightRef: {
    color: COLORS.goldBright,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  tabPillActive: {
    backgroundColor: COLORS.goldTint,
    borderColor: COLORS.borderStrong,
  },
  tabLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  tabLabelActive: {
    color: COLORS.goldBright,
  },
  bodyFlex: {
    flex: 1,
  },
  chapterContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 48,
    gap: 4,
  },
  chapterHint: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    color: COLORS.inkMuted,
    marginBottom: 10,
  },
  verseRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
  },
  verseRowActive: {
    backgroundColor: 'rgba(214, 174, 94, 0.14)',
    borderLeftWidth: 2,
    borderLeftColor: COLORS.goldBright,
  },
  verseNumCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: 4,
    gap: 4,
  },
  verseNum: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    color: COLORS.inkMuted,
  },
  verseNumActive: {
    color: COLORS.goldBright,
  },
  studyDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.gold,
    opacity: 0.75,
  },
  verseBodyCol: {
    flex: 1,
  },
  chapterVerseText: {
    fontFamily: FONTS.serif,
    fontSize: 18.5,
    lineHeight: 28,
    color: COLORS.inkSoft,
  },
  chapterVerseTextActive: {
    color: COLORS.ink,
  },
  chapterNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  navBtnDisabled: {
    opacity: 0.35,
  },
  navBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    color: COLORS.goldBright,
  },
  navMid: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  panelContent: {
    padding: SPACING.lg,
    paddingBottom: 48,
    gap: 16,
  },
  focusVerseCard: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 15,
    gap: 8,
  },
  focusRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    letterSpacing: 1.3,
    color: COLORS.gold,
  },
  focusVerseText: {
    fontFamily: FONTS.serif,
    fontSize: 19,
    lineHeight: 27,
    color: COLORS.ink,
  },
  listGap: {
    gap: 10,
  },
  sectionKicker: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.3,
    color: COLORS.inkMuted,
  },
  xrefHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  constLaunchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.gold,
  },
  constLaunchText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11,
    color: COLORS.bg,
  },
  xrefItem: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 7,
  },
  xrefTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  xrefRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  divDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  xrefRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 13,
    color: COLORS.goldBright,
  },
  xrefDiv: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
    color: COLORS.inkMuted,
  },
  xrefText: {
    fontFamily: FONTS.serif,
    fontSize: 16.5,
    lineHeight: 23,
    color: COLORS.ink,
  },
  wordChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  wordChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  wordChipActive: {
    backgroundColor: COLORS.goldTint,
    borderColor: COLORS.goldBright,
  },
  wordChipEnglish: {
    fontFamily: FONTS.serifMedium,
    fontSize: 15.5,
    color: COLORS.inkSoft,
  },
  wordChipEnglishActive: {
    color: COLORS.ink,
  },
  wordChipCode: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10,
    color: COLORS.gold,
  },
  lexCard: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    padding: 16,
    gap: 8,
    marginTop: 4,
  },
  lexHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  lexScript: {
    fontFamily: FONTS.displayBold,
    fontSize: 38,
    color: COLORS.goldBright,
  },
  lexMeta: {
    flex: 1,
    gap: 2,
  },
  lexLemma: {
    fontFamily: FONTS.display,
    fontSize: 22,
    color: COLORS.ink,
  },
  lexPron: {
    fontFamily: FONTS.sans,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  lexDivider: {
    height: 1,
    backgroundColor: COLORS.borderSubtle,
    marginVertical: 4,
  },
  lexSectionTitle: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.3,
    color: COLORS.gold,
  },
  lexBody: {
    fontFamily: FONTS.serif,
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.inkSoft,
  },
  lexLtr: {
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  lexAttribution: {
    fontFamily: FONTS.sans,
    fontSize: 10.5,
    color: COLORS.inkMuted,
    marginTop: 8,
  },
  emptyBox: {
    alignItems: 'center',
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    padding: 24,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.display,
    fontSize: 22,
    color: COLORS.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.inkMuted,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldTint,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  emptyBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 12.5,
    color: COLORS.goldBright,
  },
});
