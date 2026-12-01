import { formatVerseRef, getVersePlainText, getVerseRawText } from '../data/bibleStore';
import { MOOD_ACCENT } from '../theme/tokens';
import type { ArtPlateCardData, MoodFilter, MoodTag } from '../types/selah';

const MET_BASE = 'https://collectionapi.metmuseum.org/public/collection/v1';

interface MetSearchResponse {
  total: number;
  objectIDs: number[] | null;
}

interface MetObjectResponse {
  objectID: number;
  isPublicDomain: boolean;
  primaryImageSmall: string;
  primaryImage: string;
  title: string;
  artistDisplayName: string;
  objectDate: string;
  medium: string;
  department: string;
  objectURL: string;
}

const MOOD_QUERY_MAP: Record<
  MoodFilter,
  {
    query: string;
    mood: MoodTag;
    verses: Array<[number, number, number]>;
  }
> = {
  All: {
    query: 'biblical painting angel psalm',
    mood: 'Wonder',
    verses: [
      [19, 19, 1],
      [19, 104, 24],
      [43, 1, 5],
      [23, 6, 3],
    ],
  },
  Wonder: {
    query: 'transfiguration annunciation angels painting',
    mood: 'Wonder',
    verses: [
      [19, 8, 3],
      [23, 6, 3],
      [43, 1, 14],
    ],
  },
  Peace: {
    query: 'shepherd pastoral rest landscape painting',
    mood: 'Peace',
    verses: [
      [19, 23, 2],
      [19, 46, 10],
      [40, 11, 28],
    ],
  },
  Lament: {
    query: 'lamentation jeremiah wilderness painting',
    mood: 'Lament',
    verses: [
      [25, 3, 22],
      [19, 42, 11],
      [19, 34, 18],
    ],
  },
  Wisdom: {
    query: 'illuminated manuscript psalter bible',
    mood: 'Wisdom',
    verses: [
      [20, 3, 5],
      [21, 3, 11],
      [18, 28, 12],
    ],
  },
  Parables: {
    query: 'prodigal son samaritan sower painting',
    mood: 'Parables',
    verses: [
      [42, 15, 20],
      [42, 10, 33],
      [40, 13, 44],
    ],
  },
  Creation: {
    query: 'creation garden eden stars painting',
    mood: 'Creation',
    verses: [
      [1, 1, 1],
      [1, 1, 3],
      [19, 104, 24],
    ],
  },
  'Prophetic Imagery': {
    query: 'apocalypse prophet vision engraving',
    mood: 'Prophetic Imagery',
    verses: [
      [23, 60, 1],
      [66, 21, 1],
      [26, 37, 5],
    ],
  },
};

/**
 * Fetches 3 fresh CC0 public-domain sacred artworks from The Metropolitan Museum of Art
 * Open Access API and pairs them with KJV Scripture from the local offline dataset.
 */
export async function discoverMetMuseumArt(
  mood: MoodFilter,
  existingIds: Set<string>,
): Promise<ArtPlateCardData[]> {
  const cfg = MOOD_QUERY_MAP[mood] ?? MOOD_QUERY_MAP.All;
  const searchUrl = `${MET_BASE}/search?hasImages=true&isPublicDomain=true&q=${encodeURIComponent(
    cfg.query,
  )}`;

  const searchRes = await fetch(searchUrl);
  if (!searchRes.ok) {
    throw new Error(`Met Museum API returned ${searchRes.status}`);
  }
  const searchData: MetSearchResponse = await searchRes.json();
  const ids = (searchData.objectIDs ?? []).filter(
    (id) => !existingIds.has(`met-${id}`),
  );
  if (ids.length === 0) {
    return [];
  }

  // Pick a varied slice of candidate object IDs
  const startOffset = Math.floor(Math.random() * Math.min(25, Math.max(1, ids.length - 8)));
  const candidates = ids.slice(startOffset, startOffset + 10);

  const plates: ArtPlateCardData[] = [];
  for (let i = 0; i < candidates.length && plates.length < 3; i++) {
    try {
      const objRes = await fetch(`${MET_BASE}/objects/${candidates[i]}`);
      if (!objRes.ok) continue;
      const obj: MetObjectResponse = await objRes.json();
      if (!obj.isPublicDomain || !obj.primaryImageSmall) continue;

      const [book, chapter, verse] = cfg.verses[plates.length % cfg.verses.length];
      const rawText = getVerseRawText(book, chapter, verse);
      const text = getVersePlainText(book, chapter, verse);
      const ref = formatVerseRef(book, chapter, verse);

      plates.push({
        id: `met-${obj.objectID}`,
        type: 'art',
        title: obj.title || 'Sacred Study',
        artist: obj.artistDisplayName || 'Unknown Master',
        year: obj.objectDate || 'Historic Collection',
        medium: obj.medium || 'Fine Art',
        collection: `The Metropolitan Museum of Art · ${obj.department || 'Open Access'}`,
        license: 'CC0 Public Domain (Met Open Access)',
        sourceUrl: obj.objectURL || 'https://www.metmuseum.org/',
        book,
        chapter,
        verse,
        ref,
        rawText,
        text,
        moods: [cfg.mood, 'Wonder'],
        accent: MOOD_ACCENT[cfg.mood],
        note: 'Discovered live from The Metropolitan Museum of Art Open Access collection and paired with KJV Scripture.',
        remoteUri: obj.primaryImageSmall,
      });
    } catch {
      // Skip individual failed object fetches
    }
  }

  return plates;
}
