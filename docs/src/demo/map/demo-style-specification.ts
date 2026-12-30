import { themeColor } from '@viamrobotics/tailwind-config/theme-color'
import type { BackgroundLayerSpecification, StyleSpecification } from 'maplibre-gl'

/** The layer id prime-map's `MapLibre` shows and hides when Satellite view toggles. */
const SATELLITE_LAYER_ID = 'satellite'

const STYLE_VERSION = 8

function backgroundLayer(
	id: string,
	color: string | undefined,
	isVisible: boolean
): BackgroundLayerSpecification {
	return {
		id,
		type: 'background',
		layout: { visibility: isVisible ? 'visible' : 'none' },
		paint: color === undefined ? {} : { 'background-color': color },
	}
}

/**
 * Stands in for prime-map's `resolveStyleSpecification` on the docs site, so a map loads no tiles
 * and makes no network request. It draws a plain ground color, and a second plain layer that
 * Satellite view shows in place of imagery. It takes the same arguments and ignores the provider,
 * key, and zoom, which only pick tile sources.
 */
export async function resolveStyleSpecification(
	_provider: string,
	_apiKey?: string,
	_maxZoom?: number,
	satelliteMode = false
): Promise<StyleSpecification> {
	return {
		version: STYLE_VERSION,
		sources: {},
		layers: [
			backgroundLayer('ground', themeColor('--color-gray-1'), true),
			backgroundLayer(SATELLITE_LAYER_ID, themeColor('--color-gray-4'), satelliteMode),
		],
	}
}
