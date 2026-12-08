<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Point, type PointValue } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { BASE_BUSY_REASON } from './base-state'

	interface Props {
		/** True while another motion call is in flight, which holds back Execute. @default false */
		isBusy?: boolean
		setVelocity: (linear: Vector3, angular: Vector3) => void
	}

	const { setVelocity, isBusy = false }: Props = $props()

	let linearVelocity = $state<PointValue>({ x: 0, y: 50, z: 0 })
	let angularVelocity = $state<PointValue>({ x: 0, y: 0, z: 15 })

	const heldBackReason = $derived(isBusy ? BASE_BUSY_REASON : undefined)

	function toVector(point: PointValue): Vector3 {
		return {
			x: point.x,
			y: point.y,
			z: point.z ?? 0,
		}
	}
</script>

<!-- The axes rows sit on one line from VELOCITY_AXES_ROW_PX in velocity-breakpoints.ts, 28rem. -->
<div class="@container flex w-full flex-col gap-2">
	<Point
		bind:value={linearVelocity}
		label="Linear"
		stacking="manual"
		axesClass="flex-col @min-[28rem]:flex-row"
		suffix="mm/s"
		hint="Y: Only Y is used for a wheeled base, since Viam’s coordinate system considers +Y to be the forward axis."
	/>
	<Point
		bind:value={angularVelocity}
		label="Angular"
		stacking="manual"
		axesClass="flex-col @min-[28rem]:flex-row"
		suffix="°/s"
		hint="Z: Only Z is used for a wheeled base, since Viam’s coordinate system considers +Z to point up and the angular velocity to rotate around the Z axis."
	/>
	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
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
