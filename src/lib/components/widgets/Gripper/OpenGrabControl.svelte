<!--
@component
Opens and closes the gripper from one section, using `open` and `grab`. It shares the motion group with Open, Grab, and GoToInputs, so a press in any of them disables the rest while the call is in flight. The press is dropped, never queued, and Stop joins no group.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { GRIPPER_BUSY_REASON, useGripperState } from './gripper-state'
	import { type GripperAction } from './open-grab-control'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const openMutation = createResourceMutation(client, 'open')
	const grabMutation = createResourceMutation(client, 'grab')

	const { motion } = untrack(() => useGripperState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({
		mutations: [openMutation, grabMutation],
	}))

	let activeAction = $state<GripperAction | undefined>()
	let statusText = $state('')

	const isOpenBusy = $derived(motion.isBusy && activeAction === 'open')
	const isGrabBusy = $derived(motion.isBusy && activeAction === 'grab')
	const busyReason = $derived(motion.isBusy ? GRIPPER_BUSY_REASON : undefined)

	async function open() {
		const outcome = await motion.run(() => {
			activeAction = 'open'
			statusText = 'Opening'
			return openMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		activeAction = undefined
		statusText = outcome === 'succeeded' ? 'Opened' : 'Open failed'
	}

	async function grab() {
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
				aria-label="Open and Grab"
				class="flex flex-wrap items-center gap-x-2 gap-y-1"
				role="group"
			>
				<HeldBack reason={busyReason}>
					{#snippet children(heldBack)}
						<button
							class="button button-dark button-xs"
							type="button"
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
							class="button button-dark button-xs"
							type="button"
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
	class="flex-col gap-3"
	{sectionErrors}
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
