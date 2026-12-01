import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DsCard } from './card.component';
import { DsIcon } from './icon.component';

/**
 * Angular port of the design system's StatCard. `deltaDirection` sets colour, not meaning: pass `up` (green)
 * when the change is good news, even for a falling cost. Sparkline trends are not ported (this app has none).
 */
@Component({
  selector: 'ds-stat-card',
  imports: [DsCard, DsIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ds-card padding="var(--space-4) var(--space-5)" class="sc">
      <div class="top">
        <span class="label">{{ label() }}</span>
        @if (icon()) {
          <ds-icon [name]="icon()!" [size]="16" color="var(--text-subtle)" />
        }
      </div>
      <div class="row">
        <span class="value tabular">{{ value() }}</span>
        @if (delta()) {
          <span class="delta" [class.delta--down]="deltaDirection() !== 'up'">
            <ds-icon
              [name]="deltaDirection() === 'up' ? 'trend-up' : 'trend-down'"
              [size]="12"
              color="currentColor"
            />
            {{ delta() }}
          </span>
        }
      </div>
      @if (footnote()) {
        <span class="foot">{{ footnote() }}</span>
      }
    </ds-card>
  `,
  styles: `
    :host {
      display: grid;
      min-width: 0;
    }
    .sc {
      display: grid;
      gap: var(--space-2);
      align-content: start;
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }
    .label {
      font: var(--weight-semibold) var(--size-eyebrow)/1 var(--font-sans);
      letter-spacing: var(--tracking-eyebrow);
      text-transform: uppercase;
      color: var(--text-subtle);
    }
    .row {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .value {
      font: var(--weight-bold) var(--space-7)/var(--space-8) var(--font-mono);
      color: var(--text-strong);
    }
    .delta {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      font: var(--type-label);
      font-size: var(--size-body-xs);
      color: var(--status-success-text);
    }
    .delta--down {
      color: var(--status-danger-text);
    }
    .foot {
      font: var(--type-body-sm);
      color: var(--text-muted);
    }
  `,
})
export class DsStatCard {
  readonly label = input.required<string>();
  readonly value = input<string | number>();
  readonly delta = input<string>();
  readonly deltaDirection = input<'up' | 'down'>('up');
  readonly footnote = input<string>();
  readonly icon = input<string>();
}
