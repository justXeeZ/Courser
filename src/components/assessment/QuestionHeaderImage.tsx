import { useEffect, useState } from 'react';
import { getFile } from '@/lib/fileStore';
import { isSafeHttpUrl } from '@/lib/materialValidation';
import type { StoredFileRef } from '@/types/course';

export interface QuestionHeaderImageProps {
  imageFile?: StoredFileRef;
  imageUrl?: string;
  maxHeightClass?: string;
  altFallback?: string;
  loadingText?: string;
}

export function QuestionHeaderImage({
  imageFile,
  imageUrl,
  maxHeightClass = 'max-h-64',
  altFallback = 'Question illustration',
  loadingText = 'Loading image...',
}: QuestionHeaderImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    if (!imageFile?.id) {
      setObjectUrl(null);
      setMissing(false);
      return;
    }

    setObjectUrl(null);
    setMissing(false);

    getFile(imageFile.id)
      .then((record) => {
        if (cancelled) return;
        if (!record) {
          setMissing(true);
          return;
        }
        createdUrl = URL.createObjectURL(record.blob);
        if (cancelled) {
          URL.revokeObjectURL(createdUrl);
          createdUrl = null;
          return;
        }
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setMissing(true);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
        createdUrl = null;
      }
    };
  }, [imageFile?.id]);

  if (imageFile) {
    if (!imageFile.id || missing) {
      return (
        <p className="text-xs text-[var(--status-warning-text)]">
          Image &ldquo;{imageFile.name}&rdquo; unavailable in local storage.
        </p>
      );
    }
    if (!objectUrl) {
      return <p className="text-xs text-[var(--text-muted)]">{loadingText}</p>;
    }
    return (
      <img
        src={objectUrl}
        alt={imageFile.name}
        className={`${maxHeightClass} rounded-lg border border-[var(--border-subtle)] object-contain`.trim()}
      />
    );
  }

  if (imageUrl && isSafeHttpUrl(imageUrl)) {
    return (
      <img
        src={imageUrl.trim()}
        alt={altFallback}
        referrerPolicy="no-referrer"
        className={`${maxHeightClass} rounded-lg border border-[var(--border-subtle)] object-contain`.trim()}
      />
    );
  }

  return null;
}
