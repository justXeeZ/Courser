import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MediaControlBar } from '@/components/viewer/player/MediaControlBar';
import { useMediaPlayback } from '@/components/viewer/player/useMediaPlayback';

function ControlBarHarness({
  kind,
  playbackRate = 1,
  onPlaybackRateChange = vi.fn(),
  onToggleFullscreen = vi.fn(),
  mediaEl,
}: {
  kind: 'video' | 'audio';
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  onToggleFullscreen?: () => void;
  mediaEl: HTMLMediaElement;
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(mediaEl);
  const playback = useMediaPlayback(mediaRef);
  return (
    <MediaControlBar
      kind={kind}
      playback={playback}
      playbackRate={playbackRate}
      onPlaybackRateChange={onPlaybackRateChange}
      onToggleFullscreen={onToggleFullscreen}
    />
  );
}

describe('MediaControlBar', () => {
  it('controls play/pause, seek, speed menu, and hides fullscreen for audio', () => {
    const media = document.createElement('video');
    let paused = true;
    let currentTime = 0;

    Object.defineProperty(media, 'paused', { configurable: true, get: () => paused });
    Object.defineProperty(media, 'duration', { configurable: true, get: () => 200 });
    Object.defineProperty(media, 'currentTime', {
      configurable: true,
      get: () => currentTime,
      set: (v: number) => {
        currentTime = v;
      },
    });

    const playSpy = vi.spyOn(media, 'play').mockImplementation(async () => {
      paused = false;
      media.dispatchEvent(new Event('play'));
    });
    const pauseSpy = vi.spyOn(media, 'pause').mockImplementation(() => {
      paused = true;
      media.dispatchEvent(new Event('pause'));
    });

    const onRateChange = vi.fn();
    const { rerender } = render(
      <ControlBarHarness
        kind="video"
        mediaEl={media}
        onPlaybackRateChange={onRateChange}
      />
    );
    fireEvent(media, new Event('loadedmetadata'));

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(playSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(pauseSpy).toHaveBeenCalledTimes(1);

    const seekInput = screen.getByRole('slider', { name: 'Seek' });
    fireEvent.change(seekInput, { target: { value: '65' } });
    expect(currentTime).toBe(65);

    fireEvent.click(screen.getByRole('button', { name: /Playback speed/i }));
    const option15 = screen.getByRole('menuitemradio', { name: '1.5x' });
    fireEvent.click(option15);
    expect(onRateChange).toHaveBeenCalledWith(1.5);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Enter fullscreen' })).toBeInTheDocument();

    rerender(
      <ControlBarHarness
        kind="audio"
        mediaEl={media}
        onPlaybackRateChange={onRateChange}
      />
    );
    expect(screen.queryByRole('button', { name: /fullscreen/i })).not.toBeInTheDocument();
  });
});
