import { Signal, WritableSignal, computed, effect, signal, untracked } from '@angular/core';

/**
 * The prototype's view logic was written as `props + state -> renderVals()`, like a small React class.
 * This base class keeps that logic as-is and makes it reactive in Angular: `setState` bumps a signal, so any
 * `computed` that calls `renderVals()` re-runs, and zoneless change detection repaints.
 *
 * Use `bindLogic()` from a component: it feeds the component's inputs in as `props`, calls `componentDidUpdate`
 * when they change, and returns the view model as a signal.
 */
export class DcLogic<P extends Record<string, any> = any, S extends Record<string, any> = any> {
  props = {} as P;
  state = {} as S;
  readonly version: WritableSignal<number> = signal(0);

  setState(patch: Partial<S> | ((s: S, p: P) => Partial<S>)): void {
    const next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    if (!next) return;
    this.state = { ...this.state, ...next };
    this.version.update((v) => v + 1);
  }

  componentDidUpdate?(prevProps: P, prevState?: S): void;
  componentDidMount?(): void;

  renderVals(): any {
    return {};
  }
}

export function bindLogic<P extends Record<string, any>, L extends DcLogic<P>>(
  logic: L,
  props: Signal<P>,
): Signal<any> {
  let prev: P | null = null;
  effect(() => {
    const p = props();
    untracked(() => {
      const before = prev;
      logic.props = p;
      prev = p;
      if (before) logic.componentDidUpdate?.(before);
      else logic.componentDidMount?.();
    });
  });
  return computed(() => {
    logic.version();
    logic.props = props();
    return logic.renderVals();
  });
}
