import { createContext, useContext } from 'react';
import { useNavigate } from 'react-router-dom';

export interface NavigationGuard {
  isDirty: boolean;
  onBlockedNavigate: (to: string) => void;
}

export interface NavigationGuardContextValue {
  registerGuard: (guard: NavigationGuard) => () => void;
  navigateWithGuard: (to: string) => void;
  setScopeElement: (el: HTMLElement | null) => void;
  isWithinScope: (el: Element) => boolean;
}

const noopSetScopeElement = () => {};
const alwaysWithinScope = () => true;

export const NavigationGuardContext = createContext<NavigationGuardContextValue | null>(null);

export function useNavigationGuard(): NavigationGuardContextValue {
  const ctx = useContext(NavigationGuardContext);
  const navigate = useNavigate();
  if (!ctx) {
    return {
      registerGuard: () => () => {},
      navigateWithGuard: (to: string) => navigate(to),
      setScopeElement: noopSetScopeElement,
      isWithinScope: alwaysWithinScope,
    };
  }
  return ctx;
}
