import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import type { SoundscapeId } from '../types/selah';

export interface SoundscapeMeta {
  id: SoundscapeId;
  title: string;
  subtitle: string;
  icon:
    | 'volume-mute-outline'
    | 'musical-notes-outline'
    | 'water-outline'
    | 'sparkles-outline';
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
    subtitle: 'Soft filtered rain over a gentle warm resonance',
    icon: 'water-outline',
  },
  {
    id: 'harp',
    title: 'Harp Stillness',
    subtitle: 'Spacious pentatonic harp overtones',
    icon: 'sparkles-outline',
  },
];

type ActiveTrackId = Exclude<SoundscapeId, 'off'>;

const AUDIO_SOURCES: Record<ActiveTrackId, AudioSource> = {
  cathedral: require('../../assets/audio/cathedral_drone.wav'),
  waters: require('../../assets/audio/still_waters.wav'),
  harp: require('../../assets/audio/harp_stillness.wav'),
};

const PLAYER_OPTIONS = {
  // On native iOS/Android Expo Go, downloadFirst caches the bundled WAV to a local file:// URI
  // so AVPlayer/ExoPlayer never stalls on Metro dev-server HTTP streams.
  downloadFirst: Platform.OS !== 'web',
  keepAudioSessionActive: true,
  updateInterval: 500,
};

export interface AmbientPlaybackState {
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  selectTrack: (nextId: SoundscapeId) => void;
}

export function useAmbientSoundscape(
  activeId: SoundscapeId,
  volume: number,
): AmbientPlaybackState {
  const [error, setError] = useState<string | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  // Dedicated preloaded players per track avoid expo-audio's web `replace()` resolution bug
  // and eliminate iOS AVPlayer source-swap race conditions.
  const cathedralPlayer = useAudioPlayer(AUDIO_SOURCES.cathedral, PLAYER_OPTIONS);
  const watersPlayer = useAudioPlayer(AUDIO_SOURCES.waters, PLAYER_OPTIONS);
  const harpPlayer = useAudioPlayer(AUDIO_SOURCES.harp, PLAYER_OPTIONS);

  const cathedralStatus = useAudioPlayerStatus(cathedralPlayer);
  const watersStatus = useAudioPlayerStatus(watersPlayer);
  const harpStatus = useAudioPlayerStatus(harpPlayer);

  const players = useMemo<Record<ActiveTrackId, AudioPlayer>>(
    () => ({
      cathedral: cathedralPlayer,
      waters: watersPlayer,
      harp: harpPlayer,
    }),
    [cathedralPlayer, watersPlayer, harpPlayer],
  );

  const statuses = useMemo(
    () => ({
      cathedral: cathedralStatus,
      waters: watersStatus,
      harp: harpStatus,
    }),
    [cathedralStatus, watersStatus, harpStatus],
  );

  // Configure native audio session so ambient audio plays even when iOS/Android ringer is silent
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'duckOthers',
      allowsRecording: false,
    }).catch(() => {});
  }, []);

  // Keep loop & volume synced across all players
  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, volume));
    (Object.values(players) as AudioPlayer[]).forEach((p) => {
      try {
        p.loop = true;
        p.muted = false;
        p.volume = clamped;
      } catch {
        // ignore uninitialized native object
      }
    });
  }, [players, volume]);

  // Synchronously starts/stops playback directly inside the user's tap gesture
  // (required for Web autoplay policy and instant native response).
  const selectTrack = useCallback(
    (nextId: SoundscapeId) => {
      setError(null);
      const clamped = Math.max(0, Math.min(1, volumeRef.current));

      (Object.entries(players) as Array<[ActiveTrackId, AudioPlayer]>).forEach(
        ([key, player]) => {
          if (key !== nextId) {
            try {
              player.pause();
            } catch {
              // ignore
            }
          }
        },
      );

      if (nextId === 'off') {
        return;
      }

      if (Platform.OS !== 'web') {
        setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: false,
          interruptionMode: 'duckOthers',
          allowsRecording: false,
        }).catch(() => {});
      }

      const target = players[nextId];
      try {
        target.loop = true;
        target.muted = false;
        target.volume = clamped;
        target.play();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to start ambient audio.',
        );
      }
    },
    [players],
  );

  // If the user selected a track on native while downloadFirst was still finishing,
  // auto-start playback as soon as the player finishes loading.
  const activeStatus = activeId === 'off' ? null : statuses[activeId];

  useEffect(() => {
    if (activeId === 'off' || !activeStatus) return;

    if (activeStatus.isLoaded && !activeStatus.playing) {
      const target = players[activeId];
      try {
        target.loop = true;
        target.muted = false;
        target.volume = Math.max(0, Math.min(1, volumeRef.current));
        target.play();
      } catch {
        // handled via status or retry
      }
    }
  }, [activeId, activeStatus?.isLoaded, players]);

  // Surface any web/native player error gently
  useEffect(() => {
    const statusErr = (activeStatus as { error?: string | null } | null)?.error;
    if (statusErr) {
      setError(statusErr);
    }
  }, [activeStatus]);

  return {
    isPlaying: activeId !== 'off' && Boolean(activeStatus?.playing),
    isLoading: activeId !== 'off' && !activeStatus?.isLoaded,
    error,
    selectTrack,
  };
}
