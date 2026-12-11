/**
 * @jest-environment jsdom
 */
import { render } from '@testing-library/react';
import React from 'react';

import { mergeRefs, transformRef, useMergeRefs, useRefToCallback, useTransformRef } from '../src';

describe('React 19 ref cleanup', () => {
  test('useMergeRefs calls cleanup instead of ref(null)', () => {
    const cleanup = jest.fn();
    const refFn = jest.fn(() => cleanup);
    const objRef = React.createRef<HTMLDivElement>();

    const TestMe = () => {
      const ref = useMergeRefs<HTMLDivElement>([refFn, objRef]);

      return <div ref={ref} />;
    };

    const { unmount } = render(<TestMe />);
    expect(refFn).toHaveBeenCalledTimes(1);
    expect(refFn).toHaveBeenLastCalledWith(expect.any(HTMLDivElement));
    expect(cleanup).not.toHaveBeenCalled();

    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(refFn).toHaveBeenCalledTimes(1); // never called with null
    expect(objRef.current).toBe(null);
  });

  test('callback refs without cleanup still receive null', () => {
    const refFn = jest.fn();

    const TestMe = () => <div ref={useMergeRefs<HTMLDivElement>([refFn])} />;

    const { unmount } = render(<TestMe />);
    unmount();
    expect(refFn.mock.calls.map(([v]) => (v ? 'node' : v))).toEqual(['node', null]);
  });

  test('cleanup runs before the next value is assigned', () => {
    const log: string[] = [];

    const refFn = (node: HTMLElement | null) => {
      log.push(`set:${node && node.tagName}`);

      return () => log.push(`cleanup:${node && node.tagName}`);
    };

    const TestMe = ({ span }: { span: boolean }) => {
      const ref = useMergeRefs<any>([refFn]);

      return span ? <span ref={ref} /> : <div ref={ref} />;
    };

    const { rerender, unmount } = render(<TestMe span={false} />);
    rerender(<TestMe span />);
    unmount();
    expect(log).toEqual(['set:DIV', 'cleanup:DIV', 'set:SPAN', 'cleanup:SPAN']);
  });

  test('a removed ref is cleaned up', () => {
    const cleanup = jest.fn();
    const refFn = jest.fn(() => cleanup);

    const TestMe = ({ refs }: { refs: any[] }) => <div ref={useMergeRefs<HTMLDivElement>(refs)} />;

    const { rerender } = render(<TestMe refs={[refFn]} />);
    rerender(<TestMe refs={[]} />);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(refFn).toHaveBeenCalledTimes(1);
  });

  test('the same callback in two merged refs keeps separate cleanups', () => {
    const cleanups: string[] = [];
    const refFn = (node: HTMLElement | null) => () => cleanups.push(node!.id);

    const TestMe = ({ b }: { b: boolean }) => {
      const r1 = useMergeRefs<any>([refFn]);
      const r2 = useMergeRefs<any>([refFn]);

      return (
        <>
          <div id="a" ref={r1} />
          {b && <div id="b" ref={r2} />}
        </>
      );
    };

    const { rerender, unmount } = render(<TestMe b />);
    rerender(<TestMe b={false} />);
    expect(cleanups).toEqual(['b']);
    unmount();
    expect(cleanups).toEqual(['b', 'a']);
  });

  test('mergeRefs and useTransformRef support cleanup', () => {
    const cleanup = jest.fn();
    const refFn = jest.fn(() => cleanup);
    const merged = mergeRefs<string>([refFn]);

    merged.current = 'a';
    merged.current = null;
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(refFn).toHaveBeenCalledTimes(1);

    const tCleanup = jest.fn();
    const tRef = jest.fn(() => tCleanup);
    const TestMe = () => <div ref={useTransformRef<HTMLDivElement, string>(tRef, (n) => (n ? 'yes' : (null as any)))} />;
    const { unmount } = render(<TestMe />);
    unmount();
    expect(tRef.mock.calls).toEqual([['yes']]);
    expect(tCleanup).toHaveBeenCalledTimes(1);
  });

  test('useRefToCallback passes cleanup back to React', () => {
    const cleanup = () => undefined;

    const TestMe = ({ onCb }: { onCb: (cb: any) => void }) => {
      onCb(useRefToCallback<string>(() => cleanup));

      return null;
    };

    let cb: any;
    render(<TestMe onCb={(c) => (cb = c)} />);
    expect(cb('x')).toBe(cleanup);
  });
});

