import { assignRef } from './assignRef';
import { ReactRef } from './types';

/**
 * Refs currently holding a value, with cleanups returned by callback refs (React 19).
 * Every merging ref keeps its own storage, as the same callback can be used in many places.
 */
export type AttachedRefs = Map<ReactRef<any>, void | (() => void)>;

/**
 * Sets `value` for all `refs` following React 19 callback ref semantics:
 * - a cleanup returned by a callback is called instead of `ref(null)`, and before the next value is set
 * - refs no longer present in `refs` are detached
 * - a callback which never received a value does not receive `null`
 * @param refs - list of refs
 * @param value - a new value
 * @param attached - storage of attached refs
 * @param [onlyNew] - only attach refs which are not attached yet (refs list update)
 * @internal
 */
export const updateRefs = <T>(refs: ReactRef<T>[], value: T | null, attached: AttachedRefs, onlyNew?: boolean) => {
  const list = new Set(refs);

  // `undefined` (ie `transformer(null)` returning `i?.field`) is a detach as well
  const detach = (ref: ReactRef<T>, nextValue: T | null) => {
    const cleanup = attached.get(ref);
    const wasAttached = attached.delete(ref);

    if (cleanup) {
      cleanup();
    } else if (nextValue == null && (wasAttached || typeof ref !== 'function')) {
      assignRef(ref, nextValue);
    }
  };

  attached.forEach((_, ref) => !list.has(ref) && detach(ref, null));

  list.forEach((ref) => {
    // refs list update only attaches new refs to an existing value
    if (ref && !(onlyNew && (attached.has(ref) || value == null))) {
      detach(ref, value);

      if (value != null) {
        const result: unknown = typeof ref === 'function' ? ref(value) : void (ref.current = value);
        attached.set(ref, typeof result === 'function' ? (result as () => void) : undefined);
      }
    }
  });
};
