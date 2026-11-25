<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Point, type PointValue } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { BASE_BUSY_REASON } from './base-state.svelte'

	interface Props {
		setVelocity: (linear: Vector3, angular: Vector3) => void
		/** True while another motion call is in flight, which holds back Execute. @default false */
		isBusy?: boolean
	}

	const { setVelocity, isBusy = false }: Props = $props()

	let linearVelocity = $state<PointValue>({ x: 0, y: 50, z: 0 })
	let angularVelocity = $state<PointValue>({ x: 0, y: 0, z: 15 })

	const heldBackReason = $derived(isBusy ? BASE_BUSY_REASON : undefined)

	const toVector = (point: PointValue): Vector3 => ({
		x: point.x,
		y: point.y,
		z: point.z ?? 0,
	})
</script>

<div class="flex w-full flex-col gap-2">
	<Point
		label="Linear"
		suffix="mm/s"
		hint="Y: Only Y is used for a wheeled base, since Viam’s coordinate system considers +Y to be the forward axis."
		bind:value={linearVelocity}
	/>
	<Point
		label="Angular"
		suffix="°/s"
		hint="Z: Only Z is used for a wheeled base, since Viam’s coordinate system considers +Z to point up and the angular velocity to rotate around the Z axis."
		bind:value={angularVelocity}
	/>
	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
					{...heldBack}
					onclick={() => {
						if (heldBackReason !== undefined) return
						setVelocity(toVector(linearVelocity), toVector(angularVelocity))
					}}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
