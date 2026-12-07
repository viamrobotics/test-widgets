import { HEIGHT_BAND_PX, WIDTH_CLASS_PX } from '#lib/widget-size.js'

import type { PaneSize } from './layout-minimum'
import type { ResourcePane } from './resource-pane'

// resource-pane-frame.svelte: the frame's 1 px `border` on each side.
const PANE_BORDERS = 2

// resource-pane-frame.svelte: the body's `p-2` on each side, around the widget's box.
const PANE_BODY_PADDING = 16

// resource-pane-frame.svelte: the header's `py-1` around its `size-6` buttons, plus its 1 px `border-b`.
const PANE_HEADER_HEIGHT = 33

// A stacked pane's header holds the tab strip. Its `file-tab` is 35 px tall, so the header is `py-1`
// around 35 px plus the 1 px `border-b`.
const STACKED_PANE_HEADER_HEIGHT = 44

/** The narrowest the widget in a pane's body lays out, from its width class floor. */
export function resourcePaneBodyMinWidth(pane: ResourcePane): number {
	return WIDTH_CLASS_PX[pane.definition.size.width.min]
}

/** The widest the widget in a pane's body adds anything but empty space, or undefined for `fill`. */
export function resourcePaneBodyMaxWidth(pane: ResourcePane): number | undefined {
	const { max } = pane.definition.size.width
	return max === 'fill' ? undefined : WIDTH_CLASS_PX[max]
}

/**
 * The smallest a resource pane snaps to before its body scrolls: the widget's class floor and band
 * plus the body's padding and the frame's borders and header. A stacked pane's header is taller, for its tab strip.
 */
export function resourcePaneMinimum(pane: ResourcePane, isStacked = false): PaneSize {
	return {
		width: resourcePaneBodyMinWidth(pane) + PANE_BODY_PADDING + PANE_BORDERS,
		height:
			bodyMinHeight(pane) +
			PANE_BODY_PADDING +
			(isStacked ? STACKED_PANE_HEADER_HEIGHT : PANE_HEADER_HEIGHT) +
			PANE_BORDERS,
	}
}

// The height band's px. An `xl` widget scrolls, so it floors at the `lg` band.
function bodyMinHeight(pane: ResourcePane): number {
	const { height } = pane.definition.size
	return height === 'xl' ? HEIGHT_BAND_PX.lg : HEIGHT_BAND_PX[height]
}
