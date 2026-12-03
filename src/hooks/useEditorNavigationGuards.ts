import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type MouseEvent as ReactMouseEvent,
  type SetStateAction,
} from 'react';
import { useHref, useLocation, useNavigate } from 'react-router-dom';
import { useNavigationGuard } from '@/context/navigationGuardContext';
import type { CourseTree } from '@/types/course';

function stripRouterBasename(pathname: string, basename: string): string | null {
  if (!basename) return pathname;
  const lowerPath = pathname.toLowerCase();
  const lowerBase = basename.toLowerCase();
  if (lowerPath === lowerBase || lowerPath === `${lowerBase}/`) return '/';
  if (lowerPath.startsWith(`${lowerBase}/`)) return pathname.slice(basename.length);
  return null;
}

interface UseEditorNavigationGuardsOptions {
  draft: CourseTree;
  baselineDraft: CourseTree;
  setBaselineDraft: Dispatch<SetStateAction<CourseTree>>;
  slug?: string;
}

export function useEditorNavigationGuards({
  draft,
  baselineDraft,
  setBaselineDraft,
  slug,
}: UseEditorNavigationGuardsOptions) {
  const navigate = useNavigate();
  const location = useLocation();
  const rootHref = useHref('/');
  const routerBasename = rootHref.replace(/\/+$/, '');
  const { registerGuard, isWithinScope } = useNavigationGuard();

  const [pendingNavPath, setPendingNavPath] = useState<string | null>(null);
  const prevSlugRef = useRef<string | undefined>(slug);
  const bypassPopStateRef = useRef(false);
  const bypassTimerRef = useRef<number | null>(null);
  const baselineJsonCacheRef = useRef<{ ref: CourseTree; json: string } | null>(null);
  const draftRef = useRef<CourseTree>(draft);
  const baselineDraftRef = useRef<CourseTree>(baselineDraft);

  const clearBypassPopState = useCallback(() => {
    if (bypassTimerRef.current !== null) {
      window.clearTimeout(bypassTimerRef.current);
      bypassTimerRef.current = null;
    }
    bypassPopStateRef.current = false;
  }, []);

  useEffect(() => clearBypassPopState, [clearBypassPopState]);

  useLayoutEffect(() => {
    draftRef.current = draft;
    baselineDraftRef.current = baselineDraft;
  });

  useEffect(() => {
    if (prevSlugRef.current === slug) return;
    prevSlugRef.current = slug;
    clearBypassPopState();
    setPendingNavPath(null);
  }, [slug, clearBypassPopState]);

  const isDirty = draft !== baselineDraft;

  const isStructurallyEqualToBaseline = useCallback(
    (current: CourseTree, base: CourseTree): boolean => {
      if (current === base) return true;
      if (baselineJsonCacheRef.current?.ref !== base) {
        baselineJsonCacheRef.current = { ref: base, json: JSON.stringify(base) };
      }
      return JSON.stringify(current) === baselineJsonCacheRef.current.json;
    },
    []
  );

  useEffect(() => {
    if (!isDirty) return;
    const timerId = window.setTimeout(() => {
      if (isStructurallyEqualToBaseline(draft, baselineDraft)) {
        setBaselineDraft(draft);
      }
    }, 300);
    return () => window.clearTimeout(timerId);
  }, [isDirty, draft, baselineDraft, isStructurallyEqualToBaseline, setBaselineDraft]);

  useEffect(() => {
    return registerGuard({
      isDirty,
      onBlockedNavigate: (to) => {
        if (isStructurallyEqualToBaseline(draftRef.current, baselineDraftRef.current)) {
          setBaselineDraft(draftRef.current);
          navigate(to);
          return;
        }
        setPendingNavPath(to);
      },
    });
  }, [registerGuard, isDirty, isStructurallyEqualToBaseline, navigate, setBaselineDraft]);

  useEffect(() => {
    if (!isDirty) {
      clearBypassPopState();
      return;
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isStructurallyEqualToBaseline(draftRef.current, baselineDraftRef.current)) {
        setBaselineDraft(draftRef.current);
        return;
      }
      e.preventDefault();
      e.returnValue = '';
    };

    const handlePopState = () => {
      if (bypassPopStateRef.current) {
        clearBypassPopState();
        return;
      }
      if (isStructurallyEqualToBaseline(draftRef.current, baselineDraftRef.current)) {
        setBaselineDraft(draftRef.current);
        return;
      }
      clearBypassPopState();
      window.history.pushState(null, '', window.location.href);
      setPendingNavPath('__BACK__');
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    const handleDocumentClickCapture = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (!isWithinScope(anchor)) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:')
      ) {
        return;
      }

      try {
        const resolved = new URL(anchor.href, window.location.origin);
        if (resolved.origin !== window.location.origin) return;
        const appPathname = stripRouterBasename(resolved.pathname, routerBasename);
        if (appPathname === null) return;
        const targetPath = `${appPathname}${resolved.search}${resolved.hash}`;
        if (appPathname !== location.pathname) {
          if (isStructurallyEqualToBaseline(draftRef.current, baselineDraftRef.current)) {
            setBaselineDraft(draftRef.current);
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          setPendingNavPath(targetPath);
        }
      } catch {
        // Ignore malformed hrefs
      }
    };

    document.addEventListener('click', handleDocumentClickCapture, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('click', handleDocumentClickCapture, true);
      clearBypassPopState();
    };
  }, [
    isDirty,
    location.pathname,
    routerBasename,
    isStructurallyEqualToBaseline,
    setBaselineDraft,
    isWithinScope,
    clearBypassPopState,
  ]);

  const handleGuardedLinkClick = useCallback(
    (e: ReactMouseEvent<HTMLAnchorElement>, targetPath: string) => {
      if (!isDirty) return;
      if (isStructurallyEqualToBaseline(draftRef.current, baselineDraftRef.current)) {
        setBaselineDraft(draftRef.current);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setPendingNavPath(targetPath);
    },
    [isDirty, isStructurallyEqualToBaseline, setBaselineDraft]
  );

  const navigateAway = useCallback(
    (target: string) => {
      if (target === '__BACK__') {
        clearBypassPopState();
        bypassPopStateRef.current = true;
        bypassTimerRef.current = window.setTimeout(clearBypassPopState, 150);
        navigate(-1);
      } else {
        navigate(target);
      }
    },
    [navigate, clearBypassPopState]
  );

  return {
    isDirty,
    pendingNavPath,
    setPendingNavPath,
    handleGuardedLinkClick,
    navigateAway,
  };
}
