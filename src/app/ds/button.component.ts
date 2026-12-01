import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DsIcon } from './icon.component';

export type DsButtonVariant = 'primary' | 'secondary' | 'dark' | 'accent' | 'ghost';
export type DsButtonSize = 'sm' | 'md' | 'lg';

/** Angular port of the design system's Button. Labels are Poppins Medium; sentence case. */
@Component({
  selector: 'ds-button',
  imports: [DsIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [attr.type]="type()"
      [disabled]="disabled()"
      [attr.aria-label]="ariaLabel()"
      [class]="'btn btn--' + variant() + ' btn--' + size()"
      [class.btn--full]="fullWidth()"
    >
      @if (icon()) {
        <ds-icon [name]="icon()!" [size]="iconSize()" color="currentColor" />
      }
      <ng-content />
      @if (iconTrailing()) {
        <ds-icon [name]="iconTrailing()!" [size]="iconSize()" color="currentColor" />
      }
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    :host:has(.btn--full) {
      display: flex;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      box-sizing: border-box;
      white-space: nowrap;
      letter-spacing: 0.002em;
      border-radius: var(--radius-control);
      border: var(--border-width) solid transparent;
      cursor: pointer;
      box-shadow: var(--shadow-xs);
      transition:
        var(--transition-control),
        transform var(--duration-instant) var(--ease-standard);
    }
    .btn:active:not(:disabled) {
      transform: scale(var(--press-scale));
    }
    .btn--full {
      width: 100%;
    }
    .btn--sm {
      height: var(--control-height-sm);
      padding: 0 var(--space-3);
      font: var(--weight-medium) var(--size-body-xs)/1 var(--font-display);
    }
    .btn--md {
      height: var(--control-height);
      padding: 0 var(--space-5);
      font: var(--weight-medium) var(--size-body-sm)/1 var(--font-display);
    }
    .btn--lg {
      height: var(--control-height-lg);
      padding: 0 var(--space-6);
      font: var(--weight-medium) var(--size-body-md)/1 var(--font-display);
    }
    .btn--primary {
      background: var(--action-primary);
      color: var(--text-on-brand);
    }
    .btn--primary:hover {
      background: var(--action-primary-hover);
    }
    .btn--secondary {
      background: var(--surface-card);
      color: var(--text-strong);
      border-color: var(--border-default);
    }
    .btn--secondary:hover {
      background: var(--surface-hover);
    }
    .btn--dark {
      background: var(--action-secondary);
      color: var(--text-on-brand);
    }
    .btn--dark:hover {
      background: var(--action-secondary-hover);
    }
    .btn--accent {
      background: var(--action-accent);
      color: var(--text-on-accent);
    }
    .btn--accent:hover {
      background: var(--action-accent-hover);
    }
    .btn--ghost {
      background: transparent;
      color: var(--text-link);
      box-shadow: none;
    }
    .btn--ghost:hover {
      background: var(--surface-brand-subtle);
    }
    .btn:disabled {
      background: var(--action-disabled-bg);
      color: var(--action-disabled-text);
      box-shadow: none;
      cursor: not-allowed;
    }
  `,
})
export class DsButton {
  readonly variant = input<DsButtonVariant>('primary');
  readonly size = input<DsButtonSize>('md');
  readonly icon = input<string>();
  readonly iconTrailing = input<string>();
  readonly disabled = input(false);
  readonly fullWidth = input(false);
  readonly type = input<'button' | 'submit'>('button');
  readonly ariaLabel = input<string>();
  protected readonly iconSize = computed(() => (this.size() === 'lg' ? 20 : 16));
}
