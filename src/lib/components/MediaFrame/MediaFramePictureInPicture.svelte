<script lang="ts">
	import { mdiPictureInPictureTopRight } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { usePip } from '#lib/pip/context.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { onMount } from 'svelte'

	import type { MediaFramePictureInPicture } from './media-frame-capture'

	import HeldBack from '../HeldBack.svelte'
	import { useMediaFrame } from './media-frame-context.svelte'
	import { useReportedError } from './use-reported-error.svelte'

	interface Props {
		pictureInPicture: MediaFramePictureInPicture
	}

	const { pictureInPicture }: Props = $props()

	const frame = useMediaFrame('PictureInPicture')

	// With no `WidgetsProvider` above the frame, picture-in-picture hides instead of throwing.
	const pip = usePip()

	// Firefox plays any video in picture-in-picture natively, so it gets no button of its own.
	// `navigator` is read after mount, so the part still renders where there is none.
	let isFirefox = $state<boolean>()
	onMount(() => {
		isFirefox = navigator.userAgent.toLowerCase().includes('firefox')
	})

	const isLoading = $derived(pip?.readyState === 'loading' && pip.key === pictureInPicture.key)

	let pictureInPictureError = $state<Error | null>(null)

	useReportedError(() => pictureInPictureError)

	$effect(() => {
		if (isLoading) frame.setStatus('Loading picture-in-picture')
	})

	const blockedReason = $derived(
		frame.notStartedReason ??
			(isLoading ? 'Wait for picture-in-picture to finish loading.' : undefined)
	)

	const togglePictureInPicture = async () => {
		if (!pip || blockedReason !== undefined) return
		const { key, camera, stream } = pictureInPicture
		try {
			if (stream) pip.setStream(key, stream() ?? null)
			await pip.toggle(key, camera)
			pictureInPictureError = pip.error ?? null
		} catch (error) {
			pictureInPictureError = toError(error)
		}
		if (pictureInPictureError) frame.setStatus('Picture-in-picture failed')
		else frame.setStatus('')
	}
</script>

{#if pip && isFirefox === false}
	<HeldBack reason={blockedReason}>
		{#snippet children(heldBack)}
			<button
				type="button"
				class="button button-xs"
				{...heldBack}
				onclick={togglePictureInPicture}
			>
				{#if isLoading}
					<span
						class="progress-dots"
						aria-hidden="true"
					></span>
				{:else}
					<Icon
						icon={mdiPictureInPictureTopRight}
						size="sm"
					/>
				{/if}
				Picture-in-picture
			</button>
		{/snippet}
	</HeldBack>
{/if}
