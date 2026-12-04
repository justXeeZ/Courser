import { useRef } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlayerView } from '@/components/viewer/player/AudioPlayerView';

function AudioPlayerHarness() {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  return (
    <AudioPlayerView
      srcUrl="blob:audio-1"
      label="lecture.m4a"
      mediaRef={mediaRef}
      playbackRate={1}
      onPlaybackRateChange={vi.fn()}
      fileName="lecture.m4a"
      mimeType="audio/mp4"
      sizeBytes={1024}
      onDownload={vi.fn()}
    />
  );
}

describe('AudioPlayerView & AudioVisualizer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates MediaElementAudioSourceNode exactly once across multiple play events', () => {
    const createMediaElementSource = vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    }));
    const resume = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);

    class FakeAudioContext {
      destination = {};
      createMediaElementSource = createMediaElementSource;
      createAnalyser = vi.fn(() => ({
        fftSize: 0,
        frequencyBinCount: 64,
        connect: vi.fn(),
        disconnect: vi.fn(),
        getByteFrequencyData: vi.fn(),
      }));
      resume = resume;
      close = close;
    }

    vi.stubGlobal('AudioContext', FakeAudioContext);

    render(<AudioPlayerHarness />);
    const audio = document.querySelector('audio');
    expect(audio).not.toBeNull();

    fireEvent(audio!, new Event('play'));
    fireEvent(audio!, new Event('play'));

    expect(createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(2);
  });

  it('renders and plays without throwing when AudioContext is undefined', () => {
    vi.stubGlobal('AudioContext', undefined);
    render(<AudioPlayerHarness />);
    const audio = document.querySelector('audio');
    expect(audio).not.toBeNull();
    expect(() => {
      fireEvent(audio!, new Event('play'));
    }).not.toThrow();
    expect(document.querySelector('canvas')).not.toBeNull();
  });
});
