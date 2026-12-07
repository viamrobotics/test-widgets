<script
	module
	lang="ts"
>
	const LINEAR_HINT =
		'The percentage of max power of the base’s linear propulsion, from –1.0 to 1.0, where 1.0 is 100% power. X is right when positive and left when negative. Y is forward when positive and backward when negative. Z is up when positive and down when negative.'

	const ANGULAR_HINT =
		'The percentage of max power of the base’s angular propulsion, from –1.0 to 1.0, where 1.0 is 100% power. Z is left when positive and right when negative.'
</script>

<script lang="ts">
	import type { Vector3 } from '@viamrobotics/sdk'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { type PointValue } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { BASE_BUSY_REASON } from './base-state'
	import PowerPoint from './PowerPoint.svelte'

	interface Props {
		/** True while another motion call is in flight, which holds back Execute. @default false */
		isBusy?: boolean
		setPower: (linear: Vector3, angular: Vector3) => void
	}

	const { setPower, isBusy = false }: Props = $props()

	let linearPower = $state<PointValue>({ x: 0.5, y: 0, z: 0 })
	let angularPower = $state<PointValue>({ x: 0, y: 0, z: 0.75 })

	const heldBackReason = $derived(isBusy ? BASE_BUSY_REASON : undefined)

	function toVector(point: PointValue): Vector3 {
		return {
			x: point.x,
			y: point.y,
			z: point.z ?? 0,
		}
	}
</script>

<div class="flex w-full flex-col gap-2">
	<PowerPoint
		bind:value={linearPower}
		label="Linear"
		hint={LINEAR_HINT}
	/>
	<PowerPoint
		bind:value={angularPower}
		label="Angular"
		hint={ANGULAR_HINT}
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
						setPower(toVector(linearPower), toVector(angularPower))
					}}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
