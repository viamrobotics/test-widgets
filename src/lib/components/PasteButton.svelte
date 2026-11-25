<script lang="ts">
	import { mdiCheck, mdiClose, mdiContentPaste } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	interface Props {
		onPaste: (data: string) => boolean
		ariaLabel?: string
	}

	const { onPaste, ariaLabel = 'Paste from clipboard' }: Props = $props()

	type PasteResult = 'pasted' | 'failed'

	const RESULT_MS = 750
	const RESULT_TEXT: Record<PasteResult, string> = { pasted: 'Pasted', failed: 'Paste failed' }
	const RESULT_ICON: Record<PasteResult, string> = { pasted: mdiCheck, failed: mdiClose }

	let result = $state<PasteResult>()
	let resultTimer: ReturnType<typeof setTimeout> | undefined

	const icon = $derived(result === undefined ? mdiContentPaste : RESULT_ICON[result])
	const announcement = $derived(result === undefined ? '' : RESULT_TEXT[result])

	const showResult = (next: PasteResult) => {
		result = next
		clearTimeout(resultTimer)
		resultTimer = setTimeout(() => {
			result = undefined
		}, RESULT_MS)
	}

	const readClipboard = async () => {
		try {
			return await globalThis.navigator.clipboard.readText()
		} catch {
			return undefined
		}
	}

	const handlePasteClick = async (event: Event) => {
		event.stopPropagation()
		event.preventDefault()
		const data = await readClipboard()
		if (data === undefined) {
			showResult('failed')
			return
		}
		showResult(onPaste(data) ? 'pasted' : 'failed')
	}

	$effect(() => () => {
		clearTimeout(resultTimer)
	})
</script>

<span
	aria-live="polite"
	class="sr-only">{announcement}</span
>
<Tooltip>
	<Tooltip.Trigger>
		<button
			type="button"
			class="icon-button size-6"
			aria-label={ariaLabel}
			onclick={handlePasteClick}
		>
			<Icon
				{icon}
				size="sm"
			/>
		</button>
	</Tooltip.Trigger>
	<Tooltip.Content>{announcement || ariaLabel}</Tooltip.Content>
</Tooltip>
