<!--
@component
One named row in a board control's list: the name as its heading, the row's status and an optional
value beside it, a Remove button, and the row's optional body. Remove moves focus to the next row's
Remove, else the previous row's, else the add field.
-->
<script
	module
	lang="ts"
>
	const ENTRY_SELECTOR = '[data-board-entry]'
	const REMOVE_SELECTOR = '[data-board-entry-remove]'
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'

	import { mdiClose } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { tick } from 'svelte'

	interface Props {
		name: string
		/** The Remove button's accessible name, such as "Remove pin 11". */
		removeLabel: string
		/** The row's own status, drawn beside its name. An empty text takes no room. */
		status: { text: string; isFailure: boolean }
		/** Drawn on the heading's line, between the name and Remove. */
		value?: Snippet
		children?: Snippet
		onremove: () => void
	}

	const { name, removeLabel, status, onremove, value, children }: Props = $props()

	const nameId = $props.id()

	let entry = $state<HTMLDivElement>()

	function removeButtonIn(sibling: Element | null | undefined) {
		return sibling?.matches(ENTRY_SELECTOR)
			? sibling.querySelector<HTMLElement>(REMOVE_SELECTOR)
			: null
	}

	// The row unmounts under the focused button, and focus would drop to the page.
	async function remove() {
		const nextFocusTarget =
			removeButtonIn(entry?.nextElementSibling) ??
			removeButtonIn(entry?.previousElementSibling) ??
			entry?.parentElement?.querySelector<HTMLElement>('form input')

		onremove()
		await tick()
		nextFocusTarget?.focus()
	}
</script>

<div
	bind:this={entry}
	aria-labelledby={nameId}
	class="border-light flex min-w-0 flex-col gap-1 border-t pt-2"
	role="group"
	data-board-entry
>
	<div class={['flex items-center', value ? 'gap-2' : 'gap-1']}>
		<h4
			id={nameId}
			class="min-w-0 flex-1 truncate text-xs font-semibold"
		>
			<span class="font-roboto-mono">{name}</span>
		</h4>
		<div class="shrink-0">
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
				subject={name}
			/>
		</div>
		{@render value?.()}
		<button
			aria-label={removeLabel}
			class="icon-button size-6"
			type="button"
			data-board-entry-remove
			onclick={remove}
		>
			<Icon
				icon={mdiClose}
				size="sm"
			/>
		</button>
	</div>

	{@render children?.()}
</div>
