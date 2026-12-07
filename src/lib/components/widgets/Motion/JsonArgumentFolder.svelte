<script lang="ts">
	import { Folder } from '@viamrobotics/prime-controls'
	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { Hint } from '@viamrobotics/prime-ui'

	interface Props {
		/** The folder's title, and the editor's accessible name. */
		title: string
		value: string
		/** Why the value fails to parse, shown under the editor. `undefined` while it parses or is empty. */
		parseError?: string
	}

	let { title, value = $bindable(), parseError }: Props = $props()

	const errorId = $props.id()

	let isOpen = $state(false)

	const hasValue = $derived(value.trim() !== '')
	const isInvalid = $derived(parseError !== undefined)
</script>

<div class="min-w-0">
	<Folder
		bind:open={isOpen}
		{title}
		summary={hasValue && !isOpen ? 'Set' : undefined}
	>
		<p class="text-subtle-2 text-xs">Optional JSON</p>
		<CodeEditor
			bind:value
			aria-label={title}
			class="h-32 [&_.cm-editor]:h-full"
			language="json"
			aria-invalid={isInvalid}
			aria-describedby={isInvalid ? errorId : undefined}
		/>
		{#if isInvalid}
			<Hint
				id={errorId}
				state="error"
			>
				{parseError}
			</Hint>
		{/if}
	</Folder>
</div>
