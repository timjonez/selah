import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond/500Medium_Italic';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { EBGaramond_400Regular } from '@expo-google-fonts/eb-garamond/400Regular';
import { EBGaramond_400Regular_Italic } from '@expo-google-fonts/eb-garamond/400Regular_Italic';
import { EBGaramond_500Medium } from '@expo-google-fonts/eb-garamond/500Medium';
import { EBGaramond_600SemiBold } from '@expo-google-fonts/eb-garamond/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS, FONTS, RADIUS, SPACING } from './src/theme/tokens';
import type {
  ArtPlateCardData,
  ContentCardData,
  FeedCardData,
  MoodFilter,
  SoundscapeId,
  VerseRef,
} from './src/types/selah';
import {
  buildCuratedFeed,
  findContentCardById,
  getCardPrimaryRef,
} from './src/data/bibleStore';
import {
  loadDiscoveredArt,
  loadMoodPreference,
  loadSavedIds,
  saveDiscoveredArt,
  saveMoodPreference,
  saveSavedIds,
} from './src/services/storage';
import { discoverMetMuseumArt } from './src/services/metMuseum';
import { useAmbientSoundscape } from './src/services/ambientAudio';

import { TopChrome } from './src/components/TopChrome';
import { ArtPlateCard } from './src/components/cards/ArtPlateCard';
import { ConstellationCard } from './src/components/cards/ConstellationCard';
import { WordSpotlightCard } from './src/components/cards/WordSpotlightCard';
import { StructureCard } from './src/components/cards/StructureCard';
import { TimelineCard } from './src/components/cards/TimelineCard';
import { SelahPauseCard } from './src/components/cards/SelahPauseCard';
import { GoDeeperSheet } from './src/components/GoDeeperSheet';
import { MoodTunerModal } from './src/components/MoodTunerModal';
import { SavedGalleryModal } from './src/components/SavedGalleryModal';
import { PosterExportModal } from './src/components/PosterExportModal';
import { AmbientSoundModal } from './src/components/AmbientSoundModal';