describe('React 19 ref cleanup - edge cases', () => {
  test('inline callback refs: old cleanup runs, new callback never receives null', () => {
    const log: string[] = [];

    const TestMe = ({ span }: { span: boolean }) => {
      const ref = useMergeRefs<any>([
        (node: HTMLElement | null) => {
          if (!node) {
            throw new TypeError('null!');
          }

          log.push(`set:${node.tagName}`);

          return () => log.push(`cleanup:${node.tagName}`);
        },
      ]);

      return span ? <span ref={ref} /> : <div ref={ref} />;
    };

    const { rerender, unmount } = render(<TestMe span={false} />);
    rerender(<TestMe span />);
    expect(log).toEqual(['set:DIV', 'cleanup:DIV', 'set:SPAN']);
    // a new callback identity is re-attached, as React 19 does for inline callback refs
    rerender(<TestMe span />);
    expect(log).toEqual(['set:DIV', 'cleanup:DIV', 'set:SPAN', 'cleanup:SPAN', 'set:SPAN']);
    unmount();
    expect(log).toEqual(['set:DIV', 'cleanup:DIV', 'set:SPAN', 'cleanup:SPAN', 'set:SPAN', 'cleanup:SPAN']);
  });

  test('a value change A -> B cleans A before setting B (mergeRefs)', () => {
    const log: string[] = [];
    const m = mergeRefs<string>([
      (v) => {
        log.push(`set:${v}`);

        return () => log.push(`clean:${v}`);
      },
    ]);

    m.current = 'a';
    m.current = 'b';
    m.current = null;
    expect(log).toEqual(['set:a', 'clean:a', 'set:b', 'clean:b']);
  });

  test('every merged ref keeps its own cleanups', () => {
    const log: string[] = [];
    const cb = (v: string | null) => () => log.push(`clean:${v}`);
    const m1 = mergeRefs<string>([cb]);
    const m2 = mergeRefs<string>([cb]);

    m1.current = '1';
    m2.current = '2';
    m1.current = null;
    expect(log).toEqual(['clean:1']);
    m2.current = null;
    expect(log).toEqual(['clean:1', 'clean:2']);
  });

  test('the same callback listed twice is attached and cleaned once', () => {
    const log: any[] = [];

    const cb = (v: string | null) => {
      log.push(v);

      return () => log.push('clean');
    };

    const m = mergeRefs<string>([cb, cb]);

    m.current = 'a';
    m.current = null;
    expect(log).toEqual(['a', 'clean']);
  });

  test('a ref added later is attached and cleaned up', () => {
    const cleanup = jest.fn();
    const refFn = jest.fn(() => cleanup);

    const TestMe = ({ refs }: { refs: any[] }) => <div ref={useMergeRefs<HTMLDivElement>(refs)} />;

    const { rerender, unmount } = render(<TestMe refs={[]} />);
    rerender(<TestMe refs={[refFn]} />);
    expect(refFn).toHaveBeenCalledTimes(1);
    unmount();
    expect(refFn).toHaveBeenCalledTimes(1);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  test('transformRef supports cleanup', () => {
    const cleanup = jest.fn();
    const refFn = jest.fn(() => cleanup);
    const t = transformRef<string, string>(refFn, (v) => v as string);

    t.current = 'a';
    t.current = null;
    expect(refFn.mock.calls).toEqual([['a']]);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  test('a non-function return value is not treated as cleanup', () => {
    const refFn = jest.fn((v: any) => v);
    const m = mergeRefs<string>([refFn]);

    m.current = 'a';
    m.current = null;
    expect(refFn.mock.calls).toEqual([['a'], [null]]);
  });

  test('object refs are reset on detach', () => {
    const obj = React.createRef<string>() as React.MutableRefObject<string | null>;
    const m = mergeRefs<string>([obj]);

    m.current = 'a';
    expect(obj.current).toBe('a');
    m.current = null;
    expect(obj.current).toBe(null);
  });

  test('transformer returning undefined on detach calls cleanup only', () => {
    const log: any[] = [];
    const t = transformRef<{ x: number } | null, number>(
      (v) => {
        log.push(['set', v]);

        return () => log.push(['clean', v]);
      },
      (i) => i?.x as number
    );

    t.current = { x: 1 };
    t.current = null;

    expect(log).toEqual([
      ['set', 1],
      ['clean', 1],
    ]);
  });

  test('transformer returning undefined still reaches callbacks without cleanup', () => {
    const refFn = jest.fn();
    const t = transformRef<{ x: number } | null, number>(refFn, (i) => i?.x as number);

    t.current = { x: 1 };
    t.current = null;
    expect(refFn.mock.calls).toEqual([[1], [undefined]]);
  });

  test('an unmounted merged ref does not reset object refs on rerender', () => {
    const shared = React.createRef<any>() as React.MutableRefObject<any>;

    const TestMe = ({ show }: { show: boolean }) => {
      const ref = useMergeRefs<any>([shared, () => undefined]);

      return (
        <>
          {show && <div ref={ref} />}
          <span ref={shared} />
        </>
      );
    };

    const { rerender } = render(<TestMe show={false} />);
    expect(shared.current.tagName).toBe('SPAN');
    rerender(<TestMe show={false} />);
    expect(shared.current.tagName).toBe('SPAN');
  });
});
