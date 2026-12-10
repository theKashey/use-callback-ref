import { MutableRefObject } from 'react';

import { createCallbackRef } from './createRef';
import { ReactRef } from './types';
import { AttachedRefs, updateRefs } from './updateRefs';

/**
 * Merges two or more refs together providing a single interface to set their value
 * @param {RefObject|Ref} refs
 * @returns {MutableRefObject} - a new ref, which translates all changes to {refs}
 *
 * @see {@link useMergeRefs} to be used in ReactComponents
 * @example
 * const Component = React.forwardRef((props, ref) => {
 *   const ownRef = useRef();
 *   const domRef = mergeRefs([ref, ownRef]); // 👈 merge together
 *   return <div ref={domRef}>...</div>
 * }
 */
export function mergeRefs<T>(refs: ReactRef<T>[]): MutableRefObject<T | null> {
  const attached: AttachedRefs = new Map();

  return createCallbackRef<T>((newValue) => updateRefs(refs, newValue, attached));
}
