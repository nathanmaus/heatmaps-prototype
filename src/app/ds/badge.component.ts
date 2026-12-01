import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DsIcon } from './icon.component';

export type DsBadgeTone = 'neutral' | 'brand' | 'accent' | 'ai' | 'inverse' | 'warning';

/** Angular port of the design system's Badge: a label on the thing it sits on. Not a status (that is a StatusPill). */
@Component({
  selector: 'ds-badge',
  imports: [DsIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="'badge badge--' + tone()" [class.badge--upper]="uppercase()">
      @if (icon()) {
        <ds-icon [name]="icon()!" [size]="12" color="currentColor" />
      }
      <ng-content />
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      height: 28px;
      box-sizing: border-box;
      padding: 0 var(--space-3);
      border-radius: var(--radius-pill);
      white-space: nowrap;
      border: none;
      font: var(--weight-semibold) var(--size-body-xs)/1 var(--font-sans);
      letter-spacing: -0.005em;
    }
    .badge--upper {
      font: var(--type-eyebrow);
      letter-spacing: var(--tracking-eyebrow);
      text-transform: uppercase;
    }
    .badge--neutral {
      background: var(--status-neutral-bg);
      color: var(--status-neutral-text);
      border: var(--border-width) solid var(--border-subtle);
    }
    .badge--brand {
      background: var(--surface-brand-subtle);
      color: var(--status-info-text);
      border: var(--border-width) solid var(--border-brand-subtle);
    }
    .badge--accent,
    .badge--ai {
      background: var(--surface-accent-subtle);
      color: var(--text-accent);
    }
    .badge--inverse {
      background: var(--surface-inverse-subtle);
      color: var(--text-inverse);
    }
    .badge--warning {
      background: var(--status-warning-bg);
      color: var(--status-warning-text);
    }
  `,
})
export class DsBadge {
  readonly tone = input<DsBadgeTone>('neutral');
  readonly icon = input<string>();
  readonly uppercase = input(false);
}
