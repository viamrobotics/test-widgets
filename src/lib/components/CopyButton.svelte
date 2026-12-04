<script lang="ts">
	import { mdiCheck, mdiClose, mdiContentCopy } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	interface Props {
		data: string
		ariaLabel?: string
	}

	const { data, ariaLabel = 'Copy to clipboard' }: Props = $props()

	type CopyResult = 'copied' | 'failed'

	const RESULT_MS = 750
	const RESULT_TEXT: Record<CopyResult, string> = { copied: 'Copied', failed: 'Copy failed' }
	const RESULT_ICON: Record<CopyResult, string> = { copied: mdiCheck, failed: mdiClose }

	let result = $state<CopyResult>()
	let resultTimer: ReturnType<typeof setTimeout> | undefined

	const icon = $derived(result === undefined ? mdiContentCopy : RESULT_ICON[result])
	const announcement = $derived(result === undefined ? '' : RESULT_TEXT[result])

	export const copyToClipboard = (copiedData: string) =>
		globalThis.navigator.clipboard.writeText(copiedData)

	const showResult = (next: CopyResult) => {
		result = next
		clearTimeout(resultTimer)
		resultTimer = setTimeout(() => {
			result = undefined
		}, RESULT_MS)
	}

	const handleCopyClick = async (event: Event) => {
		event.stopPropagation()
		event.preventDefault()
		try {
			await copyToClipboard(data)
		} catch {
			showResult('failed')
			return
		}
		showResult('copied')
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
			onclick={handleCopyClick}
		>
			<Icon
				{icon}
				size="sm"
			/>
		</button>
	</Tooltip.Trigger>
	<Tooltip.Content>{announcement || ariaLabel}</Tooltip.Content>
</Tooltip>
