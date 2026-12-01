import React, { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';
import type { ContentCardData } from '../types/selah';
import { getCardPrimaryRef, getCardQuote, getCardTitle } from '../data/bibleStore';

type PosterTheme = 'obsidian' | 'parchment';

interface PosterExportModalProps {
  visible: boolean;
  card: ContentCardData | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function downloadWebPosterPng(
  card: ContentCardData,
  posterTheme: PosterTheme,
): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const isDark = posterTheme === 'obsidian';
    ctx.fillStyle = isDark ? '#120F0C' : '#F5EFE2';
    ctx.fillRect(0, 0, W, H);

    // Gilded outer museum border
    ctx.strokeStyle = isDark ? 'rgba(214, 174, 94, 0.55)' : 'rgba(148, 108, 42, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    const primary = getCardPrimaryRef(card);
    const title = getCardTitle(card);
    const quote = getCardQuote(card);

    // Kicker
    ctx.fillStyle = isDark ? '#D6AE5E' : '#8B6528';
    ctx.font = '600 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(primary.ref.toUpperCase() + '  ·  KJV', W / 2, 165);

    // Center emblem or title
    ctx.fillStyle = isDark ? '#ECCB82' : '#7A541F';
    if (card.type === 'word') {
      ctx.font = '700 132px Georgia, serif';
      ctx.fillText(card.script, W / 2, 410);
      ctx.fillStyle = isDark ? '#F4EDE1' : '#201A14';
      ctx.font = '600 54px Georgia, serif';
      ctx.fillText(`${card.transliteration}  (${card.strongs})`, W / 2, 500);
    } else {
      ctx.font = '600 56px Georgia, serif';
      ctx.fillText(title.slice(0, 38), W / 2, 340);
    }

    // Wrap quote text gracefully
    ctx.fillStyle = isDark ? '#F4EDE1' : '#201A14';
    ctx.font = 'italic 44px Georgia, serif';
    const words = `“${quote}”`.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > W - 220) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const startY = card.type === 'word' ? 630 : 520;
    lines.slice(0, 8).forEach((line, idx) => {
      ctx.fillText(line, W / 2, startY + idx * 66);
    });

    // Attribution & Selah Colophon
    ctx.fillStyle = isDark ? '#998E7E' : '#695C4C';
    ctx.font = '500 24px sans-serif';
    if (card.type === 'art') {
      ctx.fillText(`${card.artist} · ${card.title} (${card.year})`, W / 2, H - 175);
    }
    ctx.fillStyle = isDark ? '#D6AE5E' : '#8B6528';
    ctx.font = '600 26px Georgia, serif';
    ctx.fillText('S E L A H   ·   סֶלָה', W / 2, H - 110);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `selah-${card.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}

export const PosterExportModal: React.FC<PosterExportModalProps> = ({
  visible,
  card,
  onClose,
  onToast,
}) => {
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('obsidian');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const posterRef = useRef<ComponentRef<typeof ViewShot>>(null);

  if (!card) return null;

  const primary = getCardPrimaryRef(card);
  const title = getCardTitle(card);
  const quote = getCardQuote(card);
  const isDark = posterTheme === 'obsidian';

  const artSource =
    card.type === 'art'
      ? card.image ?? (card.remoteUri ? { uri: card.remoteUri } : undefined)
      : undefined;

  const handleShare = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const ok = downloadWebPosterPng(card, posterTheme);
        if (ok) {
          onToast('Poster downloaded as PNG');
          onClose();
        } else {
          setErrorMsg('Could not generate PNG download in this browser.');
        }
        return;
      }

      const uri = await posterRef.current?.capture?.();
      if (!uri) {
        setErrorMsg('Unable to capture poster image.');
        return;
      }
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Share ${primary.ref} poster`,
        });
        onToast('Poster ready to share');
      } else {
        setErrorMsg('Sharing is not available on this device.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to capture poster image.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToPhotos = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const ok = downloadWebPosterPng(card, posterTheme);
        if (ok) {
          onToast('Poster saved as PNG');
          onClose();
        }
        return;
      }

      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Photos permission is needed to save posters to your camera roll.');
        return;
      }
      const uri = await posterRef.current?.capture?.();
      if (!uri) {
        setErrorMsg('Unable to capture poster image.');
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      onToast('Saved high-res poster to Photos');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save poster to Photos.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>POSTER STUDIO</Text>
            <Text style={styles.title}>Export Museum Plate</Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close poster export studio"
          >
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
        >
          {/* Frame Theme Selector */}
          <View style={styles.themeToggleRow}>
            <Pressable
              onPress={() => setPosterTheme('obsidian')}
              style={[
                styles.themeBtn,
                posterTheme === 'obsidian' && styles.themeBtnActive,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: '#14110E' }]} />
              <Text
                style={[
                  styles.themeBtnText,
                  posterTheme === 'obsidian' && styles.themeBtnTextActive,
                ]}
              >
                Obsidian Gallery
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPosterTheme('parchment')}
              style={[
                styles.themeBtn,
                posterTheme === 'parchment' && styles.themeBtnActive,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: '#F5EFE2' }]} />
              <Text
                style={[
                  styles.themeBtnText,
                  posterTheme === 'parchment' && styles.themeBtnTextActive,
                ]}
              >
                Illuminated Parchment
              </Text>
            </Pressable>
          </View>

          {/* Live Capturable Museum Plate */}
          <View style={styles.previewCenter}>
            <ViewShot ref={posterRef} options={{ format: 'png', quality: 1 }}>
              <View
                style={[
                  styles.posterCanvas,
                  {
                    backgroundColor: isDark ? '#120F0C' : COLORS.parchment,
                    borderColor: isDark
                      ? 'rgba(214, 174, 94, 0.4)'
                      : 'rgba(139, 101, 40, 0.35)',
                  },
                ]}
              >
                <View
                  style={[
                    styles.innerFrame,
                    {
                      borderColor: isDark
                        ? 'rgba(214, 174, 94, 0.25)'
                        : 'rgba(139, 101, 40, 0.28)',
                    },
                  ]}
                >
                  {artSource ? (
                    <Image
                      source={artSource}
                      style={styles.posterArt}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : card.type === 'word' ? (
                    <View style={styles.wordPosterHero}>
                      <Text
                        style={[
                          styles.wordPosterScript,
                          { color: isDark ? COLORS.goldBright : '#7E561D' },
                        ]}
                      >
                        {card.script}
                      </Text>
                      <Text
                        style={[
                          styles.wordPosterSub,
                          { color: isDark ? COLORS.inkSoft : COLORS.parchmentMuted },
                        ]}
                      >
                        {card.transliteration} · {card.strongs} · {card.gloss}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.emblemHero}>
                      <Text
                        style={[
                          styles.emblemGlyph,
                          { color: isDark ? COLORS.goldBright : '#8B6528' },
                        ]}
                      >
                        {card.type === 'constellation'
                          ? '✦'
                          : card.type === 'structure'
                          ? '◇'
                          : '⟡'}
                      </Text>
                      <Text
                        style={[
                          styles.emblemTitle,
                          { color: isDark ? COLORS.ink : COLORS.parchmentInk },
                        ]}
                      >
                        {title}
                      </Text>
                    </View>
                  )}

                  <View style={styles.posterBody}>
                    <Text
                      style={[
                        styles.posterRef,
                        { color: isDark ? COLORS.gold : '#8B6528' },
                      ]}
                    >
                      {primary.ref.toUpperCase()} · KJV
                    </Text>
                    <Text
                      style={[
                        styles.posterQuote,
                        { color: isDark ? COLORS.ink : COLORS.parchmentInk },
                      ]}
                      numberOfLines={5}
                    >
                      “{quote}”
                    </Text>

                    <View style={styles.posterFooter}>
                      <Text
                        style={[
                          styles.posterCredit,
                          { color: isDark ? COLORS.inkMuted : COLORS.parchmentMuted },
                        ]}
                        numberOfLines={1}
                      >
                        {card.type === 'art'
                          ? `${card.artist} · ${card.title} (${card.year})`
                          : card.type === 'constellation'
                          ? `${card.totalXrefs} Treasury of Scripture Knowledge links`
                          : card.type === 'word'
                          ? `${card.totalOccurrences}× in Scripture · ${card.language}`
                          : title}
                      </Text>
                      <Text
                        style={[
                          styles.colophon,
                          { color: isDark ? COLORS.gold : '#8B6528' },
                        ]}
                      >
                        SELAH · סֶלָה
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </ViewShot>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={handleSaveToPhotos}
              disabled={busy}
              style={[styles.primaryBtn, busy && styles.btnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Save poster image"
            >
              {busy ? (
                <ActivityIndicator size="small" color={COLORS.bg} />
              ) : (
                <Ionicons name="download-outline" size={17} color={COLORS.bg} />
              )}
              <Text style={styles.primaryBtnText}>
                {Platform.OS === 'web' ? 'Download PNG Poster' : 'Save to Photos'}
              </Text>
            </Pressable>

            {Platform.OS !== 'web' ? (
              <Pressable
                onPress={handleShare}
                disabled={busy}
                style={[styles.secondaryBtn, busy && styles.btnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Share poster image"
              >
                <Ionicons name="share-social-outline" size={17} color={COLORS.goldBright} />
                <Text style={styles.secondaryBtnText}>Share Poster</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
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
    width: 38,
    height: 38,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: SPACING.lg,
    gap: 16,
    paddingBottom: 40,
  },
  themeToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  themeBtnActive: {
    borderColor: COLORS.goldBright,
    backgroundColor: COLORS.goldTint,
  },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  themeBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  themeBtnTextActive: {
    color: COLORS.goldBright,
  },
  previewCenter: {
    alignItems: 'center',
  },
  posterCanvas: {
    width: 324,
    minHeight: 416,
    padding: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  innerFrame: {
    flex: 1,
    borderWidth: 1,
    padding: 14,
    justifyContent: 'space-between',
    gap: 14,
  },
  posterArt: {
    width: '100%',
    height: 186,
    borderRadius: 3,
  },
  wordPosterHero: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 6,
  },
  wordPosterScript: {
    fontFamily: FONTS.displayBold,
    fontSize: 56,
  },
  wordPosterSub: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    textAlign: 'center',
  },
  emblemHero: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 6,
  },
  emblemGlyph: {
    fontSize: 32,
  },
  emblemTitle: {
    fontFamily: FONTS.display,
    fontSize: 25,
    textAlign: 'center',
  },
  posterBody: {
    gap: 10,
  },
  posterRef: {
    fontFamily: FONTS.sansSemi,
    fontSize: 10,
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  posterQuote: {
    fontFamily: FONTS.serif,
    fontSize: 17.5,
    lineHeight: 25,
    textAlign: 'center',
  },
  posterFooter: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 130, 95, 0.25)',
    alignItems: 'center',
    gap: 4,
  },
  posterCredit: {
    fontFamily: FONTS.sans,
    fontSize: 10,
    textAlign: 'center',
  },
  colophon: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9.5,
    letterSpacing: 2.2,
  },
  errorText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    color: '#E07A68',
    textAlign: 'center',
  },
  actions: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.gold,
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
  },
  primaryBtnText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 14,
    color: COLORS.bg,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.pill,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13.5,
    color: COLORS.goldBright,
  },
  btnDisabled: {
    opacity: 0.65,
  },
});
