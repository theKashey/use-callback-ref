import * as React from 'react';

/**
 * A ref callback. As in React 19 it may return a cleanup function,
 * which is called instead of `ref(null)` when the value is detached (on any React version).
 */
export type RefCallback<T> = (newValue: T | null) => void | (() => void);
export type RefObject<T> = React.MutableRefObject<T | null>;

export type DefinedReactRef<T> = RefCallback<T> | RefObject<T>;
export type ReactRef<T> = DefinedReactRef<T> | null;
