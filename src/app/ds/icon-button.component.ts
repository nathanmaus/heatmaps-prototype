import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DsIcon } from './icon.component';

/** Angular port of the design system's IconButton (sm 32px, md 40px, lg 48px). `label` is required: it is the accessible name. */
@Component({
  selector: 'ds-icon-button',
  imports: [DsIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      [disabled]="disabled()"
      [class]="'ib ib--' + variant() + ' ib--' + size()"
    >
      <ds-icon [name]="icon()" [size]="size() === 'sm' ? 16 : 20" color="currentColor" />
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .ib {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      border-radius: var(--radius-control);
      border: var(--border-width) solid transparent;
      cursor: pointer;
      transition: var(--transition-control);
    }
    .ib--sm {
      width: var(--control-height-sm);
      height: var(--control-height-sm);
    }
    .ib--md {
      width: var(--space-8);
      height: var(--space-8);
    }
    .ib--lg {
      width: var(--space-9);
      height: var(--space-9);
    }
    /* A full 44px target (the prototype's Refresh button): the design system has no 44px size yet. */
    .ib--field {
      width: var(--field-height);
      height: var(--field-height);
    }
    .ib--quiet {
      background: transparent;
      color: var(--text-muted);
    }
    .ib--quiet:hover {
      background: var(--surface-hover);
    }
    .ib--outline {
      background: var(--surface-card);
      color: var(--text-body);
      border-color: var(--border-default);
    }
    .ib--outline:hover {
      background: var(--surface-sunken);
    }
    .ib--solid {
      background: var(--action-primary);
      color: var(--text-on-brand);
    }
    .ib--solid:hover {
      background: var(--action-primary-hover);
    }
    .ib:disabled {
      background: var(--action-disabled-bg);
      color: var(--action-disabled-text);
      cursor: not-allowed;
    }
  `,
})
export class DsIconButton {
  readonly icon = input.required<string>();
  readonly label = input.required<string>();
  /** `field` is not in the design system: it matches the 44px field height (see README, design system gaps). */
  readonly size = input<'sm' | 'md' | 'lg' | 'field'>('md');
  readonly variant = input<'quiet' | 'outline' | 'solid'>('quiet');
  readonly disabled = input(false);
}
