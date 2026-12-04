import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VideoPlayerView } from '@/components/viewer/player/VideoPlayerView';

function VideoPlayerHarness({ onDownload = vi.fn() }: { onDownload?: () => void }) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  return (
    <VideoPlayerView
      srcUrl="blob:video-1"
      label="audio-only.mp4"
      mediaRef={mediaRef}
      playbackRate={1}
      onPlaybackRateChange={vi.fn()}
      isFullscreen={false}
      onToggleFullscreen={vi.fn()}
      fileName="audio-only.mp4"
      mimeType="video/mp4"
      sizeBytes={2048}
      onDownload={onDownload}
    />
  );
}

describe('VideoPlayerView', () => {
  it('switches to AudioPlayerView when loadedmetadata reports videoWidth === 0', () => {
    render(<VideoPlayerHarness />);
    const video = document.querySelector('video');
    expect(video).not.toBeNull();

    Object.defineProperty(video!, 'videoWidth', { configurable: true, value: 0 });
    fireEvent(video!, new Event('loadedmetadata'));

    expect(document.querySelector('audio')).not.toBeNull();
    expect(document.querySelector('video')).toBeNull();
    expect(screen.getByText('audio-only.mp4')).toBeInTheDocument();
  });

  it('renders UnsupportedFileCard with playback error message on media error', () => {
    const onDownload = vi.fn();
    render(<VideoPlayerHarness onDownload={onDownload} />);
    const video = document.querySelector('video');
    expect(video).not.toBeNull();

    fireEvent(video!, new Event('error'));
    expect(
      screen.getByText(
        "Your browser can't play this file format. Download it to play it in another app."
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
