import booksRaw from './books.json';
import kjvRaw from './kjv.json';
import constellationsRaw from './constellations.json';
import wordsRaw from './words.json';
import structuresRaw from './structures.json';
import timelinesRaw from './timelines.json';
import verseStudyRaw from './verseStudy.json';
import { BUNDLED_ART_PLATES } from './artPlates';
import type {
  ArtPlateCardData,
  BookMeta,
  ConstellationCardData,
  ContentCardData,
  FeedCardData,
  MoodFilter,
  StrongsEntry,
  StructureCardData,
  TimelineCardData,
  VerseRef,
  VerseStudyPayload,
  VerseStudyRecord,
  WordSpotlightCardData,
} from '../types/selah';

export const BOOKS: BookMeta[] = booksRaw as BookMeta[];
const KJV: string[][][] = kjvRaw as string[][][];
export const CONSTELLATIONS: ConstellationCardData[] =
  constellationsRaw as ConstellationCardData[];
export const WORD_SPOTLIGHTS: WordSpotlightCardData[] =
  wordsRaw as WordSpotlightCardData[];
export const STRUCTURES: StructureCardData[] =
  structuresRaw as StructureCardData[];
export const TIMELINES: TimelineCardData[] =
  timelinesRaw as TimelineCardData[];
const VERSE_STUDY: VerseStudyPayload =
  verseStudyRaw as unknown as VerseStudyPayload;

export const ART_PLATES: ArtPlateCardData[] =
  BUNDLED_ART_PLATES as ArtPlateCardData[];

const BOOK_BY_ID: Record<number, BookMeta> = {};
for (const b of BOOKS) {
  BOOK_BY_ID[b.id] = b;
}

export function getBookMeta(bookId: number): BookMeta {
  return BOOK_BY_ID[bookId] ?? BOOKS[0];
}

export function formatVerseRef(book: number, chapter: number, verse: number): string {
  return `${getBookMeta(book).name} ${chapter}:${verse}`;
}

