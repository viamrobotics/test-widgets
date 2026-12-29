<script lang="ts">
	import type { ClassValue } from 'svelte/elements'

	import { mdiContentCopy } from '@mdi/js'
	import { Banner, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import { untrack } from 'svelte'

	import {
		COPY_RESULT_ICON,
		COPY_RESULT_TEXT,
		type CopyResult,
		RESULT_MS,
	} from '../clipboard-result'
	import { useSectionErrorReporter } from './section-error-reporter'

	interface Props {
		error: Error | null | undefined
		/** Id of the inline line rendered outside a section, for an `aria-describedby` that points at it. */
		id?: string
		/** Classes for the inline line rendered outside a section. */
		class?: ClassValue
	}

	const defaultId = $props.id()

	const { error, id = `error_${defaultId}`, class: className }: Props = $props()

	let copyResultTimer: ReturnType<typeof setTimeout> | undefined

	const readReporter = useSectionErrorReporter()

	let copyResult = $state<CopyResult>()

	const reporter = $derived(readReporter?.())
	const errorText = $derived(error?.name && error.message ? `${error.name}: ${error.message}` : '')

	$effect(() => {
		const current = reporter
		// Registering writes the section's error set, so it must not subscribe this effect to it.
		return untrack(() => current?.report(() => error ?? null))
	})

	const copyIcon = $derived(
		copyResult === undefined ? mdiContentCopy : COPY_RESULT_ICON[copyResult]
	)
	const copyResultText = $derived(copyResult === undefined ? '' : COPY_RESULT_TEXT[copyResult])

	function showCopyResult(next: CopyResult) {
		copyResult = next
		clearTimeout(copyResultTimer)
		copyResultTimer = setTimeout(() => {
			copyResult = undefined
		}, RESULT_MS)
	}

	async function copyErrorToClipboard() {
		try {
			await globalThis.navigator.clipboard.writeText(errorText)
		} catch {
			showCopyResult('failed')
			return
		}

		showCopyResult('copied')
	}

	$effect(() => () => {
		clearTimeout(copyResultTimer)
	})
</script>

<!--
	Adds `error` to the enclosing section's indicator. Outside a section that shows errors, such as
	a form rendered on its own, it falls back to an inline error line with a copy button.
-->
{#if !reporter && errorText}
	<!-- Outside the banner, which is an alert and would read the whole error again. -->
	<span
		class="sr-only"
		aria-live="polite"
	>
		{copyResultText}
	</span>
	<Banner variant="danger">
		<Banner.Description
			{id}
			class={['font-roboto-mono min-w-0 overflow-auto text-xs wrap-break-word', className]}
		>
			{errorText}
		</Banner.Description>
		<Banner.Actions>
			<Tooltip>
				<Tooltip.Trigger class="flex shrink-0">
					<button
						aria-label="Copy error"
						class="icon-button"
						type="button"
						onclick={copyErrorToClipboard}
					>
						<Icon icon={copyIcon} />
					</button>
				</Tooltip.Trigger>
				<Tooltip.Content>{copyResultText || 'Copy error'}</Tooltip.Content>
			</Tooltip>
		</Banner.Actions>
	</Banner>
{/if}
