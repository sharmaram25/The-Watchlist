import { useLayoutEffect, useReducer, useRef } from 'preact/hooks';

interface Store<T> {
  get: () => T;
  set: (next: T) => void;
  sub: (fn: () => void) => () => void;
}

export const createStore = <T>(value: T): Store<T> => {
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (Object.is(next, value)) return;
      value = next;
      subs.forEach((fn) => fn());
    },
    sub: (fn) => {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
};

export const useRerender = () => useReducer<number, void>((n) => n + 1, 0)[1];

/** Subscribes to a slice of a store; re-renders only when that slice changes. */
export const useStore = <T, S = T>(store: Store<T>, pick: (value: T) => S = (v) => v as unknown as S): S => {
  const rerender = useRerender();
  const slice = pick(store.get());
  const latest = useRef({ pick, slice });
  latest.current = { pick, slice };

  useLayoutEffect(() => {
    const check = () => {
      if (!Object.is(latest.current.pick(store.get()), latest.current.slice)) rerender();
    };
    check();
    return store.sub(check);
  }, [store]);

  return slice;
};

/** localStorage as JSON. Never throws: storage can be full, blocked or corrupted. */
export const disk = {
  read<T>(key: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
    } catch {
      return null;
    }
  },
  write(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* the in-memory copy still works for this session */
    }
  },
};
