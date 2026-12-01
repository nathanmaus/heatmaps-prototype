import { computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import type { Theme } from './types';

/**
 * The prototype's tweaks, read from the address bar so there is no prototype UI on the page:
 *   ?theme=dark        Light / Dark
 *   ?data=empty        Has revenue / No revenue yet
 *   ?states=one        Org works in multiple states (default) / one state
 *   ?reset=<anything>  Reset prototype: change the value (or reload) to return everything to its starting state
 */
export function prototypeSettings() {
  const params = toSignal(inject(ActivatedRoute).queryParamMap);
  return {
    theme: computed<Theme>(() => (params()?.get('theme') === 'dark' ? 'Dark' : 'Light')),
    empty: computed(() => params()?.get('data') === 'empty'),
    multiState: computed(() => params()?.get('states') !== 'one'),
    reset: computed(() => params()?.get('reset') ?? ''),
  };
}
