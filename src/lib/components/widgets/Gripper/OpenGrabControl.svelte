<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGripperState } from './gripper-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	type Action = 'open' | 'grab'

	const BUSY_REASON = 'Wait for the gripper to finish moving.'

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const openMutation = createResourceMutation(client, 'open')
	const grabMutation = createResourceMutation(client, 'grab')

	const sectionErrors = useSectionErrors(() => ({
		mutations: [openMutation, grabMutation],
	}))

	const { motion } = untrack(() => useGripperState(partID, resourceName))

	let activeAction = $state<Action | undefined>()
	let statusText = $state('')

	const isOpenBusy = $derived(motion.isBusy && activeAction === 'open')
	const isGrabBusy = $derived(motion.isBusy && activeAction === 'grab')
	const busyReason = $derived(motion.isBusy ? BUSY_REASON : undefined)

	const open = async () => {
		const outcome = await motion.run(() => {
			activeAction = 'open'
			statusText = 'Opening'
			return openMutation.mutateAsync([])
		})
		if (outcome === undefined) return
		activeAction = undefined
		statusText = outcome === 'succeeded' ? 'Opened' : 'Open failed'
	}

	const grab = async () => {
		const outcome = await motion.run(() => {
			activeAction = 'grab'
			statusText = 'Grabbing'
			return grabMutation.mutateAsync([])
		})
		if (outcome === undefined) return
		activeAction = undefined
		// The SDK's Grab resolves with no value, so whether it closed on something is the Holding badge's to say.
		statusText = outcome === 'succeeded' ? 'Grab finished' : 'Grab failed'
	}
</script>

{#snippet controls()}
	<Section.Body>
		<div class="flex w-full min-w-0 flex-col gap-1">
			<div
				role="group"
				aria-label="Open and Grab"
				class="flex flex-wrap items-center gap-x-2 gap-y-1"
			>
				<HeldBack reason={busyReason}>
					{#snippet children(heldBack)}
						<button
							type="button"
							class="button button-dark button-xs"
							{...heldBack}
							onclick={open}
						>
							{#if isOpenBusy}
								<span
									class="progress-dots"
									aria-hidden="true"
								></span>
							{/if}
							Open
						</button>
					{/snippet}
				</HeldBack>
				<HeldBack reason={busyReason}>
					{#snippet children(heldBack)}
						<button
							type="button"
							class="button button-dark button-xs"
							{...heldBack}
							onclick={grab}
						>
							{#if isGrabBusy}
								<span
									class="progress-dots"
									aria-hidden="true"
								></span>
							{/if}
							Grab
						</button>
					{/snippet}
				</HeldBack>
			</div>
			<StatusLine text={statusText} />
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Open / Grab"
	{sectionErrors}
	class="flex-col gap-3"
>
	{#snippet heading()}
		<Section.Method
			method="Open"
			api={ResourceTriplets.Gripper}
		/>
		<span>/</span>
		<Section.Method
			method="Grab"
			api={ResourceTriplets.Gripper}
		/>
	{/snippet}
	{@render controls()}
</ControlSection>
