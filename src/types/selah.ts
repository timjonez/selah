import type { ImageSource } from 'expo-image';

export type ArtImageAsset = number | ImageSource;

export type MoodTag =
  | 'Wonder'
  | 'Peace'
  | 'Lament'
  | 'Wisdom'
  | 'Parables'
  | 'Creation'
  | 'Prophetic Imagery';

export type MoodFilter = 'All' | MoodTag;

export type SoundscapeId = 'off' | 'cathedral' | 'waters' | 'harp';

export type CardType =
  | 'art'
  | 'constellation'
  | 'word'
  | 'structure'
  | 'timeline';

export interface VerseRef {
  book: number; // 1..66
  chapter: number; // 1-indexed
  verse: number; // 1-indexed
}

export interface BookMeta {
  id: number;
  abbrev: string;
  name: string;
  testament: 'OT' | 'NT';
  division: string;
  divisionColor: string;
  chapters: number;
}

export interface ArtPlateCardData {
  id: string;
  type: 'art';
  title: string;
  artist: string;
  year: string;
  medium: string;
  collection: string;
  license: string;
  sourceUrl: string;
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  rawText: string;
  text: string;
  moods: MoodTag[];
  accent: string;
  note: string;
  image?: ArtImageAsset;
  remoteUri?: string;
}

export interface ConstellationNode {
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  bookName: string;
  abbrev: string;
  testament: 'OT' | 'NT';
  division: string;
  divisionColor: string;
  text: string;
  bookDistance: number;
}

export interface ConstellationSeed {
  id: string;
  type: 'constellation';
  book: number;
  chapter: number;
  verse: number;
  title: string;
  subtitle: string;
  insight: string;
  moods: MoodTag[];
  totalXrefs: number;
  bookRibbon: Array<{ bookId: number; count: number }>;
}

export interface ConstellationCardData {
  id: string;
  type: 'constellation';
  title: string;
  subtitle: string;
  insight: string;
  moods: MoodTag[];
  anchor: {
    book: number;
    chapter: number;
    verse: number;
    ref: string;
    bookName: string;
    abbrev: string;
    testament: 'OT' | 'NT';
    division: string;
    divisionColor: string;
    text: string;
    rawText: string;
  };
  totalXrefs: number;
  bookRibbon: Array<{ bookId: number; count: number }>;
  nodes: ConstellationNode[];
}

export interface WordAnchorVerse {
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  rawText: string;
  text: string;
  highlights: Array<[number, number]>;
}

export interface WordSpotlightCardData {
  id: string;
  type: 'word';
  strongs: string;
  language: 'Hebrew' | 'Greek';
  script: string;
  transliteration: string;
  pronunciation: string;
  gloss: string;
  strongsDef: string;
  lexiconSource: string;
  lexiconNote: string;
  reflection: string;
  moods: MoodTag[];
  totalOccurrences: number;
  bookCounts: number[]; // length 66
  anchors: WordAnchorVerse[];
}

export interface StructureTier {
  label: string;
  pair: string | null;
  heading: string;
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  text: string;
  note: string;
}

export interface StructureCardData {
  id: string;
  type: 'structure';
  title: string;
  subtitle: string;
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  pattern: 'chiasm' | 'parallel' | 'steps';
  moods: MoodTag[];
  insight: string;
  tiers: StructureTier[];
}

export interface TimelineWaypoint {
  era: string;
  label: string;
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  testament: 'OT' | 'NT';
  divisionColor: string;
  text: string;
}

export interface TimelineCardData {
  id: string;
  type: 'timeline';
  title: string;
  subtitle: string;
  book: number;
  chapter: number;
  verse: number;
  ref: string;
  moods: MoodTag[];
  insight: string;
  waypoints: TimelineWaypoint[];
}

export type FeedCardData =
  | ArtPlateCardData
  | ConstellationCardData
  | WordSpotlightCardData
  | StructureCardData
  | TimelineCardData;

export type ContentCardData = FeedCardData;

export interface StrongsEntry {
  code: string;
  lang: 'Hebrew' | 'Greek';
  script: string;
  lemma: string;
  pronunciation: string;
  def: string;
  lex: string;
}

export interface VerseWordSpan {
  s: number;
  e: number;
  w: string;
  c: string;
}

export interface VerseStudyRecord {
  words: VerseWordSpan[];
  xrefs?: Array<[number, number, number]>;
}

export interface VerseStudyPayload {
  strongs: Record<string, StrongsEntry>;
  verses: Record<string, VerseStudyRecord>;
}
