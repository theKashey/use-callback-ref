import * as React from 'react';

import { ReactRef } from './types';
import { AttachedRefs, updateRefs } from './updateRefs';
import { useCallbackRef } from './useRef';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

const mounted = new WeakSet<any>();

/**
 * Merges two or more refs together providing a single interface to set their value
 * @param {RefObject|Ref} refs
 * @returns {MutableRefObject} - a new ref, which translates all changes to {refs}
 *
 * @see {@link mergeRefs} a version without buit-in memoization
 * @see https://github.com/theKashey/use-callback-ref#usemergerefs
 * @example
 * const Component = React.forwardRef((props, ref) => {
 *   const ownRef = useRef();
 *   const domRef = useMergeRefs([ref, ownRef]); // 👈 merge together
 *   return <div ref={domRef}>...</div>
 * }
 */
export function useMergeRefs<T>(refs: ReactRef<T>[], defaultValue?: T): React.MutableRefObject<T | null> {
  const [attached] = React.useState<AttachedRefs>(() => new Map());
  const callbackRef = useCallbackRef<T>(defaultValue || null, (newValue) => updateRefs(refs, newValue, attached));

  // handle refs changes - added or removed
  useIsomorphicLayoutEffect(() => {
    if (mounted.has(callbackRef)) {
      updateRefs(refs, callbackRef.current, attached, true);
    }

    mounted.add(callbackRef);
  }, [refs]);

  return callbackRef;
}
