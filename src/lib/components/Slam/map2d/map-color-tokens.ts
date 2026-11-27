import type { ThemeColorName } from '@viamrobotics/tailwind-config/theme-color'

/** The theme tokens the map's grid and axes draw in. The legend names the axes in the same ones. */
export const MAP_COLOR_TOKENS = {
	gridCell: '--color-gray-3',
	gridSection: '--color-gray-4',
	xAxis: '--color-danger-bright',
	yAxis: '--color-success-bright',
	zAxis: '--color-info-bright',
} as const satisfies Record<string, ThemeColorName>
