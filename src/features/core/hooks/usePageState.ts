import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useNavigationState } from "../context/NavigationContext";

/**
 * Custom hook to preserve component state across navigation back and forth.
 * Uses the current route pathname as key.
 */
export function usePageState<T extends Record<string, any>>(initialState: T | (() => T)): [T, (updater: Partial<T> | ((prev: T) => T)) => void, () => void] {
  const location = useLocation();
  const pageKey = location.pathname;
  const { getPageState, savePageState, clearPageState } = useNavigationState();

  const [state, setStateInternal] = useState<T>(() => {
    const saved = getPageState<T>(pageKey);
    if (saved && Object.keys(saved).length > 0) {
      return { ...(typeof initialState === "function" ? (initialState as Function)() : initialState), ...saved };
    }
    return typeof initialState === "function" ? (initialState as Function)() : initialState;
  });

  // Sync to central state when local state changes
  useEffect(() => {
    savePageState(pageKey, state);
  }, [pageKey, state, savePageState]);

  const setState = useCallback(
    (updater: Partial<T> | ((prev: T) => T)) => {
      setStateInternal((prev) => {
        const next = typeof updater === "function" ? (updater as Function)(prev) : { ...prev, ...updater };
        savePageState(pageKey, next);
        return next;
      });
    },
    [pageKey, savePageState]
  );

  const resetState = useCallback(() => {
    clearPageState(pageKey);
    const fresh = typeof initialState === "function" ? (initialState as Function)() : initialState;
    setStateInternal(fresh);
  }, [pageKey, clearPageState, initialState]);

  return [state, setState, resetState];
}