export function cleanKjvPlain(raw: string): string {
  return raw
    .replace(/<<[^>]+>>\s*/g, '')
    .replace(/\s*\{[^}]+\}/g, '')
    .replace(/\[|\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getChapterVerses(book: number, chapter: number): string[] {
  const b = KJV[book - 1];
  if (!b) return [];
  return b[chapter - 1] ?? [];
}

export function getVerseRawText(book: number, chapter: number, verse: number): string {
  const ch = getChapterVerses(book, chapter);
  return ch[verse - 1] ?? '';
}

export function getVersePlainText(book: number, chapter: number, verse: number): string {
  return cleanKjvPlain(getVerseRawText(book, chapter, verse));
}

export function getVerseStudy(
  book: number,
  chapter: number,
  verse: number,
): VerseStudyRecord | null {
  return VERSE_STUDY.verses[`${book}:${chapter}:${verse}`] ?? null;
}

export function getStrongsEntry(code: string): StrongsEntry | null {
  return VERSE_STUDY.strongs[code] ?? null;
}

export function getCardPrimaryRef(card: ContentCardData): VerseRef & { ref: string } {
  switch (card.type) {
    case 'art':
      return { book: card.book, chapter: card.chapter, verse: card.verse, ref: card.ref };
    case 'constellation':
      return {
        book: card.anchor.book,
        chapter: card.anchor.chapter,
        verse: card.anchor.verse,
        ref: card.anchor.ref,
      };
    case 'word': {
      const first = card.anchors[0];
      return {
        book: first.book,
        chapter: first.chapter,
        verse: first.verse,
        ref: first.ref,
      };
    }
    case 'structure':
      return { book: card.book, chapter: card.chapter, verse: card.verse, ref: card.ref };
    case 'timeline':
      return { book: card.book, chapter: card.chapter, verse: card.verse, ref: card.ref };
  }
}

export function getCardTitle(card: ContentCardData): string {
  switch (card.type) {
    case 'art':
      return card.title;
    case 'constellation':
      return card.title;
    case 'word':
      return `${card.script} · ${card.transliteration}`;
    case 'structure':
      return card.title;
    case 'timeline':
      return card.title;
  }
}

export function getCardQuote(card: ContentCardData): string {
  switch (card.type) {
    case 'art':
      return card.text;
    case 'constellation':
      return card.anchor.text;
    case 'word':
      return card.anchors[0]?.text ?? card.reflection;
    case 'structure':
      return card.tiers[Math.floor(card.tiers.length / 2)]?.text ?? card.insight;
    case 'timeline':
      return card.waypoints[0]?.text ?? card.insight;
  }
}

export function getAllBundledContentCards(extraArt: ArtPlateCardData[] = []): ContentCardData[] {
  return [
    ...extraArt,
    ...ART_PLATES,
    ...CONSTELLATIONS,
    ...WORD_SPOTLIGHTS,
    ...STRUCTURES,
    ...TIMELINES,
  ];
}

export function findContentCardById(
  id: string,
  extraArt: ArtPlateCardData[] = [],
): ContentCardData | undefined {
  return getAllBundledContentCards(extraArt).find((c) => c.id === id);
}

function matchesMood(card: ContentCardData, mood: MoodFilter): boolean {
  if (mood === 'All') return true;
  return card.moods.includes(mood);
}

/**
 * Weaves classical art plates, TSK constellations, Hebrew/Greek word spotlights,
 * poetic structures, and sacred timelines into a varied vertical feed.
 */
export function buildCuratedFeed(
  mood: MoodFilter,
  extraArtPlates: ArtPlateCardData[] = [],
): FeedCardData[] {
  const artPool = [...extraArtPlates, ...ART_PLATES].filter((c) => matchesMood(c, mood));
  const constPool = CONSTELLATIONS.filter((c) => matchesMood(c, mood));
  const wordPool = WORD_SPOTLIGHTS.filter((c) => matchesMood(c, mood));
  const structPool = STRUCTURES.filter((c) => matchesMood(c, mood));
  const timePool = TIMELINES.filter((c) => matchesMood(c, mood));

  // Interleave structure & timeline into a "visual diagram" pool
  const diagramPool: ContentCardData[] = [];
  const maxD = Math.max(structPool.length, timePool.length);
  for (let i = 0; i < maxD; i++) {
    if (structPool[i]) diagramPool.push(structPool[i]);
    if (timePool[i]) diagramPool.push(timePool[i]);
  }

  // Feed rhythm: Art -> Constellation -> Word -> Art -> Structure/Timeline -> Art
  const pools: Record<string, ContentCardData[]> = {
    art: [...artPool],
    const: [...constPool],
    word: [...wordPool],
    diagram: [...diagramPool],
  };

  const slotOrder: Array<keyof typeof pools> = [
    'art',
    'const',
    'word',
    'art',
    'diagram',
    'art',
  ];

  const ordered: ContentCardData[] = [];
  const totalCount =
    pools.art.length +
    pools.const.length +
    pools.word.length +
    pools.diagram.length;

  let safety = 0;
  let slotIdx = 0;
  while (ordered.length < totalCount && safety < totalCount * 6) {
    safety++;
    const desired = slotOrder[slotIdx % slotOrder.length];
    slotIdx++;

    let picked = pools[desired].shift();
    if (!picked) {
      // Fall back to whichever pool still has items, preferring a different type from last card
      const lastType = ordered[ordered.length - 1]?.type;
      const fallbackKey = (Object.keys(pools) as Array<keyof typeof pools>).find(
        (k) => pools[k].length > 0 && pools[k][0].type !== lastType,
      ) ?? (Object.keys(pools) as Array<keyof typeof pools>).find((k) => pools[k].length > 0);
      if (fallbackKey) {
        picked = pools[fallbackKey].shift();
      }
    }
    if (picked) {
      ordered.push(picked);
    }
  }

  return ordered;
}
