import '@viamrobotics/tailwind-config/fonts'
import { beforeAll } from 'vitest'

const PUBLIC_SANS = '"Public Sans Variable"'

document.body.style.fontFamily = `${PUBLIC_SANS}, sans-serif`

beforeAll(async () => {
	const faces = await document.fonts.load(`12px ${PUBLIC_SANS}`)
	if (faces.length === 0)
		throw new Error('Public Sans did not load, so layout specs would measure a fallback font')
})
