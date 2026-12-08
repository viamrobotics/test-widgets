<!--
@component
Drives the base while a direction pad button or a captured key is held, then stops it on release, using `setPower`. It joins the `motion` conflict group, so it is held back while another base call is in flight. A zero power from a release joins no group and always sends, so letting go of a drive always stops the base. A hold that changes while a drive is in flight is sent once that drive settles.
-->
<script lang="ts">
	import { BaseClient, MachineConnectionEvent, type Vector3 } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		useConnectionStatus,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import { useSectionErrors } from '#lib/components/Section/useSectionErrors.svelte.js'
	import { untrack } from 'svelte'

	import { useBaseState } from './base-state'
	import { type Power } from './quick-move'
	import QuickMove from './QuickMove.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		BaseClient,
		() => partID,
		() => resourceName
	)

	const quickSetPowerMutation = createResourceMutation(client, 'setPower')
	const stopMutation = createResourceMutation(client, 'stop')

	const { motion } = untrack(() => useBaseState(partID, resourceName))

	// The drive power the held pads and keys ask for now. Undefined once everything is released.
	let heldPower: Power | undefined
	let sentPower: Power | undefined

	const connectionStatus = useConnectionStatus(() => partID)

	const sectionErrors = useSectionErrors(() => ({
		mutations: [quickSetPowerMutation, stopMutation],
	}))

	let isDriveInFlight = $state(false)

	const isConnected = $derived(connectionStatus.current === MachineConnectionEvent.CONNECTED)

	// Another base widget's call holds the group, so a drive would contradict it.
	const isDriveBlocked = $derived(motion.isBusy && !isDriveInFlight)

	function isSameVector(a: Vector3, b: Vector3) {
		return a.x === b.x && a.y === b.y && a.z === b.z
	}

	function isSamePower(a: Power, b: Power) {
		return isSameVector(a[0], b[0]) && isSameVector(a[1], b[1])
	}

	function isZeroPower(linear: Vector3, angular: Vector3) {
		return [linear, angular].every(({ x, y, z }) => x === 0 && y === 0 && z === 0)
	}

	// A hold that changed while the last drive was in flight is sent once that drive settles. Only
	// the power held at that moment goes out, so nothing is stored and nothing fires after a release.
	function sendDrive(power: Power) {
		const outcome = motion.run(() => quickSetPowerMutation.mutateAsync(power))
		if (!outcome) {
			return
		}

		isDriveInFlight = true
		sentPower = power
		void outcome.then(() => {
			isDriveInFlight = false
			if (heldPower && sentPower && !isSamePower(heldPower, sentPower)) {
				sendDrive(heldPower)
			}
		})
	}

	// A zero power is a release, so it never joins the group and always sends. A drive's failure
	// reaches the section through the mutation.
	async function quickSetPower(linear: Vector3, angular: Vector3) {
		if (isZeroPower(linear, angular)) {
			heldPower = undefined
			await quickSetPowerMutation.mutateAsync([linear, angular])
			return
		}

		heldPower = [linear, angular]
		if (!isDriveInFlight) {
			sendDrive(heldPower)
		}
	}

	function stop() {
		heldPower = undefined
		stopMutation.mutate([], {})
	}
</script>

<ControlSection
	title="Quick move"
	class="flex-col gap-2"
	{sectionErrors}
>
	<Section.Body>
		<QuickMove
			setPower={quickSetPower}
			{stop}
			{isConnected}
			{isDriveBlocked}
		/>
	</Section.Body>
</ControlSection>
