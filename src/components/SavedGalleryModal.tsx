import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';
import type { ContentCardData, VerseRef } from '../types/selah';
import {
  getCardPrimaryRef,
  getCardQuote,
  getCardTitle,
} from '../data/bibleStore';

type TypeFilter = 'all' | ContentCardData['type'];

interface SavedGalleryModalProps {
  visible: boolean;
  savedCards: ContentCardData[];
  onClose: () => void;
  onGoDeeper: (ref: VerseRef) => void;
  onExportCard: (card: ContentCardData) => void;
  onRemoveCard: (id: string) => void;
  onJumpToCard: (id: string) => void;
}

const FILTER_TABS: Array<{ id: TypeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'art', label: 'Art Plates' },
  { id: 'constellation', label: 'Constellations' },
  { id: 'word', label: 'Words' },
  { id: 'structure', label: 'Structures' },
  { id: 'timeline', label: 'Timelines' },
];

export const SavedGalleryModal: React.FC<SavedGalleryModalProps> = ({
  visible,
  savedCards,
  onClose,
  onGoDeeper,
  onExportCard,
  onRemoveCard,
  onJumpToCard,
}) => {
  const [filter, setFilter] = useState<TypeFilter>('all');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return savedCards;
    return savedCards.filter((c) => c.type === filter);
  }, [filter, savedCards]);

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
            <Text style={styles.kicker}>PERSONAL PRINT ROOM</Text>
            <Text style={styles.title}>
              Saved Collection ({savedCards.length})
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close saved gallery"
          >
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>

        {savedCards.length > 0 ? (
          <View style={styles.filterWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTER_TABS.map((t) => {
                const active = filter === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => setFilter(t.id)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterLabel,
                        active && styles.filterLabelActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons
                name="bookmarks-outline"
                size={32}
                color={COLORS.gold}
              />
              <Text style={styles.emptyTitle}>
                {savedCards.length === 0
                  ? 'Your gallery is quiet for now'
                  : 'No saved cards in this category'}
              </Text>
              <Text style={styles.emptyBody}>
                {savedCards.length === 0
                  ? 'Tap the bookmark icon on any painting, constellation, Hebrew/Greek word, or poetic structure to keep it in your personal collection.'
                  : 'Switch the filter above to view your other saved cards.'}
              </Text>
            </View>
          ) : (
            filtered.map((card) => {
              const primary = getCardPrimaryRef(card);
              const title = getCardTitle(card);
              const quote = getCardQuote(card);
              const artImg =
                card.type === 'art'
                  ? card.image ?? (card.remoteUri ? { uri: card.remoteUri } : undefined)
                  : undefined;
              const confirming = confirmRemoveId === card.id;

              return (
                <View key={card.id} style={styles.itemCard}>
                  <Pressable
                    onPress={() => {
                      onJumpToCard(card.id);
                      onClose();
                    }}
                    style={styles.itemMain}
                  >
                    {artImg ? (
                      <Image
                        source={artImg}
                        style={styles.thumb}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <View style={styles.glyphThumb}>
                        <Text style={styles.glyphThumbText}>
                          {card.type === 'word'
                            ? card.script
                            : card.type === 'constellation'
                            ? '✦'
                            : card.type === 'structure'
                            ? '◇'
                            : '⟡'}
                        </Text>
                      </View>
                    )}
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemKind}>
                        {card.type.toUpperCase()} · {primary.ref}
                      </Text>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {title}
                      </Text>
                      <Text style={styles.itemQuote} numberOfLines={2}>
                        “{quote}”
                      </Text>
                    </View>
                  </Pressable>

                  <View style={styles.itemActions}>
                    <Pressable
                      onPress={() => {
                        onClose();
                        onGoDeeper({
                          book: primary.book,
                          chapter: primary.chapter,
                          verse: primary.verse,
                        });
                      }}
                      style={styles.smallBtn}
                    >
                      <Ionicons name="book-outline" size={14} color={COLORS.goldBright} />
                      <Text style={styles.smallBtnText}>Read</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        onClose();
                        onExportCard(card);
                      }}
                      style={styles.smallBtn}
                    >
                      <Ionicons name="share-outline" size={14} color={COLORS.goldBright} />
                      <Text style={styles.smallBtnText}>Poster</Text>
                    </Pressable>

                    {confirming ? (
                      <View style={styles.confirmRow}>
                        <Pressable
                          onPress={() => {
                            onRemoveCard(card.id);
                            setConfirmRemoveId(null);
                          }}
                          style={styles.confirmDeleteBtn}
                        >
                          <Text style={styles.confirmDeleteText}>Confirm</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setConfirmRemoveId(null)}
                          style={styles.smallBtn}
                        >
                          <Text style={styles.smallBtnText}>Cancel</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => setConfirmRemoveId(card.id)}
                        style={styles.smallBtn}
                        accessibilityLabel={`Remove ${title} from saved`}
                      >
                        <Ionicons name="trash-outline" size={14} color={COLORS.inkMuted} />
                        <Text style={[styles.smallBtnText, { color: COLORS.inkMuted }]}>
                          Remove
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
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
  filterWrap: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    paddingVertical: 10,
  },
  filterRow: {
    paddingHorizontal: SPACING.lg,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  filterChipActive: {
    backgroundColor: COLORS.goldTint,
    borderColor: COLORS.borderStrong,
  },
  filterLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  filterLabelActive: {
    color: COLORS.goldBright,
  },
  body: {
    flex: 1,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 48,
    gap: 12,
  },
  emptyBox: {
    marginTop: 40,
    alignItems: 'center',
    padding: 28,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.lg,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.display,
    fontSize: 24,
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
  itemCard: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  itemMain: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  thumb: {
    width: 68,
    height: 82,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
  },
  glyphThumb: {
    width: 68,
    height: 82,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(214, 174, 94, 0.1)',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  glyphThumbText: {
    fontFamily: FONTS.displayBold,
    fontSize: 24,
    color: COLORS.goldBright,
    textAlign: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemKind: {
    fontFamily: FONTS.sansSemi,
    fontSize: 9.5,
    letterSpacing: 1.2,
    color: COLORS.gold,
  },
  itemTitle: {
    fontFamily: FONTS.display,
    fontSize: 21,
    color: COLORS.ink,
  },
  itemQuote: {
    fontFamily: FONTS.serif,
    fontSize: 14.5,
    lineHeight: 19,
    color: COLORS.inkSoft,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  smallBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11.5,
    color: COLORS.inkSoft,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 6,
  },
  confirmDeleteBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.rubric,
  },
  confirmDeleteText: {
    fontFamily: FONTS.sansSemi,
    fontSize: 11.5,
    color: COLORS.ink,
  },
});
