import { MISSING_VALUE } from '#lib/components/missing-value.js'
import { formatNumeric } from '#lib/format.js'

// IsPowered's power_pct arrives as a fraction from 0 to 1.
const PERCENT_PER_FRACTION = 100
const POWER_DECIMAL_PLACES = 1
const POSITION_DECIMAL_PLACES = 4

/** The power readout: the percent while powered, the missing value while not. */
export function formatPowerReadout(isPowered: boolean, powerFraction: number): string {
	return isPowered
		? `${formatNumeric(powerFraction * PERCENT_PER_FRACTION, POWER_DECIMAL_PLACES)}%`
		: MISSING_VALUE
}

/** A GetPosition value in revolutions. */
export function formatPositionReadout(revolutions: number): string {
	return formatNumeric(revolutions, POSITION_DECIMAL_PLACES)
}
