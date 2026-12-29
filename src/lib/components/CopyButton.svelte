<script lang="ts">
	import { mdiContentCopy } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	import {
		COPY_RESULT_ICON,
		COPY_RESULT_TEXT,
		type CopyResult,
		RESULT_MS,
	} from './clipboard-result.ts'

	interface Props {
		data: string
		ariaLabel?: string
	}

	const { data, ariaLabel = 'Copy to clipboard' }: Props = $props()

	let resultTimer: ReturnType<typeof setTimeout> | undefined

	let result = $state<CopyResult>()

	const icon = $derived(result === undefined ? mdiContentCopy : COPY_RESULT_ICON[result])
	const announcement = $derived(result === undefined ? '' : COPY_RESULT_TEXT[result])

	export function copyToClipboard(copiedData: string) {
		return globalThis.navigator.clipboard.writeText(copiedData)
	}

	function showResult(next: CopyResult) {
		result = next
		clearTimeout(resultTimer)
		resultTimer = setTimeout(() => {
			result = undefined
		}, RESULT_MS)
	}

	async function onclick(event: Event) {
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
