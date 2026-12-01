import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICON_SVG } from './icon-data';

/** Legacy names the design system still accepts, mapped to library names (same table as the React Icon). */
const ICON_ALIAS: Record<string, string> = {
  'trending-up': 'trend-up',
  'trending-down': 'trend-down',
  'map-pin': 'pin',
};

const warned = new Set<string>();
const cache: Record<string, string> = {};

function iconUrl(name: string): string {
  const key = ICON_SVG[name] ? name : ICON_ALIAS[name];
  if (key && ICON_SVG[key]) {
    return (cache[key] ??=
      `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(ICON_SVG[key])}")`);
  }
  if (!warned.has(name)) {
    warned.add(name);
    console.warn(
      `[SubHub Icon] "${name}" is not in this app's icon set, so the placeholder glyph is showing. ` +
        'Add it to scripts/sync-icons.mjs if it is in the SubHub Icon Library; otherwise ask Nathan Maus to have it drawn in Figma.',
    );
  }
  return (cache['placeholder'] ??=
    `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(ICON_SVG['placeholder'])}")`);
}

/**
 * Angular port of the design system's Icon: one glyph from the SubHub Icon Library, drawn as a CSS mask so it
 * takes its colour from `color` (default `var(--icon-default)`; pass "currentColor" beside a label).
 */
@Component({
  selector: 'ds-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  host: {
    'aria-hidden': 'true',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.background-color]': 'color()',
    '[style.mask-image]': 'url()',
    '[style.-webkit-mask-image]': 'url()',
  },
  styles: `
    :host {
      display: inline-block;
      flex: 0 0 auto;
      mask-repeat: no-repeat;
      -webkit-mask-repeat: no-repeat;
      mask-size: contain;
      -webkit-mask-size: contain;
      mask-position: center;
      -webkit-mask-position: center;
    }
  `,
})
export class DsIcon {
  readonly name = input.required<string>();
  readonly size = input(20);
  readonly color = input('var(--icon-default)');
  protected readonly url = computed(() => iconUrl(this.name()));
}
