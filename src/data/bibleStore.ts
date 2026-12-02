import booksRaw from './books.json';
import kjvRaw from './kjv.json';
import xrefGraphRaw from './xrefGraph.json';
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
  ConstellationNode,
  ConstellationSeed,
  ContentCardData,
  FeedCardData,
  MoodFilter,
  MoodTag,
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
const XREF_GRAPH: number[][] = xrefGraphRaw as number[][];
const CONSTELLATION_SEEDS: ConstellationSeed[] =
  constellationsRaw as ConstellationSeed[];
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

// ---------------------------------------------------------------------------
// O(1) Full-Bible Ordinal Mapping (0..31101 <-> [book, chapter, verse])
// ---------------------------------------------------------------------------
const CHAPTER_OFFSETS: number[][] = [];
const ORDINAL_TO_VERSE: Array<[number, number, number]> = [];
{
  let ord = 0;
  for (let bIdx = 0; bIdx < KJV.length; bIdx++) {
    const chOffsets: number[] = [];
    const chapters = KJV[bIdx];
    for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
      chOffsets.push(ord);
      const verses = chapters[cIdx];
      for (let vIdx = 0; vIdx < verses.length; vIdx++) {
        ORDINAL_TO_VERSE.push([bIdx + 1, cIdx + 1, vIdx + 1]);
        ord++;
      }
    }
    CHAPTER_OFFSETS.push(chOffsets);
  }
}

export const TOTAL_KJV_VERSES = ORDINAL_TO_VERSE.length;

export function verseToOrdinal(book: number, chapter: number, verse: number): number {
  const bOff = CHAPTER_OFFSETS[book - 1];
  if (!bOff) return -1;
  const cOff = bOff[chapter - 1];
  if (cOff === undefined) return -1;
  const ch = KJV[book - 1]?.[chapter - 1];
  if (!ch || verse < 1 || verse > ch.length) return -1;
  return cOff + (verse - 1);
}

