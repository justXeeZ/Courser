import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  NavigationGuardContext,
  type NavigationGuard,
} from '@/context/navigationGuardContext';

export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const guardRef = useRef<NavigationGuard | null>(null);
  const scopeElRef = useRef<HTMLElement | null>(null);

  const registerGuard = useCallback((guard: NavigationGuard) => {
    guardRef.current = guard;
    return () => {
      if (guardRef.current === guard) {
        guardRef.current = null;
      }
    };
  }, []);

  const navigateWithGuard = useCallback(
    (to: string) => {
      if (guardRef.current?.isDirty) {
        guardRef.current.onBlockedNavigate(to);
        return;
      }
      navigate(to);
    },
    [navigate]
  );

  const setScopeElement = useCallback((el: HTMLElement | null) => {
    scopeElRef.current = el;
  }, []);

  const isWithinScope = useCallback((el: Element) => {
    return scopeElRef.current ? scopeElRef.current.contains(el) : true;
  }, []);

  const value = useMemo(
    () => ({ registerGuard, navigateWithGuard, setScopeElement, isWithinScope }),
    [registerGuard, navigateWithGuard, setScopeElement, isWithinScope]
  );

  return (
    <NavigationGuardContext.Provider value={value}>
      {children}
    </NavigationGuardContext.Provider>
  );
}
