import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Angular port of the design system's Card: white, 16px radius, 1px border-subtle and shadow-sm together. */
@Component({
  selector: 'ds-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    '[class]': "'card card--' + tone()",
    '[class.card--interactive]': 'interactive()',
    '[style.padding]': 'padding()',
  },
  styles: `
    :host {
      display: block;
      box-sizing: border-box;
      min-width: 0;
      border-radius: var(--radius-card);
      box-shadow: var(--shadow-sm);
      transition: var(--transition-surface);
    }
    :host(.card--default) {
      background: var(--surface-card);
      border: var(--border-width) solid var(--border-subtle);
      color: var(--text-body);
    }
    :host(.card--sunken) {
      background: var(--surface-sunken);
      border: var(--border-width) solid var(--border-subtle);
      color: var(--text-body);
    }
    :host(.card--brand) {
      background: var(--surface-brand-subtle);
      border: var(--border-width) solid var(--border-brand-subtle);
      color: var(--text-brand);
    }
    :host(.card--interactive) {
      cursor: pointer;
    }
    :host(.card--interactive:hover) {
      box-shadow: var(--shadow-md);
      transform: translateY(-2px);
    }
  `,
})
export class DsCard {
  readonly padding = input('var(--card-pad)');
  readonly tone = input<'default' | 'sunken' | 'brand'>('default');
  readonly interactive = input(false);
}
