<script lang="ts">
	import { mdiClose } from '@mdi/js'
	import { ToggleButtons } from '@viamrobotics/prime-controls'
	import { Dialog, Icon } from '@viamrobotics/prime-ui'
	import OperationsAndSessions from '#lib/components/widgets/OperationsAndSessions/OperationsAndSessions.svelte'
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import type { MachineConfigs } from './machines/machine-config'

	import MachinePicker from './machines/machine-picker.svelte'
	import { isPlaygroundView, type PlaygroundView } from './playground-view'

	interface Props {
		machines: MachineConfigs
		selectedName: string | undefined
		/** The selected machine's part, or undefined when no machine is selected. */
		partID: string | undefined
		view: PlaygroundView
		hrefForMachine: (name: string) => string
		onviewchange: (view: PlaygroundView) => void
		onaddmachine: () => void
	}

	const {
		machines,
		selectedName,
		partID,
		view,
		hrefForMachine,
		onviewchange,
		onaddmachine,
	}: Props = $props()

	const VIEW_ITEMS = [
		{ value: 'card', label: 'Card' },
		{ value: 'panes', label: 'Panes' },
	]
</script>

<header
	class="border-light flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-white px-4 py-2"
>
	<p class="flex items-baseline gap-1.5">
		<span class="font-space-grotesk text-heading text-base font-semibold">Test widgets</span>
		<span class="text-subtle-2 text-xs">playground</span>
	</p>
	<MachinePicker
		{machines}
		{selectedName}
		hrefFor={hrefForMachine}
		{onaddmachine}
	/>
	<ToggleButtons
		aria-label="View"
		items={VIEW_ITEMS}
		disabled={partID === undefined}
		bind:value={
			() => view,
			(next) => {
				if (next && isPlaygroundView(next)) onviewchange(next)
			}
		}
	/>
	{#if partID !== undefined}
		<Dialog>
			<Dialog.Trigger class="button ml-auto">Operations and sessions</Dialog.Trigger>
			<Dialog.Content
				class="flex h-[70vh] w-[calc(100%-2rem)] max-w-4xl flex-col gap-3 overflow-hidden"
			>
				<div class="flex items-center gap-2">
					<Dialog.Title class="text-heading text-base font-semibold">
						Operations and sessions
					</Dialog.Title>
					<Dialog.Close
						class="icon-button ml-auto"
						aria-label="Close"
					>
						<Icon
							icon={mdiClose}
							aria-hidden="true"
						/>
					</Dialog.Close>
				</div>
				<div class="min-h-0 flex-1 overflow-y-auto">
					<WidgetsProvider>
						<OperationsAndSessions {partID} />
					</WidgetsProvider>
				</div>
			</Dialog.Content>
		</Dialog>
	{/if}
</header>
