import { useEffect, useMemo } from 'react';
import { getOrderedCourseItems, type CourseItem } from '@/lib/courseItems';
import type { CourseTree, LessonStatus } from '@/types/course';

interface UseDrawerNavigationOptions {
  course: CourseTree;
  currentId: string;
  onSelectItem?: (itemId: string) => void;
  status?: LessonStatus;
  onChangeStatus?: (status: LessonStatus) => void;
  canChangeStatus?: boolean;
}

/**
 * Shared prev/next spine navigation and keyboard shortcut handler (L/D/S/ArrowLeft/ArrowRight)
 * for CourseItemDrawer.
 */
export function useDrawerNavigation({
  course,
  currentId,
  onSelectItem,
  status,
  onChangeStatus,
  canChangeStatus = false,
}: UseDrawerNavigationOptions): {
  prevItem: CourseItem | undefined;
  nextItem: CourseItem | undefined;
} {
  const { prevItem, nextItem } = useMemo(() => {
    const ordered = getOrderedCourseItems(course);
    const currentIndex = ordered.findIndex((item) => item.id === currentId);
    return {
      prevItem: currentIndex > 0 ? ordered[currentIndex - 1] : undefined,
      nextItem:
        currentIndex >= 0 && currentIndex < ordered.length - 1
          ? ordered[currentIndex + 1]
          : undefined,
    };
  }, [course, currentId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelectorAll('[role="dialog"]').length > 1) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (canChangeStatus && onChangeStatus && status !== undefined) {
        if (e.key === 'l' || e.key === 'L') {
          onChangeStatus(status === 'learning' ? 'todo' : 'learning');
          return;
        }
        if (e.key === 'd' || e.key === 'D') {
          onChangeStatus(status === 'done' ? 'todo' : 'done');
          return;
        }
        if (e.key === 's' || e.key === 'S') {
          onChangeStatus(status === 'skipped' ? 'todo' : 'skipped');
          return;
        }
      }

      if (e.key === 'ArrowLeft' && prevItem && onSelectItem) {
        onSelectItem(prevItem.id);
      } else if (e.key === 'ArrowRight' && nextItem && onSelectItem) {
        onSelectItem(nextItem.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canChangeStatus, status, prevItem, nextItem, onChangeStatus, onSelectItem]);

  return { prevItem, nextItem };
}