export function ordinalToVerse(ord: number): [number, number, number] | null {
  return ORDINAL_TO_VERSE[ord] ?? null;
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

/**
 * Returns real Treasury of Scripture Knowledge cross-references for ANY verse
 * in the entire 66-book Bible via xrefGraph.json!
 */
export function getVerseXrefs(
  book: number,
  chapter: number,
  verse: number,
): Array<[number, number, number]> {
  const ord = verseToOrdinal(book, chapter, verse);
  if (ord < 0) return [];
  const neighborOrds = XREF_GRAPH[ord];
  if (!neighborOrds || neighborOrds.length === 0) return [];
  const out: Array<[number, number, number]> = [];
  for (const nOrd of neighborOrds) {
    const v = ordinalToVerse(nOrd);
    if (v) out.push(v);
  }
  return out;
}

export function getVerseStudy(
  book: number,
  chapter: number,
  verse: number,
): VerseStudyRecord | null {
  const pre = VERSE_STUDY.verses[`${book}:${chapter}:${verse}`];
  const xrefs = getVerseXrefs(book, chapter, verse);
  if (!pre && xrefs.length === 0) return null;
  return {
    words: pre?.words ?? [],
    xrefs,
  };
}

export function getStrongsEntry(code: string): StrongsEntry | null {
  return VERSE_STUDY.strongs[code] ?? null;
}

// ---------------------------------------------------------------------------
// Dynamic Multi-Layer Constellation Hydration (Works for ANY of 31,102 verses!)
// ---------------------------------------------------------------------------

export function buildConstellationAnchor(book: number, chapter: number, verse: number) {
  const meta = getBookMeta(book);
  const rawText = getVerseRawText(book, chapter, verse);
  return {
    book,
    chapter,
    verse,
    ref: formatVerseRef(book, chapter, verse),
    bookName: meta.name,
    abbrev: meta.abbrev,
    testament: meta.testament,
    division: meta.division,
    divisionColor: meta.divisionColor,
    text: cleanKjvPlain(rawText),
    rawText,
  };
}

export function getConstellationNodesForVerse(
  book: number,
  chapter: number,
  verse: number,
  excludeKeys?: Set<string>,
  limit = 7,
): ConstellationNode[] {
  const refs = getVerseXrefs(book, chapter, verse);
  const nodes: ConstellationNode[] = [];
  const seen = new Set<string>(excludeKeys ?? []);
  seen.add(`${book}:${chapter}:${verse}`);

  for (const [tb, tc, tv] of refs) {
    const key = `${tb}:${tc}:${tv}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const meta = getBookMeta(tb);
    nodes.push({
      book: tb,
      chapter: tc,
      verse: tv,
      ref: formatVerseRef(tb, tc, tv),
      bookName: meta.name,
      abbrev: meta.abbrev,
      testament: meta.testament,
      division: meta.division,
      divisionColor: meta.divisionColor,
      text: getVersePlainText(tb, tc, tv),
      bookDistance: Math.abs(tb - book),
    });
    if (nodes.length >= limit) break;
  }

  nodes.sort((a, b) => a.book - b.book || a.chapter - b.chapter || a.verse - b.verse);
  return nodes;
}

/**
 * Computes a live 66-book canonical ribbon spanning 2 hops around any verse so
 * diving into deeper layers updates the canonical rainbow arcs dynamically!
 */
export function getDynamicBookRibbon(
  book: number,
  chapter: number,
  verse: number,
): { totalLinks: number; bookRibbon: Array<{ bookId: number; count: number }> } {
  const counts: Record<number, number> = {};
  const seenVerses = new Set<string>([`${book}:${chapter}:${verse}`]);

  const l1 = getVerseXrefs(book, chapter, verse);
  for (const [b1, c1, v1] of l1) {
    const k1 = `${b1}:${c1}:${v1}`;
    if (!seenVerses.has(k1)) {
      seenVerses.add(k1);
      counts[b1] = (counts[b1] ?? 0) + 2;
    }
    const l2 = getVerseXrefs(b1, c1, v1);
    for (const [b2, c2, v2] of l2.slice(0, 4)) {
      const k2 = `${b2}:${c2}:${v2}`;
      if (!seenVerses.has(k2)) {
        seenVerses.add(k2);
        counts[b2] = (counts[b2] ?? 0) + 1;
      }
    }
  }

  const bookRibbon = Object.entries(counts)
    .map(([bid, count]) => ({ bookId: Number(bid), count }))
    .sort((a, b) => a.bookId - b.bookId);

  return {
    totalLinks: Math.max(l1.length, seenVerses.size - 1),
    bookRibbon,
  };
}

export function hydrateConstellationSeed(seed: ConstellationSeed): ConstellationCardData {
  const anchor = buildConstellationAnchor(seed.book, seed.chapter, seed.verse);
  const nodes = getConstellationNodesForVerse(seed.book, seed.chapter, seed.verse, undefined, 7);
  return {
    id: seed.id,
    type: 'constellation',
    title: seed.title,
    subtitle: seed.subtitle,
    insight: seed.insight,
    moods: seed.moods,
    anchor,
    totalXrefs: Math.max(seed.totalXrefs, nodes.length),
    bookRibbon: seed.bookRibbon,
    nodes,
  };
}

export const CONSTELLATIONS: ConstellationCardData[] = CONSTELLATION_SEEDS.map(
  hydrateConstellationSeed,
);

export function createProceduralConstellationForVerse(
  book: number,
  chapter: number,
  verse: number,
  moods: MoodTag[] = ['Wonder', 'Wisdom'],
): ConstellationCardData {
  const anchor = buildConstellationAnchor(book, chapter, verse);
  const nodes = getConstellationNodesForVerse(book, chapter, verse, undefined, 7);
  const { totalLinks, bookRibbon } = getDynamicBookRibbon(book, chapter, verse);
  const words = anchor.text.split(' ').slice(0, 5).join(' ').replace(/[.,;:!?]+$/, '');
  return {
    id: `const-live-${book}-${chapter}-${verse}`,
    type: 'constellation',
    title: `${anchor.ref} — ${words}…`,
    subtitle: `Multi-layer TSK constellation spanning ${bookRibbon.length} books`,
    insight:
      'Tap any star to bloom Layer 2 branches, or press Branch ✦ to dive endlessly across Scripture.',
    moods,
    anchor,
    totalXrefs: totalLinks,
    bookRibbon,
    nodes,
  };
}

// ---------------------------------------------------------------------------
// Card Helpers & Scalable Endless Feed Assembly
// ---------------------------------------------------------------------------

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
  extraCards: ContentCardData[] = [],
): ContentCardData | undefined {
  return (
    extraCards.find((c) => c.id === id) ??
    getAllBundledContentCards().find((c) => c.id === id)
  );
}

function matchesMood(card: ContentCardData, mood: MoodFilter): boolean {
  if (mood === 'All') return true;
  return card.moods.includes(mood);
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed | 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) | 0;
    const j = Math.abs(s) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Weaves ~500+ offline cards (bundled art plates, live Met works, 240 constellations,
 * 200 Hebrew/Greek word spotlights, 18 poetic structures, and 14 sacred timelines)
 * into a varied, non-repeating vertical snap feed.
 *
 * When `shuffleSeed > 0`, keeps flagship items accessible while shuffling the order
 * for fresh daily exploration.
 */
export function buildCuratedFeed(
  mood: MoodFilter,
  extraArtPlates: ArtPlateCardData[] = [],
  shuffleSeed = 0,
): FeedCardData[] {
  const artRaw = [...extraArtPlates, ...ART_PLATES].filter((c) => matchesMood(c, mood));
  const constRaw = CONSTELLATIONS.filter((c) => matchesMood(c, mood));
  const wordRaw = WORD_SPOTLIGHTS.filter((c) => matchesMood(c, mood));
  const structRaw = STRUCTURES.filter((c) => matchesMood(c, mood));
  const timeRaw = TIMELINES.filter((c) => matchesMood(c, mood));

  const maybeShuffle = <T,>(arr: T[], salt: number): T[] => {
    if (shuffleSeed <= 0 || arr.length <= 2) return [...arr];
    return seededShuffle(arr, shuffleSeed + salt * 7919);
  };

  // On initial default order (seed 0), preserve flagship opening gems then gently vary the deep catalog
  const artPool = maybeShuffle(artRaw, 1);
  const constPool =
    shuffleSeed === 0 && constRaw.length > 18
      ? [...constRaw.slice(0, 18), ...seededShuffle(constRaw.slice(18), 42)]
      : maybeShuffle(constRaw, 2);
  const wordPool =
    shuffleSeed === 0 && wordRaw.length > 18
      ? [...wordRaw.slice(0, 18), ...seededShuffle(wordRaw.slice(18), 84)]
      : maybeShuffle(wordRaw, 3);
  const structPool = maybeShuffle(structRaw, 4);
  const timePool = maybeShuffle(timeRaw, 5);

  const diagramPool: ContentCardData[] = [];
  const maxD = Math.max(structPool.length, timePool.length);
  for (let i = 0; i < maxD; i++) {
    if (structPool[i]) diagramPool.push(structPool[i]);
    if (timePool[i]) diagramPool.push(timePool[i]);
  }

  const pools: Record<string, ContentCardData[]> = {
    art: [...artPool],
    const: [...constPool],
    word: [...wordPool],
    diagram: [...diagramPool],
  };

  // Balanced rhythm across 500+ cards so art, constellations, words & diagrams stay lively
  const slotOrder: Array<keyof typeof pools> = [
    'art',
    'const',
    'word',
    'art',
    'diagram',
    'const',
    'word',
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
      const lastType = ordered[ordered.length - 1]?.type;
      const fallbackKey =
        (Object.keys(pools) as Array<keyof typeof pools>).find(
          (k) => pools[k].length > 0 && pools[k][0].type !== lastType,
        ) ??
        (Object.keys(pools) as Array<keyof typeof pools>).find(
          (k) => pools[k].length > 0,
        );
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

/**
 * Generates an endless batch of fresh procedural Constellations mined live from
 * the 30,972 connected verses of xrefGraph.json whenever the user reaches the end
 * of the bundled 500+ card feed!
 */
export function generateEndlessConstellationBatch(
  existingIds: Set<string>,
  mood: MoodFilter,
  batchSize = 18,
  seed = Date.now(),
): ConstellationCardData[] {
  const results: ConstellationCardData[] = [];
  const moodTag: MoodTag = mood === 'All' ? 'Wonder' : mood;
  let cursor = Math.abs(seed) % TOTAL_KJV_VERSES;
  const stride = 197; // coprime stride across all 31,102 verses for whole-Bible variety

  for (let attempts = 0; attempts < 2200 && results.length < batchSize; attempts++) {
    cursor = (cursor + stride) % TOTAL_KJV_VERSES;
    const neighbors = XREF_GRAPH[cursor];
    if (!neighbors || neighbors.length < 5) continue;
    const refTuple = ordinalToVerse(cursor);
    if (!refTuple) continue;
    const [b, c, v] = refTuple;
    const id = `const-live-${b}-${c}-${v}`;
    if (existingIds.has(id) || existingIds.has(`const-auto-${b}-${c}-${v}`)) continue;
    const plain = getVersePlainText(b, c, v);
    if (plain.length < 48 || plain.length > 205) continue;
    if (/begat|cubits|shekels|hundred and/i.test(plain)) continue;

    existingIds.add(id);
    results.push(createProceduralConstellationForVerse(b, c, v, [moodTag, 'Wisdom']));
  }

  return results;
}
