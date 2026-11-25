<!--
@component

A group of sections in a card. For example, "test" or "do command"
-->
<script lang="ts">
	import type { Snippet } from 'svelte'

	import { Collapsible } from '@viamrobotics/prime-ui'

	interface Props {
		/** Title for the group. */
		title: Snippet
		/** Collapsed state. */
		isCollapsed: boolean
		/** Toggle collapsed state. */
		toggleIsCollapsed: () => void
		children?: Snippet
	}

	const { title, isCollapsed, toggleIsCollapsed, children }: Props = $props()

	const id = $props.id()
	const headingID = `section-group-heading-${id}`
</script>

<section
	class="flex flex-col"
	aria-labelledby={headingID}
>
	<Collapsible
		bind:open={
			() => !isCollapsed,
			(open) => {
				if (open === isCollapsed) {
					toggleIsCollapsed()
				}
			}
		}
	>
		<h3
			id={headingID}
			class="m-0"
		>
			<Collapsible.Trigger
				class="border-gray-3 bg-light hover:bg-medium font-roboto-mono text-subtle-2 px-2.75 py-1.5 text-xs tracking-wider uppercase data-[state=open]:border-b"
			>
				{@render title()}
			</Collapsible.Trigger>
		</h3>
		<Collapsible.Content class="divide-light divide-y">
			{@render children?.()}
		</Collapsible.Content>
	</Collapsible>
</section>
