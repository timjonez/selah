import { useEffect, useRef } from 'react';
import { setAudioModeAsync, useAudioPlayer, type AudioSource } from 'expo-audio';
import type { SoundscapeId } from '../types/selah';

export interface SoundscapeMeta {
  id: SoundscapeId;
  title: string;
  subtitle: string;
  icon: 'volume-mute-outline' | 'musical-notes-outline' | 'water-outline' | 'sparkles-outline';
}

export const SOUNDSCAPES: SoundscapeMeta[] = [
  {
    id: 'off',
    title: 'Silence (Muted)',
    subtitle: 'Default quiet reading mode',
    icon: 'volume-mute-outline',
  },
  {
    id: 'cathedral',
    title: 'Cathedral Drone',
    subtitle: 'Warm open-fifth D-major pad with slow harmonic bloom',
    icon: 'musical-notes-outline',
  },
  {
    id: 'waters',
    title: 'Still Waters',
    subtitle: 'Soft filtered rain over a gentle low resonance',
    icon: 'water-outline',
  },
  {
    id: 'harp',
    title: 'Harp Stillness',
    subtitle: 'Spacious pentatonic harp overtones',
    icon: 'sparkles-outline',
  },
];

const AUDIO_SOURCES: Record<Exclude<SoundscapeId, 'off'>, AudioSource> = {
  cathedral: require('../../assets/audio/cathedral_drone.wav'),
  waters: require('../../assets/audio/still_waters.wav'),
  harp: require('../../assets/audio/harp_stillness.wav'),
};

export function useAmbientSoundscape(activeId: SoundscapeId, volume: number) {
  const player = useAudioPlayer(null);
  const loadedIdRef = useRef<SoundscapeId>('off');

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      player.loop = true;
      player.volume = Math.max(0, Math.min(1, volume));
    } catch {
      // ignore if audio not initialized on platform
    }
  }, [player, volume]);

  useEffect(() => {
    try {
      if (activeId === 'off') {
        if (player.playing) {
          player.pause();
        }
        return;
      }

      if (loadedIdRef.current !== activeId) {
        player.replace(AUDIO_SOURCES[activeId]);
        loadedIdRef.current = activeId;
      }
      player.loop = true;
      player.volume = Math.max(0, Math.min(1, volume));
      player.play();
    } catch {
      // Graceful fallback if browser autoplay blocks until next click
    }
  }, [activeId, player, volume]);
}
