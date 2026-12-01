import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ArtPlateCardData, MoodFilter, SoundscapeId } from '../types/selah';

const KEYS = {
  SAVED_IDS: 'selah:saved_ids:v1',
  MOOD: 'selah:mood:v1',
  SOUNDSCAPE: 'selah:soundscape:v1',
  DISCOVERED_ART: 'selah:met_art:v1',
  SESSION_COUNT: 'selah:sessions:v1',
};

export async function loadSavedIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SAVED_IDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveSavedIds(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SAVED_IDS, JSON.stringify(ids));
  } catch {
    // non-fatal persistence failure
  }
}

export async function loadMoodPreference(): Promise<MoodFilter> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.MOOD);
    return (raw as MoodFilter) || 'All';
  } catch {
    return 'All';
  }
}

export async function saveMoodPreference(mood: MoodFilter): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.MOOD, mood);
  } catch {
    // non-fatal
  }
}

export async function loadSoundscapePreference(): Promise<SoundscapeId> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SOUNDSCAPE);
    return (raw as SoundscapeId) || 'off';
  } catch {
    return 'off';
  }
}

export async function saveSoundscapePreference(id: SoundscapeId): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SOUNDSCAPE, id);
  } catch {
    // non-fatal
  }
}

export async function loadDiscoveredArt(): Promise<ArtPlateCardData[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.DISCOVERED_ART);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveDiscoveredArt(plates: ArtPlateCardData[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.DISCOVERED_ART, JSON.stringify(plates.slice(0, 24)));
  } catch {
    // non-fatal
  }
}
