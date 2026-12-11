import { createCallbackRef } from './createRef';
import { ReactRef, RefObject } from './types';
import { AttachedRefs, updateRefs } from './updateRefs';

/**
 * Transforms one ref to another
 * @example
 * ```tsx
 * const ResizableWithRef = forwardRef((props, ref) =>
 *   <Resizable {...props} ref={transformRef(ref, i => i ? i.resizable : null)}/>
 * );
 * ```
 */
export function transformRef<T, K>(ref: ReactRef<K>, transformer: (original: T | null) => K): RefObject<T> {
  const attached: AttachedRefs = new Map();

  return createCallbackRef<T>((value) => updateRefs([ref], transformer(value), attached));
}
