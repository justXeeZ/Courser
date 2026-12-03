import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCourses } from '@/store/useCourseStore';
import { useProgress } from '@/store/useProgressStore';
import { useEditorScrollJump } from '@/hooks/useEditorScrollJump';
import {
  collectAllCourseItemIds,
  deriveChapterId,
  deriveChapterSupplementId,
  deriveCourseSlug,
  deriveLessonId,
  deriveLessonSupplementId,
  deriveSpineChildSupplementId,
  deriveSpineSupplementId,
  pruneCoursePrerequisites,
  rekeyCourseContentIds,
} from '@/lib/courseIds';
import {
  YEAR_VALIDATION_ERROR,
  buildCollapsedChaptersMap,
  buildEditorBreadcrumbs,
  createBlankCourse,
  validateCourseDraft,
  validateYearInput,
} from '@/lib/courseValidation';
import { collectReferencedFileIds, garbageCollectFiles, getEditorTabId, hasActiveEditorLease } from '@/lib/fileStore';
import { layoutCourseTree } from '@/lib/layoutTree';
import type { Chapter, CourseTree, SpineSupplement, SubLesson, Supplement } from '@/types/course';

function scrollFirstErrorIntoView() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[data-field-error="true"]');
      if (!el) return;
      if (typeof el.scrollIntoView === 'function') {
        const reduced =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
      const focusTarget = el.matches('input, select, textarea')
        ? el
        : el.querySelector<HTMLElement>('input, select, textarea');
      if (focusTarget && typeof focusTarget.focus === 'function') {
        try {
          focusTarget.focus({ preventScroll: true });
        } catch {
          focusTarget.focus();
        }
      }
    });
  });
}

function togglePrereqList(current: string[] | undefined, prereqId: string): string[] | undefined {
  const list = current ?? [];
  const next = list.includes(prereqId) ? list.filter((id) => id !== prereqId) : [...list, prereqId];
  return next.length > 0 ? next : undefined;
}

