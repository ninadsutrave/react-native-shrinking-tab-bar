import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { makeMutable, type SharedValue } from 'react-native-reanimated';
import { DEFAULT_SCROLL_BEHAVIOR, type ScrollBehavior } from './scroll';
import { DEFAULT_SIZES } from './theme';

/** Height the expanded bar takes above the safe area, before the bar mounts. */
export const DEFAULT_OCCUPIED_HEIGHT = DEFAULT_SIZES.expanded.height + 12;

export interface TabBarStore {
  /** Target state, flipped by scroll hooks or by `collapse()` / `expand()`. */
  collapsed: SharedValue<boolean>;
  /** Animated 0 (expanded) to 1 (collapsed). Drive your own views with it. */
  progress: SharedValue<number>;
  /** Animated 0 (visible) to 1 (hidden by the keyboard or a screen option). */
  hidden: SharedValue<number>;
  /** True while scrolling must not collapse the bar (a screen reader is on). */
  keepExpanded: SharedValue<boolean>;
  /** Behaviour set on the bar; scroll hooks can override it per screen. */
  behavior: SharedValue<ScrollBehavior>;
  /** Space the expanded bar covers above the bottom safe area, in points. */
  /** How many bars are mounted on this store (for the dev warning). */
  bars: { count: number };
  occupiedHeight: {
    get: () => number;
    set: (value: number) => void;
    subscribe: (listener: () => void) => () => void;
  };
}

export function createTabBarStore(): TabBarStore {
  let height = DEFAULT_OCCUPIED_HEIGHT;
  const listeners = new Set<() => void>();
  return {
    collapsed: makeMutable(false),
    progress: makeMutable(0),
    hidden: makeMutable(0),
    keepExpanded: makeMutable(false),
    behavior: makeMutable<ScrollBehavior>(DEFAULT_SCROLL_BEHAVIOR),
    bars: { count: 0 },
    occupiedHeight: {
      get: () => height,
      set: (value) => {
        if (value === height) return;
        height = value;
        listeners.forEach((l) => l());
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  };
}

let defaultStore: TabBarStore | undefined;

function getDefaultStore(): TabBarStore {
  if (!defaultStore) defaultStore = createTabBarStore();
  return defaultStore;
}

const StoreContext = createContext<TabBarStore | null>(null);

/**
 * Optional. Only needed when the app renders more than one shrinking tab bar
 * at once (for example, nested tab navigators). Wrap each navigator in its
 * own provider. Without it, every bar and hook share one default store.
 */
export function ShrinkingTabBarProvider({ children }: { children: ReactNode }) {
  const store = useMemo(createTabBarStore, []);
  return (
    <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
  );
}

export function useTabBarStore(): TabBarStore {
  return useContext(StoreContext) ?? getDefaultStore();
}
