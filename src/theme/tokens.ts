import type { MoodFilter, MoodTag } from '../types/selah';

export const COLORS = {
  // Obsidian Gallery Dark Ground
  bg: '#0F0D0B',
  bgElevated: '#181411',
  surface: '#211C18',
  surfaceSoft: 'rgba(26, 22, 18, 0.84)',
  surfaceGlass: 'rgba(18, 15, 12, 0.72)',

  // Illuminated Parchment (for Reader accents & Parchment Poster frame)
  parchment: '#F5EFE2',
  parchmentDeep: '#E8DEC8',
  parchmentInk: '#201A14',
  parchmentMuted: '#695C4C',

  // Gold & Rubric Accents
  gold: '#D6AE5E',
  goldBright: '#ECCB82',
  goldDim: 'rgba(214, 174, 94, 0.28)',
  goldTint: 'rgba(214, 174, 94, 0.12)',
  rubric: '#B8523A',
  lapis: '#5B84B1',
  sage: '#7FA087',

  // Ink & Borders
  ink: '#F4EDE1',
  inkSoft: '#CFC5B5',
  inkMuted: '#998E7E',
  border: 'rgba(214, 174, 94, 0.18)',
  borderSubtle: 'rgba(244, 237, 225, 0.11)',
  borderStrong: 'rgba(214, 174, 94, 0.42)',
};

export const FONTS = {
  display: 'CormorantGaramond_600SemiBold',
  displayBold: 'CormorantGaramond_700Bold',
  displayItalic: 'CormorantGaramond_500Medium_Italic',
  serif: 'EBGaramond_400Regular',
  serifMedium: 'EBGaramond_500Medium',
  serifSemi: 'EBGaramond_600SemiBold',
  serifItalic: 'EBGaramond_400Regular_Italic',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemi: 'Inter_600SemiBold',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 40,
};

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const MOODS: Array<{
  id: MoodFilter;
  label: string;
  tagline: string;
  accent: string;
}> = [
  {
    id: 'All',
    label: 'Curated Mix',
    tagline: 'Sacred art, constellations, Hebrew/Greek words & poetry',
    accent: '#D6AE5E',
  },
  {
    id: 'Wonder',
    label: 'Wonder',
    tagline: 'Starfields, burning bushes, glory & transfiguration',
    accent: '#E2BE74',
  },
  {
    id: 'Peace',
    label: 'Peace',
    tagline: 'Still waters, shalom, rest & quiet trust',
    accent: '#7FA087',
  },
  {
    id: 'Lament',
    label: 'Lament',
    tagline: 'Honest tears, valleys of shadow & morning mercy',
    accent: '#5B84B1',
  },
  {
    id: 'Wisdom',
    label: 'Wisdom',
    tagline: 'Proverbs, Ecclesiastes, seasons & skilled living',
    accent: '#C49A5E',
  },
  {
    id: 'Parables',
    label: 'Parables',
    tagline: 'Hidden treasure, good shepherds & running fathers',
    accent: '#C97D42',
  },
  {
    id: 'Creation',
    label: 'Creation',
    tagline: 'Primordial light, breath, sea & sacred Sabbath',
    accent: '#6E93A6',
  },
  {
    id: 'Prophetic Imagery',
    label: 'Prophetic Imagery',
    tagline: 'Throne rooms, dry bones & New Jerusalem horizons',
    accent: '#B8523A',
  },
];

export const MOOD_ACCENT: Record<MoodTag, string> = {
  Wonder: '#E2BE74',
  Peace: '#7FA087',
  Lament: '#5B84B1',
  Wisdom: '#C49A5E',
  Parables: '#C97D42',
  Creation: '#6E93A6',
  'Prophetic Imagery': '#B8523A',
};
