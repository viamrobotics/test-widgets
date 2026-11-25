import { render, screen } from '@testing-library/svelte'
import { tick } from 'svelte'
import { describe, expect, it } from 'vitest'

import Host from './__fixtures__/MediaFrameHost.svelte'

const PNG_CAPTURE = { binaryData: new Uint8Array([1]), mimeType: 'image/png' }

describe('MediaFrame outside a pip provider', () => {
	it('hides picture-in-picture instead of throwing when the host sets it', async () => {
		render(Host, {
			props: {
				label: 'CaptureAllFromCamera',
				withPip: false,
				screenshot: async () => PNG_CAPTURE,
				pictureInPicture: { key: 'vision-1-capture' },
			},
		})

		await tick()

		expect(screen.getByRole('button', { name: 'Screenshot' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Picture-in-picture' })).not.toBeInTheDocument()
	})
})
