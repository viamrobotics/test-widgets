<script lang="ts">
	import { mdiContentPaste } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	import {
		PASTE_RESULT_ICON,
		PASTE_RESULT_TEXT,
		type PasteResult,
		RESULT_MS,
	} from './clipboard-result.ts'

	interface Props {
		ariaLabel?: string
		onpaste: (data: string) => boolean
	}

	const { onpaste, ariaLabel = 'Paste from clipboard' }: Props = $props()

	let resultTimer: ReturnType<typeof setTimeout> | undefined

	let result = $state<PasteResult>()

	const icon = $derived(result === undefined ? mdiContentPaste : PASTE_RESULT_ICON[result])
	const announcement = $derived(result === undefined ? '' : PASTE_RESULT_TEXT[result])

	function showResult(next: PasteResult) {
		result = next
		clearTimeout(resultTimer)
		resultTimer = setTimeout(() => {
			result = undefined
		}, RESULT_MS)
	}

	async function readClipboard() {
		try {
			return await globalThis.navigator.clipboard.readText()
		} catch {
			return undefined
		}
	}

	async function onclick(event: Event) {
		event.stopPropagation()
		event.preventDefault()
		const data = await readClipboard()
		if (data === undefined) {
			showResult('failed')
			return
		}

		showResult(onpaste(data) ? 'pasted' : 'failed')
	}

	$effect(() => () => {
		clearTimeout(resultTimer)
	})
</script>

<span
	class="sr-only"
	aria-live="polite"
>
	{announcement}
</span>
<Tooltip closeOnClick={false}>
	<Tooltip.Trigger class="flex shrink-0">
		<button
			aria-label={ariaLabel}
			class="icon-button size-6"
			type="button"
			{onclick}
		>
			<Icon
				{icon}
				size="sm"
				class={result === 'failed' ? 'text-danger-dark' : undefined}
			/>
		</button>
	</Tooltip.Trigger>
	<Tooltip.Content>{announcement || ariaLabel}</Tooltip.Content>
</Tooltip>