function SelahShell() {
  const insets = useSafeAreaInsets();
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  // Keep mobile full-screen on phones, centered museum mobile frame on wide desktop/tablet web
  const frameWidth = Math.min(winWidth, 520);
  const cardHeight = Math.max(560, winHeight);

  const [mood, setMood] = useState<MoodFilter>('All');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [discoveredArt, setDiscoveredArt] = useState<ArtPlateCardData[]>([]);
  const [soundscape, setSoundscape] = useState<SoundscapeId>('off');
  const [soundVolume, setSoundVolume] = useState<number>(0.72);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Modals & Overlays
  const [deeperRef, setDeeperRef] = useState<VerseRef | null>(null);
  const [moodOpen, setMoodOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [exportCard, setExportCard] = useState<ContentCardData | null>(null);
  const [resting, setResting] = useState(false);

  // Online Met Museum Discovery states
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [discoverStatus, setDiscoverStatus] = useState<string | null>(null);

  // Subtle Toast notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<FlatList<FeedCardData>>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Audio controller (always starts muted = 'off'; starts synchronously on user tap)
  const audio = useAmbientSoundscape(soundscape, soundVolume);

  // Hydrate persisted user preferences on launch
  useEffect(() => {
    let active = true;
    Promise.all([
      loadSavedIds(),
      loadMoodPreference(),
      loadDiscoveredArt(),
    ]).then(([ids, savedMood, metArt]) => {
      if (!active) return;
      setSavedIds(ids);
      setMood(savedMood);
      setDiscoveredArt(metArt);
    });
    return () => {
      active = false;
    };
  }, []);

  const feed = useMemo(
    () => buildCuratedFeed(mood, discoveredArt),
    [mood, discoveredArt],
  );

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const savedCards = useMemo(() => {
    const out: ContentCardData[] = [];
    for (const id of savedIds) {
      const found = findContentCardById(id, discoveredArt);
      if (found) out.push(found);
    }
    return out;
  }, [savedIds, discoveredArt]);

  const scrollToIndexSafe = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(feed.length - 1, idx));
      setCurrentIndex(clamped);
      listRef.current?.scrollToOffset({
        offset: clamped * cardHeight,
        animated: true,
      });
    },
    [cardHeight, feed.length],
  );

  // Keyboard navigation on Web (ArrowDown / ArrowUp / Space) for effortless desktop testing
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (deeperRef || moodOpen || soundOpen || savedOpen || exportCard || resting) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToIndexSafe(currentIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToIndexSafe(currentIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentIndex,
    deeperRef,
    exportCard,
    moodOpen,
    resting,
    savedOpen,
    scrollToIndexSafe,
    soundOpen,
  ]);

  const handleToggleSave = useCallback(
    (card: ContentCardData) => {
      setSavedIds((prev) => {
        const exists = prev.includes(card.id);
        const next = exists ? prev.filter((x) => x !== card.id) : [card.id, ...prev];
        saveSavedIds(next);
        showToast(exists ? 'Removed from collection' : 'Saved to your gallery');
        return next;
      });
    },
    [showToast],
  );

  const handleRemoveSaved = useCallback(
    (id: string) => {
      setSavedIds((prev) => {
        const next = prev.filter((x) => x !== id);
        saveSavedIds(next);
        return next;
      });
      showToast('Removed from collection');
    },
    [showToast],
  );

  const handleSelectMood = useCallback((nextMood: MoodFilter) => {
    setMood(nextMood);
    saveMoodPreference(nextMood);
    setCurrentIndex(0);
    setDiscoverStatus(null);
    setDiscoverError(null);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const handleDiscoverMetArt = useCallback(async () => {
    setDiscoverLoading(true);
    setDiscoverError(null);
    setDiscoverStatus(null);
    try {
      const existing = new Set(discoveredArt.map((a) => a.id));
      const found = await discoverMetMuseumArt(mood, existing);
      if (found.length === 0) {
        setDiscoverError(
          'No additional public-domain plates matched right now. Try another mood or retry.',
        );
        return;
      }
      const next = [...found, ...discoveredArt];
      setDiscoveredArt(next);
      saveDiscoveredArt(next);
      setDiscoverStatus(`Added ${found.length} public-domain works from The Met Museum.`);
      showToast(`Added ${found.length} Met Museum works to feed`);
      setCurrentIndex(0);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    } catch {
      setDiscoverError(
        'Could not reach The Met Museum Open Access API (offline mode remains fully available).',
      );
    } finally {
      setDiscoverLoading(false);
    }
  }, [discoveredArt, mood, showToast]);

  const handleJumpToCard = useCallback(
    (id: string) => {
      const idx = feed.findIndex((c) => c.id === id);
      if (idx !== -1) {
        scrollToIndexSafe(idx);
      } else {
        // Switch back to All so the bookmarked card is visible
        setMood('All');
        saveMoodPreference('All');
        const allFeed = buildCuratedFeed('All', discoveredArt);
        const allIdx = allFeed.findIndex((c) => c.id === id);
        if (allIdx !== -1) {
          setTimeout(() => {
            setCurrentIndex(allIdx);
            listRef.current?.scrollToOffset({
              offset: allIdx * cardHeight,
              animated: false,
            });
          }, 80);
        }
      }
    },
    [cardHeight, discoveredArt, feed, scrollToIndexSafe],
  );

  const handleScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const idx = Math.round(y / cardHeight);
      if (idx !== currentIndex && idx >= 0 && idx < feed.length) {
        setCurrentIndex(idx);
      }
    },
    [cardHeight, currentIndex, feed.length],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: FeedCardData; index: number }) => {
      if (item.type === 'selah') {
        const hasMore = index < feed.length - 1;
        return (
          <SelahPauseCard
            card={item}
            height={cardHeight}
            topInset={insets.top}
            bottomInset={insets.bottom}
            hasMoreCards={hasMore}
            onContinue={() => scrollToIndexSafe(hasMore ? index + 1 : 0)}
            onRestNow={() => setResting(true)}
          />
        );
      }

      const openDeeper = (overrideRef?: VerseRef) => {
        if (overrideRef) {
          setDeeperRef(overrideRef);
        } else {
          const p = getCardPrimaryRef(item);
          setDeeperRef({ book: p.book, chapter: p.chapter, verse: p.verse });
        }
      };

      const isSaved = savedSet.has(item.id);
      const toggleSave = () => handleToggleSave(item);
      const openExport = () => setExportCard(item);

      switch (item.type) {
        case 'art':
          return (
            <ArtPlateCard
              card={item}
              height={cardHeight}
              topInset={insets.top}
              bottomInset={insets.bottom}
              isSaved={isSaved}
              onGoDeeper={() => openDeeper()}
              onToggleSave={toggleSave}
              onExport={openExport}
            />
          );
        case 'constellation':
          return (
            <ConstellationCard
              card={item}
              height={cardHeight}
              width={frameWidth}
              topInset={insets.top}
              bottomInset={insets.bottom}
              isSaved={isSaved}
              onGoDeeper={openDeeper}
              onToggleSave={toggleSave}
              onExport={openExport}
            />
          );
        case 'word':
          return (
            <WordSpotlightCard
              card={item}
              height={cardHeight}
              width={frameWidth}
              topInset={insets.top}
              bottomInset={insets.bottom}
              isSaved={isSaved}
              onGoDeeper={openDeeper}
              onToggleSave={toggleSave}
              onExport={openExport}
            />
          );
        case 'structure':
          return (
            <StructureCard
              card={item}
              height={cardHeight}
              topInset={insets.top}
              bottomInset={insets.bottom}
              isSaved={isSaved}
              onGoDeeper={openDeeper}
              onToggleSave={toggleSave}
              onExport={openExport}
            />
          );
        case 'timeline':
          return (
            <TimelineCard
              card={item}
              height={cardHeight}
              width={frameWidth}
              topInset={insets.top}
              bottomInset={insets.bottom}
              isSaved={isSaved}
              onGoDeeper={openDeeper}
              onToggleSave={toggleSave}
              onExport={openExport}
            />
          );
      }
    },
    [
      cardHeight,
      feed.length,
      frameWidth,
      handleToggleSave,
      insets.bottom,
      insets.top,
      savedSet,
      scrollToIndexSafe,
    ],
  );

  const isWideDesktop = winWidth > 540;

  return (
    <View style={styles.outerGround}>
      <StatusBar style="light" />
      <View
        style={[
          styles.phoneFrame,
          {
            width: frameWidth,
            height: cardHeight,
          },
          isWideDesktop && styles.desktopFrameShadow,
        ]}
      >
        <TopChrome
          topInset={insets.top}
          mood={mood}
          soundscape={soundscape}
          savedCount={savedIds.length}
          cardPositionLabel={`${Math.min(currentIndex + 1, feed.length)}/${feed.length}`}
          onOpenMood={() => setMoodOpen(true)}
          onOpenSound={() => setSoundOpen(true)}
          onOpenSaved={() => setSavedOpen(true)}
        />

        <FlatList
          ref={listRef}
          data={feed}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          pagingEnabled
          snapToInterval={cardHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          disableIntervalMomentum
          getItemLayout={(_, idx) => ({
            length: cardHeight,
            offset: cardHeight * idx,
            index: idx,
          })}
          onMomentumScrollEnd={handleScrollEnd}
          onScrollEndDrag={handleScrollEnd}
          windowSize={5}
          maxToRenderPerBatch={3}
          initialNumToRender={2}
        />

        {/* Subtle desktop/web prev-next scroll nudges (never cluttering phone touch UX) */}
        {isWideDesktop && !resting ? (
          <View style={styles.desktopNavRail}>
            <Pressable
              onPress={() => scrollToIndexSafe(currentIndex - 1)}
              disabled={currentIndex === 0}
              style={[
                styles.railBtn,
                currentIndex === 0 && styles.railBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Previous card"
            >
              <Ionicons name="chevron-up" size={18} color={COLORS.goldBright} />
            </Pressable>
            <Pressable
              onPress={() => scrollToIndexSafe(currentIndex + 1)}
              disabled={currentIndex >= feed.length - 1}
              style={[
                styles.railBtn,
                currentIndex >= feed.length - 1 && styles.railBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Next card"
            >
              <Ionicons name="chevron-down" size={18} color={COLORS.goldBright} />
            </Pressable>
          </View>
        ) : null}

        {/* Gentle Toast Feedback */}
        {toastMsg ? (
          <View
            style={[styles.toastWrap, { top: insets.top + 62 }]}
            pointerEvents="none"
          >
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMsg}</Text>
            </View>
          </View>
        ) : null}

        {/* Serene "Rest for Now" Anti-Doomscroll Closing Screen */}
        {resting ? (
          <View style={styles.restOverlay}>
            <LinearGradient
              colors={['#14100C', '#0C0A08', '#17120D']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.restHebrew}>שָׁלוֹם</Text>
            <Text style={styles.restTitle}>Go in peace.</Text>
            <Text style={styles.restSubtitle}>
              You paused with Scripture and beauty instead of noise. Put your phone down lightly
              whenever you are ready.
            </Text>
            <Text style={styles.restVerse}>
              “The LORD bless thee, and keep thee: the LORD make his face shine upon thee, and be
              gracious unto thee.”
            </Text>
            <Text style={styles.restRef}>NUMBERS 6:24–25 · KJV</Text>

            <Pressable
              onPress={() => setResting(false)}
              style={styles.returnBtn}
              accessibilityRole="button"
              accessibilityLabel="Return to Selah feed"
            >
              <Text style={styles.returnBtnText}>Return to Selah</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Sheets & Modals */}
      <GoDeeperSheet
        visible={deeperRef !== null}
        initialRef={deeperRef}
        onClose={() => setDeeperRef(null)}
      />

      <MoodTunerModal
        visible={moodOpen}
        activeMood={mood}
        discoveredCount={discoveredArt.length}
        discoverLoading={discoverLoading}
        discoverError={discoverError}
        discoverStatus={discoverStatus}
        onSelectMood={handleSelectMood}
        onDiscoverMetArt={handleDiscoverMetArt}
        onClose={() => setMoodOpen(false)}
      />

      <AmbientSoundModal
        visible={soundOpen}
        activeId={soundscape}
        volume={soundVolume}
        isPlaying={audio.isPlaying}
        isLoading={audio.isLoading}
        error={audio.error}
        onSelect={(id) => {
          setSoundscape(id);
          audio.selectTrack(id);
          showToast(id === 'off' ? 'Soundscape muted' : 'Ambient soundscape active');
        }}
        onChangeVolume={setSoundVolume}
        onClose={() => setSoundOpen(false)}
      />

      <SavedGalleryModal
        visible={savedOpen}
        savedCards={savedCards}
        onClose={() => setSavedOpen(false)}
        onGoDeeper={(ref) => setDeeperRef(ref)}
        onExportCard={(card) => setExportCard(card)}
        onRemoveCard={handleRemoveSaved}
        onJumpToCard={handleJumpToCard}
      />

      <PosterExportModal
        visible={exportCard !== null}
        card={exportCard}
        onClose={() => setExportCard(null)}
        onToast={showToast}
      />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    CormorantGaramond_500Medium_Italic,
    EBGaramond_400Regular,
    EBGaramond_500Medium,
    EBGaramond_600SemiBold,
    EBGaramond_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <Text style={styles.splashMark}>Selah</Text>
        <ActivityIndicator color={COLORS.gold} style={{ marginTop: 14 }} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SelahShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerGround: {
    flex: 1,
    backgroundColor: '#080706',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneFrame: {
    backgroundColor: COLORS.bg,
    position: 'relative',
    overflow: 'hidden',
  },
  desktopFrameShadow: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashMark: {
    fontSize: 34,
    letterSpacing: 3,
    color: COLORS.goldBright,
  },
  desktopNavRail: {
    position: 'absolute',
    right: 12,
    top: '44%',
    gap: 8,
    zIndex: 18,
  },
  railBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(15, 13, 11, 0.72)',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railBtnDisabled: {
    opacity: 0.25,
  },
  toastWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 40,
  },
  toastPill: {
    backgroundColor: 'rgba(26, 22, 18, 0.94)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toastText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.goldBright,
  },
  restOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: 14,
  },
  restHebrew: {
    fontFamily: FONTS.displayBold,
    fontSize: 44,
    color: COLORS.goldBright,
  },
  restTitle: {
    fontFamily: FONTS.display,
    fontSize: 36,
    color: COLORS.ink,
  },
  restSubtitle: {
    fontFamily: FONTS.sans,
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.inkMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  restVerse: {
    fontFamily: FONTS.serifItalic,
    fontSize: 19,
    lineHeight: 28,
    color: COLORS.inkSoft,
    textAlign: 'center',
    marginTop: 10,
  },
  restRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: COLORS.gold,
  },
  returnBtn: {
    marginTop: 22,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: 'rgba(214, 174, 94, 0.12)',
  },
  returnBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    color: COLORS.goldBright,
  },
});
