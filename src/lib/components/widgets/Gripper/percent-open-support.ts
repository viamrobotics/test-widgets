/** Said where a percent open widget is held back because the gripper does not support it. */
export const PERCENT_OPEN_UNSUPPORTED_HINT = 'This gripper does not support percent open.'

/** Whether the gripper takes `setPercentOpen` and `getPercentOpen`, or `unknown` while its properties load. */
export type PercentOpenSupport = 'unknown' | 'supported' | 'unsupported'

interface PropertiesRead {
	data: { percentOpenSupported: boolean } | undefined
	isError: boolean
}

/**
 * Reads percent-open support from a `getProperties` query. A failed read counts as unsupported,
 * since a viam-server older than percent open answers gripper `GetProperties` with Unimplemented.
 */
export function readPercentOpenSupport({ data, isError }: PropertiesRead): PercentOpenSupport {
	if (data !== undefined) return data.percentOpenSupported ? 'supported' : 'unsupported'
	return isError ? 'unsupported' : 'unknown'
}
