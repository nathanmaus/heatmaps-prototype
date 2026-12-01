import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Angular port of the design system's Field: a label above a control, with an optional hint or error. */
@Component({
  selector: 'ds-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (label()) {
      <label [attr.for]="htmlFor()"
        >{{ label() }}
        @if (required()) {
          <span class="req">*</span>
        }
      </label>
    }
    <ng-content />
    @if (error()) {
      <span class="msg msg--error">{{ error() }}</span>
    } @else if (hint()) {
      <span class="msg">{{ hint() }}</span>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      min-width: 0;
    }
    label {
      font: var(--type-label);
      color: var(--text-strong);
    }
    .req {
      color: var(--status-danger-text);
      margin-left: var(--space-1);
    }
    .msg {
      font: var(--type-body-sm);
      color: var(--text-muted);
    }
    .msg--error {
      color: var(--status-danger-text);
    }
  `,
})
export class DsField {
  readonly label = input<string>();
  readonly htmlFor = input<string>();
  readonly hint = input<string>();
  readonly error = input<string>();
  readonly required = input(false);
}
