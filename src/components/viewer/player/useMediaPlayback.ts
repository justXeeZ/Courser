import { useCallback, useEffect, useState, type RefObject } from 'react';

export interface MediaPlaybackState {
  playing: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  muted: boolean;
  hasError: boolean;
  togglePlay: () => void;
  seek: (time: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
}

function readBufferedEnd(el: HTMLMediaElement): number {
  const ranges = el.buffered;
  if (!ranges || ranges.length === 0) return 0;
  try {
    const end = ranges.end(ranges.length - 1);
    return Number.isFinite(end) && end >= 0 ? end : 0;
  } catch {
    return 0;
  }
}

export function useMediaPlayback(
  mediaRef: RefObject<HTMLMediaElement | null>
): MediaPlaybackState {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolumeState] = useState(1);
  const [muted, setMuted] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;

    const onPlay = () => {
      setPlaying(true);
      setHasError(false);
    };
    const onPause = () => {
      setPlaying(false);
    };
    const onEnded = () => {
      setPlaying(false);
    };
    const onTimeUpdate = () => {
      setCurrentTime(Number.isFinite(el.currentTime) && el.currentTime >= 0 ? el.currentTime : 0);
    };
    const onDurationChange = () => {
      setDuration(Number.isFinite(el.duration) && el.duration >= 0 ? el.duration : 0);
    };
    const onLoadedMetadata = () => {
      setDuration(Number.isFinite(el.duration) && el.duration >= 0 ? el.duration : 0);
      setCurrentTime(Number.isFinite(el.currentTime) && el.currentTime >= 0 ? el.currentTime : 0);
      setVolumeState(Number.isFinite(el.volume) ? Math.max(0, Math.min(1, el.volume)) : 1);
      setMuted(Boolean(el.muted));
      setBuffered(readBufferedEnd(el));
      setPlaying(!el.paused && !el.ended);
      setHasError(false);
    };
    const onProgress = () => {
      setBuffered(readBufferedEnd(el));
    };
    const onVolumeChange = () => {
      setVolumeState(Number.isFinite(el.volume) ? Math.max(0, Math.min(1, el.volume)) : 1);
      setMuted(Boolean(el.muted));
    };
    const onError = () => {
      setHasError(true);
      setPlaying(false);
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('durationchange', onDurationChange);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('progress', onProgress);
    el.addEventListener('volumechange', onVolumeChange);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('durationchange', onDurationChange);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('progress', onProgress);
      el.removeEventListener('volumechange', onVolumeChange);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [mediaRef]);

  const togglePlay = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      Promise.resolve(el.play()).catch(() => {});
    } else {
      el.pause();
    }
  }, [mediaRef]);

  const seek = useCallback(
    (time: number) => {
      const el = mediaRef.current;
      if (!el) return;
      const max = Number.isFinite(el.duration) && el.duration >= 0 ? el.duration : Infinity;
      const clamped = Math.max(0, Math.min(max, time));
      el.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [mediaRef]
  );

  const seekBy = useCallback(
    (delta: number) => {
      const el = mediaRef.current;
      if (!el) return;
      const max = Number.isFinite(el.duration) && el.duration >= 0 ? el.duration : Infinity;
      const base = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      const clamped = Math.max(0, Math.min(max, base + delta));
      el.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [mediaRef]
  );

  const setVolume = useCallback(
    (nextVolume: number) => {
      const el = mediaRef.current;
      const clamped = Math.max(0, Math.min(1, nextVolume));
      if (el) {
        el.volume = clamped;
        if (clamped > 0 && el.muted) {
          el.muted = false;
        }
      }
      setVolumeState(clamped);
      if (clamped > 0) {
        setMuted(false);
      }
    },
    [mediaRef]
  );

  const toggleMute = useCallback(() => {
    const el = mediaRef.current;
    if (!el) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setMuted(nextMuted);
  }, [mediaRef]);

  return {
    playing,
    currentTime,
    duration,
    buffered,
    volume,
    muted,
    hasError,
    togglePlay,
    seek,
    seekBy,
    setVolume,
    toggleMute,
  };
}
