/**
 * A model's current view and the listeners told when it changes: the view
 * is rendered once per change, so it stays the same object until then.
 */
export type ViewStore<V> = {
  view(): V;
  /** Renders the view again and tells every listener. */
  changed(): void;
  /** Be told whenever the view changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
};

export function createViewStore<V>(render: () => V): ViewStore<V> {
  let current = render();
  const listeners = new Set<() => void>();
  return {
    view: () => current,
    changed() {
      current = render();
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
