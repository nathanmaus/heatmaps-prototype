import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface DsTab {
  value: string;
  label: string;
  count?: number;
}

/** Angular port of the design system's Tabs. */
@Component({
  selector: 'ds-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabs" role="tablist">
      @for (t of tabs(); track t.value) {
        <button
          type="button"
          role="tab"
          class="tab"
          [class.tab--on]="t.value === value()"
          [attr.aria-selected]="t.value === value()"
          (click)="valueChange.emit(t.value)"
        >
          {{ t.label }}
          @if (t.count !== undefined) {
            <span class="count tabular">{{ t.count }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    .tabs {
      display: flex;
      gap: var(--space-6);
      border-bottom: var(--border-width) solid var(--border-subtle);
      overflow-x: auto;
    }
    .tab {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      padding: 0 0 var(--space-3);
      background: none;
      border: none;
      cursor: pointer;
      white-space: nowrap;
      font: var(--weight-semibold) var(--size-label)/1 var(--font-sans);
      color: var(--text-muted);
      transition: var(--transition-control);
    }
    .tab--on {
      color: var(--text-strong);
      box-shadow: inset 0 -2px 0 0 var(--action-primary);
    }
    .count {
      font: var(--type-mono);
      font-size: var(--size-body-xs);
      padding: var(--space-1) var(--space-2);
      border-radius: var(--radius-pill);
      color: var(--text-subtle);
      background: var(--surface-hover);
    }
    .tab--on .count {
      color: var(--status-info-text);
      background: var(--status-info-bg);
    }
  `,
})
export class DsTabs {
  readonly tabs = input<DsTab[]>([]);
  readonly value = input<string>();
  readonly valueChange = output<string>();
}
