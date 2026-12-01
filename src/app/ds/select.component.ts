import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DsIcon } from './icon.component';

export interface DsOption {
  value: string;
  label: string;
}

/**
 * Angular port of the design system's Select (single choice): a native <select> in the field shell, 44px tall,
 * with the chevron-down caret. Native so it is keyboard- and screen-reader-correct and a scroll wheel on iOS.
 */
@Component({
  selector: 'ds-select',
  imports: [DsIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The id belongs on the native <select> (the Field's label points at it), not on this wrapper.
  host: { '[attr.id]': 'null' },
  template: `
    <div class="shell" [class.shell--disabled]="disabled()">
      <select
        [attr.id]="id()"
        [disabled]="disabled()"
        (change)="valueChange.emit($any($event.target).value)"
      >
        @if (placeholder()) {
          <option value="" [selected]="!value()">{{ placeholder() }}</option>
        }
        @for (o of options(); track o.value) {
          <option [value]="o.value" [selected]="o.value === value()">{{ o.label }}</option>
        }
      </select>
      <ds-icon name="chevron-down" [size]="16" color="var(--text-subtle)" />
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .shell {
      display: flex;
      align-items: center;
      height: var(--field-height);
      padding: 0 var(--space-3) 0 var(--space-4);
      background: var(--surface-card);
      border: var(--border-width) solid var(--border-default);
      border-radius: var(--radius-control);
      transition: var(--transition-control);
    }
    .shell:focus-within {
      border-color: var(--border-brand);
      box-shadow: var(--ring-focus);
    }
    .shell--disabled {
      background: var(--surface-sunken);
    }
    select {
      flex: 1;
      min-width: 0;
      appearance: none;
      border: none;
      outline: none;
      background: transparent;
      cursor: pointer;
      font: var(--type-body);
      font-size: var(--size-body-md);
      color: var(--text-strong);
    }
    select:focus-visible {
      box-shadow: none;
    }
    select:disabled {
      cursor: not-allowed;
    }
  `,
})
export class DsSelect {
  readonly id = input<string>();
  readonly options = input<DsOption[]>([]);
  readonly value = input<string>();
  readonly placeholder = input<string>();
  readonly disabled = input(false);
  readonly valueChange = output<string>();
}
