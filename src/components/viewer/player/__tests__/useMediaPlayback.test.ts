import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useMediaPlayback } from '@/components/viewer/player/useMediaPlayback';

describe('useMediaPlayback', () => {
  it('tracks media element events and invokes playback controls', () => {
    const media = document.createElement('video');
    let pausedValue = true;
    let durationValue = 120;
    let currentTimeValue = 0;
    let volumeValue = 1;
    let mutedValue = false;

    Object.defineProperty(media, 'paused', {
      configurable: true,
      get: () => pausedValue,
    });
    Object.defineProperty(media, 'duration', {
      configurable: true,
      get: () => durationValue,
    });
    Object.defineProperty(media, 'currentTime', {
      configurable: true,
      get: () => currentTimeValue,
      set: (v: number) => {
        currentTimeValue = v;
      },
    });
    Object.defineProperty(media, 'volume', {
      configurable: true,
      get: () => volumeValue,
      set: (v: number) => {
        volumeValue = v;
      },
    });
    Object.defineProperty(media, 'muted', {
      configurable: true,
      get: () => mutedValue,
      set: (v: boolean) => {
        mutedValue = v;
      },
    });
    Object.defineProperty(media, 'buffered', {
      configurable: true,
      get: () => ({
        length: 1,
        start: () => 0,
        end: () => 45,
      }),
    });

    const playSpy = vi.spyOn(media, 'play').mockImplementation(async () => {
      pausedValue = false;
      media.dispatchEvent(new Event('play'));
    });
    const pauseSpy = vi.spyOn(media, 'pause').mockImplementation(() => {
      pausedValue = true;
      media.dispatchEvent(new Event('pause'));
    });

    const ref = { current: media };
    const { result } = renderHook(() => useMediaPlayback(ref));

    act(() => {
      media.dispatchEvent(new Event('loadedmetadata'));
      media.dispatchEvent(new Event('progress'));
    });
    expect(result.current.duration).toBe(120);
    expect(result.current.buffered).toBe(45);
    expect(result.current.playing).toBe(false);

    act(() => {
      result.current.togglePlay();
    });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(result.current.playing).toBe(true);

    act(() => {
      result.current.togglePlay();
    });
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    expect(result.current.playing).toBe(false);

    act(() => {
      currentTimeValue = 30;
      media.dispatchEvent(new Event('timeupdate'));
    });
    expect(result.current.currentTime).toBe(30);

    act(() => {
      result.current.seek(75);
    });
    expect(currentTimeValue).toBe(75);
    expect(result.current.currentTime).toBe(75);

    act(() => {
      result.current.seekBy(-10);
    });
    expect(currentTimeValue).toBe(65);

    act(() => {
      result.current.setVolume(0.4);
    });
    expect(volumeValue).toBe(0.4);
    expect(result.current.volume).toBe(0.4);

    act(() => {
      result.current.toggleMute();
    });
    expect(mutedValue).toBe(true);
    expect(result.current.muted).toBe(true);

    act(() => {
      durationValue = 180;
      media.dispatchEvent(new Event('durationchange'));
      media.dispatchEvent(new Event('ended'));
    });
    expect(result.current.duration).toBe(180);
    expect(result.current.playing).toBe(false);

    act(() => {
      media.dispatchEvent(new Event('error'));
    });
    expect(result.current.hasError).toBe(true);
  });
});
