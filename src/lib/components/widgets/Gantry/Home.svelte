<!--
@component
Sends the gantry to its origin with `home`, and shows whether the last call reported it homed. It joins the motion conflict group, since homing moves every axis and contradicts any other move. While it is in flight, the group's other members are disabled and a press on one is dropped, never queued. [`Gantry.QuickMove`](#gantry-quick-move)'s status line reads Home's progress meanwhile, so a dropped press explains itself. It takes no config props.
-->
<script lang="ts">
	import { mdiHomeOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { GantryClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGantryState } from './gantry-state.svelte'
	import HomedReadout from './HomedReadout.svelte'
	import { HOMING_STATUS } from './homing-status'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	const homeMutation = createResourceMutation(client, 'home')

	const { motion, homing } = untrack(() => useGantryState(partID, resourceName))

	// Another Home for the same gantry also writes the shared state, so this button tracks only its own call.
	let isHoming = $state(false)
	// Home's own failure line. The shared homing state keeps only the in-flight status other widgets read.
	let failedText = $state('')
	// The last successful result, kept through a later failure so the readout stays truthful.
	let lastHomed = $state<boolean>()

	function setHoming(isInFlight: boolean) {
		isHoming = isInFlight
		homing.isHoming = isInFlight
		homing.busyStatus = isInFlight ? HOMING_STATUS : ''
	}

	const heldBackReason = $derived.by(() => {
		if (isHoming) return 'Homing is in progress. Wait for it to finish.'
		if (motion.isBusy) return 'Wait for the move in flight to finish.'
		return undefined
	})

	async function home() {
		const outcome = await motion.run(() => {
			failedText = ''
			setHoming(true)
			return homeMutation.mutateAsync([]).then((isHomed) => {
				lastHomed = isHomed
			})
		})

		if (outcome === undefined) return
		setHoming(false)
		if (outcome === 'failed') failedText = 'Home failed'
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Home"
	api={ResourceTriplets.Gantry}
	mutations={[homeMutation]}
>
	<div class="flex items-center gap-2">
		<HomedReadout isHomed={lastHomed} />
		<div class="min-w-0 flex-1 text-right">
			<StatusLine
				text={failedText}
				isFailure={failedText !== ''}
			/>
		</div>
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={home}
				>
					{#if isHoming}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{:else}
						<Icon
							icon={mdiHomeOutline}
							size="sm"
						/>
					{/if}
					Home
				</button>
			{/snippet}
		</HeldBack>
	</div>
</ApiSection>
