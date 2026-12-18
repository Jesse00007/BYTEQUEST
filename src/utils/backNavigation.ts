import { useEffect, useRef } from 'react';
import { ActiveTab } from '../types';

interface BackEntry {
  id: number;
  onClose: () => void;
}

const backHandlers: BackEntry[] = [];
const poppedByHistoryIds = new Set<number>();
let nextEntryId = 1;

let tabHistory: ActiveTab[] = ['home'];
let tabNavigator: ((tab: ActiveTab) => void) | null = null;
let suppressTabPush = false;

let syncScheduled = false;
let ignoreNextPopCount = 0;

function getBrowserDepth(): number {
  if (typeof window === 'undefined') return 0;
  const depth = window.history.state?.praxisDepth;
  return typeof depth === 'number' && depth >= 0 ? depth : 0;
}

function getDesiredDepth(): number {
  return backHandlers.length + Math.max(0, tabHistory.length - 1);
}

function flushHistorySync() {
  syncScheduled = false;
  if (typeof window === 'undefined') return;
  if (ignoreNextPopCount > 0) return;

  const targetDepth = getDesiredDepth();
  const currentDepth = getBrowserDepth();

  if (targetDepth > currentDepth) {
    for (let d = currentDepth + 1; d <= targetDepth; d++) {
      try {
        window.history.pushState({ praxisDepth: d }, '');
      } catch {
        break;
      }
    }
  } else if (targetDepth < currentDepth) {
    const delta = targetDepth - currentDepth;
    if (delta < 0) {
      ignoreNextPopCount += 1;
      try {
        window.history.go(delta);
      } catch {
        ignoreNextPopCount = Math.max(0, ignoreNextPopCount - 1);
      }
    }
  }
}

export function scheduleHistorySync() {
  if (typeof window === 'undefined' || syncScheduled) return;
  syncScheduled = true;
  queueMicrotask(flushHistorySync);
}

function registerBackHandler(onClose: () => void): number {
  const id = nextEntryId++;
  backHandlers.push({ id, onClose });
  scheduleHistorySync();
  return id;
}

function unregisterBackHandler(id: number) {
  const wasPoppedByHistory = poppedByHistoryIds.delete(id);
  const idx = backHandlers.findIndex((entry) => entry.id === id);
  if (idx !== -1) {
    backHandlers.splice(idx, 1);
  }
  if (!wasPoppedByHistory) {
    scheduleHistorySync();
  }
}

/**
 * Registers an active modal, sheet, drawer, or sub-step in the LIFO hardware-back stack.
 * When the user presses the device Back button, only the topmost open layer closes.
 */
export function useBackHandler(isOpen: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const id = registerBackHandler(() => {
      closeRef.current();
    });
    return () => {
      unregisterBackHandler(id);
    };
  }, [isOpen]);
}

/**
 * Synchronizes top-level tab navigation and open overlays with browser/mobile history
 * so pressing the phone hardware Back button closes the last opened overlay or returns
 * to the previous tab instead of closing the entire application.
 */
export function useAppBackNavigation(
  activeTab: ActiveTab,
  setActiveTab: (tab: ActiveTab) => void
) {
  const prevTabRef = useRef<ActiveTab>(activeTab);
  tabNavigator = setActiveTab;

  // Sync tab changes into the tab history stack
  useEffect(() => {
    const prev = prevTabRef.current;
    prevTabRef.current = activeTab;

    if (suppressTabPush) {
      suppressTabPush = false;
      scheduleHistorySync();
      return;
    }

    if (prev === activeTab) return;

    if (activeTab === 'home') {
      tabHistory = ['home'];
    } else if (tabHistory[tabHistory.length - 1] !== activeTab) {
      tabHistory = [...tabHistory, activeTab].slice(-12);
    }

    scheduleHistorySync();
  }, [activeTab]);

  // Global popstate listener for device Back button
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (event: PopStateEvent) => {
      if (ignoreNextPopCount > 0) {
        ignoreNextPopCount -= 1;
        if (ignoreNextPopCount === 0) {
          scheduleHistorySync();
        }
        return;
      }

      const browserDepthAfterPop =
        typeof event.state?.praxisDepth === 'number' ? event.state.praxisDepth : 0;

      // 1. Close topmost explicitly registered modal / drawer / step
      if (backHandlers.length > 0) {
        const top = backHandlers.pop()!;
        poppedByHistoryIds.add(top.id);
        top.onClose();

        // Keep browser history armed if deeper layers or non-home tabs remain open
        queueMicrotask(() => {
          const remaining = getDesiredDepth();
          if (remaining > browserDepthAfterPop) {
            scheduleHistorySync();
          }
        });
        return;
      }

      // 2. Fallback: close any open DOM dialog via Escape
      const openDialogs = document.querySelectorAll('[role="dialog"]');
      if (openDialogs.length > 0) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        queueMicrotask(() => {
          const stillOpen = document.querySelectorAll('[role="dialog"]').length > 0;
          const remaining = getDesiredDepth() + (stillOpen ? 1 : 0);
          if (remaining > browserDepthAfterPop) {
            if (stillOpen && browserDepthAfterPop === 0) {
              try {
                window.history.pushState({ praxisDepth: 1 }, '');
              } catch {
                // ignore
              }
            } else {
              scheduleHistorySync();
            }
          }
        });
        return;
      }

      // 3. Navigate back to previous tab before ever exiting from Home
      if (tabHistory.length > 1) {
        tabHistory.pop();
        const prevTab = tabHistory[tabHistory.length - 1] || 'home';
        suppressTabPush = true;
        tabNavigator?.(prevTab);

        queueMicrotask(() => {
          const remaining = getDesiredDepth();
          if (remaining > browserDepthAfterPop) {
            scheduleHistorySync();
          }
        });
        return;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);
}
