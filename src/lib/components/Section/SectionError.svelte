<script lang="ts">
	import type { ClassValue } from 'svelte/elements'

	import { Banner } from '@viamrobotics/prime-ui'
	import { untrack } from 'svelte'

	import CopyButton from '../CopyButton.svelte'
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

	const readReporter = useSectionErrorReporter()

	const reporter = $derived(readReporter?.())
	const errorText = $derived(error?.name && error.message ? `${error.name}: ${error.message}` : '')

	$effect(() => {
		const current = reporter
		// Registering writes the section's error set, so it must not subscribe this effect to it.
		return untrack(() => current?.report(() => error ?? null))
	})
</script>

<!--
	Adds `error` to the enclosing section's indicator. Outside a section that shows errors, such as
	a form rendered on its own, it falls back to an inline error line with a copy button.
-->
{#if !reporter && errorText}
	<Banner variant="danger">
		<Banner.Description
			{id}
			class={['font-roboto-mono min-w-0 overflow-auto text-xs wrap-break-word', className]}
		>
			{errorText}
		</Banner.Description>
		<Banner.Actions>
			<CopyButton
				data={errorText}
				ariaLabel="Copy error"
			/>
		</Banner.Actions>
	</Banner>
{/if}
