export function downloadBlob(
  blob: Blob,
  filename: string,
  revokeDelayMs = 1000
): () => void {
  const url = URL.createObjectURL(blob);
  let revoked = false;
  const revoke = () => {
    if (revoked) return;
    revoked = true;
    URL.revokeObjectURL(url);
  };

  const schedule = typeof window !== 'undefined' ? window.setTimeout : setTimeout;
  const clear = typeof window !== 'undefined' ? window.clearTimeout : clearTimeout;
  const timerId = schedule(revoke, revokeDelayMs);

  if (typeof document !== 'undefined') {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    if (document.body) {
      document.body.appendChild(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
      }
    } else {
      anchor.click();
    }
  }

  return () => {
    clear(timerId);
    revoke();
  };
}