function moveArrayItem<T>(items: T[], index: number, direction: -1 | 1): T[] | null {
  const target = index + direction;
  if (target < 0 || target >= items.length) return null;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function useCourseEditorDraft(slug: string | undefined) {
  const isEditing = Boolean(slug);
  const navigate = useNavigate();
  const { courses, getCourseBySlug, addCourse, updateCourse, deleteCourse } = useCourses();
  const { remapCourseProgress, forgetCourse } = useProgress();
  const existingCourse = slug ? getCourseBySlug(slug) : undefined;

  const [initialCourse] = useState<CourseTree>(() =>
    existingCourse ? structuredClone(existingCourse) : createBlankCourse()
  );
  const [draft, setDraft] = useState<CourseTree>(initialCourse);
  const [baselineDraft, setBaselineDraft] = useState<CourseTree>(initialCourse);
  const [yearInput, setYearInput] = useState<string>(() =>
    existingCourse?.year !== undefined ? String(existingCourse.year) : ''
  );
  const [slugTouched, setSlugTouched] = useState<boolean>(isEditing);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>(() =>
    existingCourse ? buildCollapsedChaptersMap(existingCourse) : {}
  );
  const [expandedLessons, setExpandedLessons] = useState<Record<string, boolean>>(() => {
    if (existingCourse) return {};
    const firstId = createBlankCourse().chapters[0]?.lessons[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });
  const [expandedSupplements, setExpandedSupplements] = useState<Record<string, boolean>>({});
  const [focusedChapterId, setFocusedChapterId] = useState<string | null>(null);
  const [focusedLessonId, setFocusedLessonId] = useState<string | null>(null);
  const [focusedSupplementId, setFocusedSupplementId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storeErrorMsg, setStoreErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [importBanner, setImportBanner] = useState<{ warnings: string[] } | null>(null);

  const prevRouteSlugRef = useRef<string | undefined>(slug);
  const scrollTrigger = useMemo(
    () => ({ chapters: draft.chapters, supplements: draft.supplements, collapsedChapters, expandedLessons, expandedSupplements }),
    [draft.chapters, draft.supplements, collapsedChapters, expandedLessons, expandedSupplements]
  );
  const { scheduleJump } = useEditorScrollJump(activeTab === 'editor', scrollTrigger);

  const updateDraft = useCallback((updater: SetStateAction<CourseTree>) => {
    setStoreErrorMsg(null);
    setDraft(updater);
  }, []);

  useEffect(() => {
    if (prevRouteSlugRef.current === slug) return;
    prevRouteSlugRef.current = slug;
    const targetCourse = slug ? getCourseBySlug(slug) : undefined;
    const nextDraft = targetCourse ? structuredClone(targetCourse) : createBlankCourse();
    setDraft(nextDraft);
    setBaselineDraft(nextDraft);
    setYearInput(nextDraft.year !== undefined ? String(nextDraft.year) : '');
    setSlugTouched(Boolean(slug));
    setCollapsedChapters(buildCollapsedChaptersMap(nextDraft));
    setExpandedLessons({});
    setExpandedSupplements({});
    setFocusedChapterId(null);
    setFocusedLessonId(null);
    setFocusedSupplementId(null);
    setErrorMsg(null);
    setStoreErrorMsg(null);
    setFieldErrors({});
    setImportBanner(null);
  }, [slug, getCourseBySlug]);

  const yearError = validateYearInput(yearInput);
  const otherSlugs = useMemo(
    () => courses.filter((c) => !isEditing || c.slug !== slug).map((c) => c.slug),
    [courses, isEditing, slug]
  );

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  useEffect(() => {
    if (!hasFieldErrors && !errorMsg) return;
    const live = validateCourseDraft(draft, yearError, otherSlugs);
    if (hasFieldErrors) {
      setFieldErrors((prev) => {
        let changed = false;
        const next: Record<string, string> = {};
        for (const [k, prevMsg] of Object.entries(prev)) {
          const cur = live.fieldErrors[k];
          if (cur) {
            next[k] = cur;
            if (cur !== prevMsg) changed = true;
          } else changed = true;
        }
        return changed ? next : prev;
      });
    }
    if (errorMsg) {
      if (errorMsg === 'A course must have at least one chapter.') {
        if (draft.chapters.length > 1) setErrorMsg(null);
        return;
      }
      if (!Object.values(live.fieldErrors).includes(errorMsg)) setErrorMsg(live.firstErrorMsg);
    }
  }, [draft, yearError, hasFieldErrors, errorMsg, otherSlugs]);

  const normalizedPreviewCourse = useMemo(
    () => (activeTab === 'preview' ? rekeyCourseContentIds(draft) : null),
    [activeTab, draft]
  );
  const previewLayout = useMemo(
    () => (normalizedPreviewCourse ? layoutCourseTree(normalizedPreviewCourse) : null),
    [normalizedPreviewCourse]
  );
  const editorBreadcrumbs = useMemo(
    () => buildEditorBreadcrumbs(draft, focusedChapterId, focusedLessonId, focusedSupplementId),
    [draft, focusedChapterId, focusedLessonId, focusedSupplementId]
  );

  const updateFocusContextFromTarget = useCallback((target: EventTarget | null) => {
    if (!(target instanceof Element) || target.closest('[data-testid="editor-sticky-bar"]')) return;
    const supEl = target.closest('[data-edit-supplement]') as HTMLElement | null;
    const lessonEl = target.closest('[data-edit-lesson]') as HTMLElement | null;
    const chapterEl = target.closest('[data-edit-chapter]') as HTMLElement | null;
    if (chapterEl) {
      setFocusedChapterId(chapterEl.dataset.editChapter ?? null);
      setFocusedLessonId(lessonEl?.dataset.editLesson ?? null);
      setFocusedSupplementId(supEl?.dataset.editSupplement ?? null);
    } else if (supEl) {
      setFocusedChapterId(null);
      setFocusedLessonId(null);
      setFocusedSupplementId(supEl.dataset.editSupplement ?? null);
    } else if (target.closest('[data-edit-metadata]')) {
      setFocusedChapterId(null);
      setFocusedLessonId(null);
      setFocusedSupplementId(null);
    }
  }, []);

  const updateMeta = (patch: Partial<CourseTree>) =>
    updateDraft((prev) => {
      const next = { ...prev, ...patch };
      if (!slugTouched && (patch.code !== undefined || patch.title !== undefined)) {
        next.slug = deriveCourseSlug(next.code, next.title);
      }
      return next;
    });

  const handleYearInputChange = (raw: string) => {
    setYearInput(raw);
    const trimmed = raw.trim();
    const parsed = Number(trimmed);
    const isValid = Boolean(trimmed) && Number.isInteger(parsed) && parsed >= 1 && parsed <= 10;
    updateMeta({ year: isValid ? parsed : undefined });
    if (!trimmed || isValid) {
      if (errorMsg?.includes(YEAR_VALIDATION_ERROR)) setErrorMsg(null);
      if (fieldErrors.year) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next.year;
          return next;
        });
      }
    }
  };

  const updateChapter = (chapterIdx: number, updater: (ch: Chapter) => Chapter) =>
    updateDraft((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch, idx) => (idx === chapterIdx ? updater(ch) : ch)),
    }));

  const updateLesson = (cIdx: number, lIdx: number, updater: (l: SubLesson) => SubLesson) =>
    updateChapter(cIdx, (ch) => ({
      ...ch,
      lessons: ch.lessons.map((l, idx) => (idx === lIdx ? updater(l) : l)),
    }));

  const updateSpineSupplement = (supIdx: number, updater: (node: SpineSupplement) => SpineSupplement) =>
    updateDraft((prev) => ({
      ...prev,
      supplements: (prev.supplements ?? []).map((n, idx) => (idx === supIdx ? updater(n) : n)),
    }));

  const addChapter = () => {
    const nextOrder = draft.chapters.length + 1;
    const ids = collectAllCourseItemIds(draft);
    const chTitle = `${nextOrder}. New Chapter`;
    const newChapterId = deriveChapterId(draft.code, nextOrder, chTitle, ids);
    const newLessonId = deriveLessonId(draft.code, nextOrder, 1, `Topic ${nextOrder}.1`, ids);
    scheduleJump({ kind: 'chapter', id: newChapterId });
    updateDraft((prev) => ({
      ...prev,
      chapters: [
        ...prev.chapters,
        {
          id: newChapterId,
          order: nextOrder,
          title: chTitle,
          weekRange: undefined,
          description: 'Chapter overview.',
          lessons: [{ id: newLessonId, title: `Topic ${nextOrder}.1`, summary: 'Sub-lesson overview.', resources: [] }],
        },
      ],
    }));
    setCollapsedChapters((prev) => ({ ...prev, [newChapterId]: false }));
    setExpandedLessons((exp) => ({ ...exp, [newLessonId]: true }));
    setFocusedChapterId(newChapterId);
    setFocusedLessonId(newLessonId);
    setFocusedSupplementId(null);
  };

  const moveChapter = (chapterIdx: number, direction: -1 | 1) =>
    updateDraft((prev) => {
      const next = moveArrayItem(prev.chapters, chapterIdx, direction);
      return next ? { ...prev, chapters: next.map((ch, idx) => ({ ...ch, order: idx + 1 })) } : prev;
    });

  const performRemoveChapter = (chapterIdx: number) =>
    updateDraft((prev) => {
      if (prev.chapters.length <= 1) return prev;
      const target = prev.chapters[chapterIdx];
      if (!target) return prev;
      const removed = new Set<string>([
        target.id,
        ...(target.supplements ?? []).map((s) => s.id),
        ...target.lessons.flatMap((l) => [l.id, ...(l.supplements ?? []).map((s) => s.id)]),
      ]);
      const removedOrder = chapterIdx + 1;
      const remaining = prev.chapters.filter((_, idx) => idx !== chapterIdx).map((ch, idx) => ({ ...ch, order: idx + 1 }));
      const adjustedSupplements = prev.supplements?.map((s) => {
        const nextAfter =
          s.afterChapterOrder >= removedOrder
            ? Math.max(0, s.afterChapterOrder - 1)
            : s.afterChapterOrder;
        return {
          ...s,
          afterChapterOrder: Math.min(nextAfter, remaining.length),
        };
      });
      return pruneCoursePrerequisites(
        {
          ...prev,
          chapters: remaining,
          ...(adjustedSupplements ? { supplements: adjustedSupplements } : {}),
        },
        removed
      );
    });

  const addLesson = (chapterIdx: number) => {
    const ch = draft.chapters[chapterIdx];
    if (!ch) return;
    const nextNum = ch.lessons.length + 1;
    const title = `New Sub-Lesson ${nextNum}`;
    const newId = deriveLessonId(draft.code, chapterIdx + 1, nextNum, title, collectAllCourseItemIds(draft));
    setCollapsedChapters((col) => ({ ...col, [ch.id]: false }));
    setExpandedLessons((exp) => ({ ...exp, [newId]: true }));
    updateChapter(chapterIdx, (c) => ({
      ...c,
      lessons: [...c.lessons, { id: newId, title, summary: 'Brief summary of what students will learn.', resources: [] }],
    }));
  };

  const moveLesson = (cIdx: number, lIdx: number, direction: -1 | 1) =>
    updateChapter(cIdx, (ch) => {
      const next = moveArrayItem(ch.lessons, lIdx, direction);
      return next ? { ...ch, lessons: next } : ch;
    });

  const performRemoveLesson = (cIdx: number, lIdx: number) =>
    updateDraft((prev) => {
      const target = prev.chapters[cIdx]?.lessons[lIdx];
      if (!target) return prev;
      const removed = new Set<string>([target.id, ...(target.supplements ?? []).map((s) => s.id)]);
      const nextChapters = prev.chapters.map((ch, idx) =>
        idx === cIdx ? { ...ch, lessons: ch.lessons.filter((_, j) => j !== lIdx) } : ch
      );
      return pruneCoursePrerequisites({ ...prev, chapters: nextChapters }, removed);
    });

  const addChapterSupplement = (cIdx: number) => {
    const ch = draft.chapters[cIdx];
    if (!ch) return;
    const nextNum = (ch.supplements?.length ?? 0) + 1;
    const title = `Child Supplement ${nextNum}`;
    const newId = deriveChapterSupplementId(draft.code, cIdx + 1, nextNum, title, collectAllCourseItemIds(draft));
    setCollapsedChapters((prev) => ({ ...prev, [ch.id]: false }));
    setExpandedSupplements((prev) => ({ ...prev, [newId]: true }));
    updateChapter(cIdx, (c) => ({ ...c, supplements: [...(c.supplements ?? []), { id: newId, title, summary: 'Supplement overview.', resources: [] }] }));
  };

  const removeChapterSupplement = (cIdx: number, supIdx: number) =>
    updateDraft((prev) => {
      const target = prev.chapters[cIdx]?.supplements?.[supIdx];
      if (!target) return prev;
      const nextChapters = prev.chapters.map((ch, idx) => {
        if (idx !== cIdx) return ch;
        const next = (ch.supplements ?? []).filter((_, j) => j !== supIdx);
        return { ...ch, supplements: next.length > 0 ? next : undefined };
      });
      return pruneCoursePrerequisites({ ...prev, chapters: nextChapters }, new Set([target.id]));
    });

  const addLessonSupplement = (cIdx: number, lIdx: number) => {
    const ch = draft.chapters[cIdx];
    const lesson = ch?.lessons[lIdx];
    if (!ch || !lesson) return;
    const nextNum = (lesson.supplements?.length ?? 0) + 1;
    const title = `Child Supplement ${nextNum}`;
    const newId = deriveLessonSupplementId(draft.code, cIdx + 1, lIdx + 1, nextNum, title, collectAllCourseItemIds(draft));
    setCollapsedChapters((prev) => ({ ...prev, [ch.id]: false }));
    setExpandedLessons((prev) => ({ ...prev, [lesson.id]: true }));
    setExpandedSupplements((prev) => ({ ...prev, [newId]: true }));
    updateLesson(cIdx, lIdx, (l) => ({
      ...l,
      supplements: [...(l.supplements ?? []), { id: newId, title, summary: 'Child supplement overview.', resources: [] }],
    }));
  };

  const removeLessonSupplement = (cIdx: number, lIdx: number, supIdx: number) =>
    updateDraft((prev) => {
      const target = prev.chapters[cIdx]?.lessons[lIdx]?.supplements?.[supIdx];
      if (!target) return prev;
      const nextChapters = prev.chapters.map((ch, idx) =>
        idx !== cIdx
          ? ch
          : {
              ...ch,
              lessons: ch.lessons.map((l, j) => {
                if (j !== lIdx) return l;
                const next = (l.supplements ?? []).filter((_, k) => k !== supIdx);
                return { ...l, supplements: next.length > 0 ? next : undefined };
              }),
            }
      );
      return pruneCoursePrerequisites({ ...prev, chapters: nextChapters }, new Set([target.id]));
    });

  const addSpineSupplement = () => {
    const nextNum = (draft.supplements?.length ?? 0) + 1;
    const title = `Supplement ${nextNum}`;
    const newId = deriveSpineSupplementId(draft.code, nextNum, title, collectAllCourseItemIds(draft));
    scheduleJump({ kind: 'supplement', id: newId });
    setExpandedSupplements((prev) => ({ ...prev, [newId]: true }));
    setFocusedChapterId(null);
    setFocusedLessonId(null);
    setFocusedSupplementId(newId);
    updateDraft((prev) => ({
      ...prev,
      supplements: [...(prev.supplements ?? []), { id: newId, title, summary: 'Supplement overview.', afterChapterOrder: draft.chapters.length, resources: [] }],
    }));
  };

  const removeSpineSupplement = (supIdx: number) =>
    updateDraft((prev) => {
      const target = prev.supplements?.[supIdx];
      if (!target) return prev;
      const removed = new Set<string>([target.id, ...(target.children ?? []).map((c) => c.id)]);
      const next = (prev.supplements ?? []).filter((_, idx) => idx !== supIdx);
      return pruneCoursePrerequisites({ ...prev, supplements: next.length > 0 ? next : undefined }, removed);
    });

  const addSpineChildSupplement = (supIdx: number) => {
    const parent = draft.supplements?.[supIdx];
    if (!parent) return;
    const nextNum = (parent.children?.length ?? 0) + 1;
    const title = `Child Supplement ${nextNum}`;
    const newId = deriveSpineChildSupplementId(draft.code, supIdx + 1, nextNum, title, collectAllCourseItemIds(draft));
    setExpandedSupplements((prev) => ({ ...prev, [parent.id]: true, [newId]: true }));
    updateSpineSupplement(supIdx, (n) => ({
      ...n,
      children: [...(n.children ?? []), { id: newId, title, summary: 'Child supplement overview.', resources: [] }],
    }));
  };

  const removeSpineChildSupplement = (supIdx: number, childIdx: number) =>
    updateDraft((prev) => {
      const target = prev.supplements?.[supIdx]?.children?.[childIdx];
      if (!target) return prev;
      const nextSups = (prev.supplements ?? []).map((n, idx) => {
        if (idx !== supIdx) return n;
        const nextChildren = (n.children ?? []).filter((_, j) => j !== childIdx);
        return { ...n, children: nextChildren.length > 0 ? nextChildren : undefined };
      });
      return pruneCoursePrerequisites({ ...prev, supplements: nextSups }, new Set([target.id]));
    });

  const handleSave = (redirectTarget?: string, onNavigate?: (target: string) => void): boolean => {
    setErrorMsg(null);
    setStoreErrorMsg(null);
    setFieldErrors({});
    const validation = validateCourseDraft(draft, yearError, otherSlugs);
    if (validation.firstErrorMsg) {
      setActiveTab('editor');
      setFieldErrors(validation.fieldErrors);
      setErrorMsg(validation.firstErrorMsg);
      if (validation.chaptersToExpand.length > 0) {
        setCollapsedChapters((prev) => {
          const next = { ...prev };
          for (const cid of validation.chaptersToExpand) delete next[cid];
          return next;
        });
      }
      if (validation.lessonsToExpand.length > 0) {
        setExpandedLessons((prev) => ({ ...prev, ...Object.fromEntries(validation.lessonsToExpand.map((id) => [id, true])) }));
      }
      if (validation.supplementsToExpand.length > 0) {
        setExpandedSupplements((prev) => ({ ...prev, ...Object.fromEntries(validation.supplementsToExpand.map((id) => [id, true])) }));
      }
      scrollFirstErrorIntoView();
      return false;
    }

    let savedSlug: string;
    let nextCourses: CourseTree[];
    if (isEditing && slug) {
      const result = updateCourse(slug, draft);
      if (!result.ok) {
        setActiveTab('editor');
        setStoreErrorMsg(result.error);
        scrollFirstErrorIntoView();
        return false;
      }
      remapCourseProgress(result.previousSlug, result.course.slug, result.idMap);
      savedSlug = result.course.slug;
      nextCourses = courses.map((c) => (c.slug === slug ? result.course : c));
    } else {
      const result = addCourse(draft);
      if (!result.ok) {
        setActiveTab('editor');
        setStoreErrorMsg(result.error);
        scrollFirstErrorIntoView();
        return false;
      }
      savedSlug = result.course.slug;
      nextCourses = [...courses, result.course];
    }

    setBaselineDraft(draft);
    if (!hasActiveEditorLease({ excludeTabId: getEditorTabId() })) {
      void garbageCollectFiles(collectReferencedFileIds(nextCourses)).catch(() => {});
    }
    let effectiveRedirectTarget = redirectTarget;
    if (
      isEditing &&
      slug &&
      savedSlug !== slug &&
      effectiveRedirectTarget &&
      effectiveRedirectTarget !== '__BACK__'
    ) {
      const oldCoursePath = `/course/${slug}`;
      if (
        effectiveRedirectTarget === oldCoursePath ||
        effectiveRedirectTarget.startsWith(`${oldCoursePath}?`) ||
        effectiveRedirectTarget.startsWith(`${oldCoursePath}#`)
      ) {
        effectiveRedirectTarget = `/course/${savedSlug}${effectiveRedirectTarget.slice(oldCoursePath.length)}`;
      }
    }
    if (effectiveRedirectTarget) {
      if (onNavigate) onNavigate(effectiveRedirectTarget);
      else if (effectiveRedirectTarget === '__BACK__') navigate(-1);
      else navigate(effectiveRedirectTarget);
    } else {
      navigate(`/course/${savedSlug}`);
    }
    return true;
  };

  const handleConfirmDelete = () => {
    if (slug) {
      forgetCourse(slug);
      deleteCourse(slug);
      if (!hasActiveEditorLease({ excludeTabId: getEditorTabId() })) {
        void garbageCollectFiles(collectReferencedFileIds(courses.filter((c) => c.slug !== slug))).catch(() => {});
      }
    }
    navigate('/');
  };

  const handleCourseImported = (imported: CourseTree, warnings: string[]) => {
    updateDraft(imported);
    setYearInput(imported.year !== undefined ? String(imported.year) : '');
    setSlugTouched(true);
    setErrorMsg(null);
    setFieldErrors({});
    setFocusedChapterId(null);
    setFocusedLessonId(null);
    setFocusedSupplementId(null);
    setCollapsedChapters(buildCollapsedChaptersMap(imported));
    setExpandedLessons({});
    setImportBanner({ warnings });
  };

  const jumpToTarget = (kind: 'chapter' | 'lesson' | 'supplement', id: string, chId: string | null, lId: string | null, supId: string | null) => {
    scheduleJump({ kind, id });
    if (chId) setCollapsedChapters((prev) => ({ ...prev, [chId]: false }));
    if (lId) setExpandedLessons((prev) => ({ ...prev, [lId]: true }));
    if (supId) setExpandedSupplements((prev) => ({ ...prev, [supId]: true }));
    setFocusedChapterId(chId);
    setFocusedLessonId(lId);
    setFocusedSupplementId(supId);
    setActiveTab('editor');
  };

  const handlePreviewSelectChapter = (clickedChapter: Chapter) => {
    if (!normalizedPreviewCourse) return;
    const chIdx = normalizedPreviewCourse.chapters.findIndex((c) => c.id === clickedChapter.id);
    const target = draft.chapters[chIdx] ?? draft.chapters.find((c) => c.id === clickedChapter.id);
    if (target) jumpToTarget('chapter', target.id, target.id, null, null);
  };

  const handlePreviewSelectLesson = (clickedLessonId: string) => {
    if (!normalizedPreviewCourse) return;
    for (let cIdx = 0; cIdx < normalizedPreviewCourse.chapters.length; cIdx++) {
      const lIdx = normalizedPreviewCourse.chapters[cIdx].lessons.findIndex((l) => l.id === clickedLessonId);
      if (lIdx !== -1) {
        const ch = draft.chapters[cIdx];
        const l = ch?.lessons[lIdx];
        if (ch && l) jumpToTarget('lesson', l.id, ch.id, l.id, null);
        return;
      }
    }
  };

  const handlePreviewSelectSupplement = (previewNodeId: string) => {
    if (!normalizedPreviewCourse) return;
    const previewSups = normalizedPreviewCourse.supplements ?? [];
    for (let supIdx = 0; supIdx < previewSups.length; supIdx++) {
      const pNode = previewSups[supIdx];
      const dNode = draft.supplements?.[supIdx];
      if (!dNode) continue;
      if (pNode.id === previewNodeId) return jumpToTarget('supplement', dNode.id, null, null, dNode.id);
      const childIdx = (pNode.children ?? []).findIndex((c) => c.id === previewNodeId);
      if (childIdx >= 0 && dNode.children?.[childIdx]) {
        const childId = dNode.children[childIdx].id;
        setExpandedSupplements((prev) => ({ ...prev, [dNode.id]: true, [childId]: true }));
        return jumpToTarget('supplement', childId, null, null, childId);
      }
    }
    for (let cIdx = 0; cIdx < normalizedPreviewCourse.chapters.length; cIdx++) {
      const pCh = normalizedPreviewCourse.chapters[cIdx];
      const dCh = draft.chapters[cIdx];
      if (!dCh) continue;
      const chSupIdx = (pCh.supplements ?? []).findIndex((sup) => sup.id === previewNodeId);
      if (chSupIdx >= 0 && dCh.supplements?.[chSupIdx]) {
        return jumpToTarget('supplement', dCh.supplements[chSupIdx].id, dCh.id, null, dCh.supplements[chSupIdx].id);
      }
      for (let lIdx = 0; lIdx < pCh.lessons.length; lIdx++) {
        const pL = pCh.lessons[lIdx];
        const dL = dCh.lessons[lIdx];
        if (!dL) continue;
        const lSupIdx = (pL.supplements ?? []).findIndex((sup) => sup.id === previewNodeId);
        if (lSupIdx >= 0 && dL.supplements?.[lSupIdx]) {
          return jumpToTarget('supplement', dL.supplements[lSupIdx].id, dCh.id, dL.id, dL.supplements[lSupIdx].id);
        }
      }
    }
  };

  return {
    isEditing, existingCourse, courses, draft, baselineDraft, setBaselineDraft,
    yearInput, yearError, setSlugTouched, activeTab, setActiveTab,
    collapsedChapters, expandedLessons, expandedSupplements,
    toggleChapterExpand: (chId: string) => setCollapsedChapters((prev) => ({ ...prev, [chId]: !prev[chId] })),
    toggleLessonExpand: (lId: string) => setExpandedLessons((prev) => ({ ...prev, [lId]: !prev[lId] })),
    toggleSupplementExpand: (nodeId: string) => setExpandedSupplements((prev) => ({ ...prev, [nodeId]: !prev[nodeId] })),
    setErrorMsg, setStoreErrorMsg, displayErrorMsg: storeErrorMsg ?? errorMsg,
    fieldErrors, importBanner, setImportBanner, normalizedPreviewCourse, previewLayout, editorBreadcrumbs,
    updateFocusContextFromTarget, updateMeta, handleYearInputChange,
    updateChapter, addChapter, moveChapter, performRemoveChapter,
    toggleChapterPrerequisite: (cIdx: number, prereqId: string) =>
      updateChapter(cIdx, (ch) => ({ ...ch, prerequisites: togglePrereqList(ch.prerequisites, prereqId) })),
    addLesson, updateLesson, moveLesson, performRemoveLesson,
    toggleLessonPrerequisite: (cIdx: number, lIdx: number, prereqId: string) =>
      updateLesson(cIdx, lIdx, (l) => ({ ...l, prerequisites: togglePrereqList(l.prerequisites, prereqId) })),
    addChapterSupplement,
    updateChapterSupplement: (cIdx: number, supIdx: number, updater: (s: Supplement) => Supplement) =>
      updateChapter(cIdx, (ch) => ({ ...ch, supplements: (ch.supplements ?? []).map((s, idx) => (idx === supIdx ? updater(s) : s)) })),
    removeChapterSupplement,
    addLessonSupplement,
    updateLessonSupplement: (cIdx: number, lIdx: number, supIdx: number, updater: (s: Supplement) => Supplement) =>
      updateLesson(cIdx, lIdx, (l) => ({ ...l, supplements: (l.supplements ?? []).map((s, idx) => (idx === supIdx ? updater(s) : s)) })),
    removeLessonSupplement,
    addSpineSupplement, updateSpineSupplement,
    moveSpineSupplement: (supIdx: number, direction: -1 | 1) =>
      updateDraft((prev) => {
        const next = moveArrayItem(prev.supplements ?? [], supIdx, direction);
        return next ? { ...prev, supplements: next } : prev;
      }),
    removeSpineSupplement, addSpineChildSupplement,
    updateSpineChildSupplement: (supIdx: number, childIdx: number, updater: (c: Supplement) => Supplement) =>
      updateSpineSupplement(supIdx, (n) => ({ ...n, children: (n.children ?? []).map((c, idx) => (idx === childIdx ? updater(c) : c)) })),
    moveSpineChildSupplement: (supIdx: number, childIdx: number, direction: -1 | 1) =>
      updateSpineSupplement(supIdx, (n) => {
        const next = moveArrayItem(n.children ?? [], childIdx, direction);
        return next ? { ...n, children: next } : n;
      }),
    removeSpineChildSupplement,
    handleSave, handleConfirmDelete, handleCourseImported,
    handlePreviewSelectChapter, handlePreviewSelectLesson, handlePreviewSelectSupplement,
    collapseAll: () => {
      setExpandedLessons({});
      setExpandedSupplements({});
      setCollapsedChapters(Object.fromEntries(draft.chapters.map((ch) => [ch.id, true])));
      setFocusedLessonId(null);
      setFocusedSupplementId(null);
    },
  };
}
