<script
	module
	lang="ts"
>
	const LENGTH_DIGITS = 2
	// The orientation vector's parts run from -1 to 1, so they need more digits to tell apart.
	const VECTOR_DIGITS = 4
</script>

<script lang="ts">
	import type { SlamPosition } from '@viamrobotics/sdk'

	import { mdiContentCopy } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import AxisReadout from '#lib/components/AxisReadout.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first reply. */
		position: SlamPosition | undefined
	}

	const { position }: Props = $props()

	// The pose as the method returns it: millimeters, and an orientation vector with theta in degrees.
	const pose = $derived(
		position?.pose
			? {
					x: position.pose.x,
					y: position.pose.y,
					z: position.pose.z,
					oX: position.pose.oX,
					oY: position.pose.oY,
					oZ: position.pose.oZ,
					theta: position.pose.theta,
				}
			: undefined
	)

	function formatOrUndefined(value: number | undefined, digits: number) {
		return value === undefined ? undefined : formatNumeric(value, digits)
	}

	const positionCells = $derived([
		{ tag: 'X', value: formatOrUndefined(pose?.x, LENGTH_DIGITS) },
		{ tag: 'Y', value: formatOrUndefined(pose?.y, LENGTH_DIGITS) },
		{ tag: 'Z', value: formatOrUndefined(pose?.z, LENGTH_DIGITS) },
	])

	const orientationCells = $derived([
		{ tag: 'OX', value: formatOrUndefined(pose?.oX, VECTOR_DIGITS), suffix: undefined },
		{ tag: 'OY', value: formatOrUndefined(pose?.oY, VECTOR_DIGITS), suffix: undefined },
		{ tag: 'OZ', value: formatOrUndefined(pose?.oZ, VECTOR_DIGITS), suffix: undefined },
		{ tag: 'θ', value: formatOrUndefined(pose?.theta, LENGTH_DIGITS), suffix: '°' },
	])

	const copyBlockedReason = $derived(pose === undefined ? 'There is no pose to copy.' : undefined)

	async function copyToClipboard() {
		if (pose === undefined) return
		await globalThis.navigator.clipboard.writeText(JSON.stringify(pose))
	}
</script>

<div class="flex flex-col gap-2">
	<div
		aria-label="Current position (mm)"
		class="flex flex-col gap-1"
		role="group"
	>
		<span class="text-xs font-semibold">Current position (mm)</span>
		<div class="grid grid-cols-3 gap-1">
			{#each positionCells as cell (cell.tag)}
				<div class="min-w-0">
					<AxisReadout
						label={cell.tag}
						value={cell.value}
					/>
				</div>
			{/each}
		</div>
	</div>

	<div
		aria-label="Current orientation"
		class="flex flex-col gap-1"
		role="group"
	>
		<span class="text-xs font-semibold">Current orientation</span>
		<!-- θ takes its own row until all four fit side by side with "-0.7071", so no value is cut short. -->
		<div class="@container min-w-0">
			<div class="grid grid-cols-3 gap-1 @min-[24.25rem]:grid-cols-[1fr_1fr_1fr_1.25fr]">
				{#each orientationCells as cell (cell.tag)}
					<div class={['min-w-0', cell.tag === 'θ' && 'col-span-3 @min-[24.25rem]:col-span-1']}>
						<AxisReadout
							label={cell.tag}
							value={cell.value}
							suffix={cell.suffix}
						/>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<div class="flex items-start">
		<HeldBack reason={copyBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-compact"
					type="button"
					{...heldBack}
					onclick={copyToClipboard}
				>
					<Icon
						icon={mdiContentCopy}
						size="sm"
					/>
					Copy pose to clipboard
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
