<!--
@component
Opens and closes the gripper from one section, using `open` and `grab`. It shares the motion group with Open, Grab, and GoToInputs, so a press in any of them disables the rest while the call is in flight. The press is dropped, never queued, and Stop joins no group.
-->
<script lang="ts">
	import { Icon } from '@viamrobotics/prime-ui'
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import { closedGripperIcon, openGripperIcon } from './gripper-icons'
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
	let status = $state({ text: '', isFailure: false })

	const isOpenBusy = $derived(motion.isBusy && activeAction === 'open')
	const isGrabBusy = $derived(motion.isBusy && activeAction === 'grab')
	const busyReason = $derived(motion.isBusy ? GRIPPER_BUSY_REASON : undefined)

	async function open() {
		const outcome = await motion.run(() => {
			activeAction = 'open'
			status = { text: 'Opening', isFailure: false }
			return openMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		activeAction = undefined
		status = {
			text: outcome === 'succeeded' ? 'Opened' : 'Open failed',
			isFailure: outcome !== 'succeeded',
		}
	}

	async function grab() {
		const outcome = await motion.run(() => {
			activeAction = 'grab'
			status = { text: 'Grabbing', isFailure: false }
			return grabMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		activeAction = undefined
		// The SDK's Grab resolves with no value, so whether it closed on something is the Holding badge's to say.
		status = {
			text: outcome === 'succeeded' ? 'Grab finished' : 'Grab failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

{#snippet controls()}
	<Section.Body>
		<div class="flex w-full min-w-0 items-center gap-2">
			<div class="min-w-0 flex-1">
				<StatusLine
					text={status.text}
					isFailure={status.isFailure}
				/>
			</div>
			<div
				aria-label="Open and Grab"
				class="flex items-center gap-2"
				role="group"
			>
				<!-- The dots take the icon's width, so a button keeps its size while it runs. -->
				<HeldBack reason={busyReason}>
					{#snippet children(heldBack)}
						<button
							class="button button-dark button-compact"
							type="button"
							{...heldBack}
							onclick={open}
						>
							{#if isOpenBusy}
								<span
									class="progress-dots w-3.5 justify-center"
									aria-hidden="true"
								></span>
							{:else}
								<Icon
									icon={openGripperIcon}
									size="sm"
								/>
							{/if}
							Open
						</button>
					{/snippet}
				</HeldBack>
				<HeldBack reason={busyReason}>
					{#snippet children(heldBack)}
						<button
							class="button button-dark button-compact"
							type="button"
							{...heldBack}
							onclick={grab}
						>
							{#if isGrabBusy}
								<span
									class="progress-dots w-3.5 justify-center"
									aria-hidden="true"
								></span>
							{:else}
								<Icon
									icon={closedGripperIcon}
									size="sm"
								/>
							{/if}
							Grab
						</button>
					{/snippet}
				</HeldBack>
			</div>
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Open / Grab"
	class="flex-col gap-2"
	{sectionErrors}
>
	{@render controls()}
</ControlSection>
