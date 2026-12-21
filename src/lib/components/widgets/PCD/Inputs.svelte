<script
	module
	lang="ts"
>
	const POINT_SIZE_HINT = 'Points stop growing at 32 screen pixels.'
</script>

<script lang="ts">
	import type { Vector3Tuple } from 'three'

	import { Folder, NumberField, Panel, Select } from '@viamrobotics/prime-controls'

	interface Props {
		pointSize: number
		up: Vector3Tuple
	}

	let { pointSize = $bindable(), up = $bindable() }: Props = $props()

	const coordSystems = [
		{ label: '+y', value: '0,1,0' },
		{ label: '-y', value: '0,-1,0' },
		{ label: '+z', value: '0,0,1' },
		{ label: '-z', value: '0,0,-1' },
		{ label: '+x', value: '1,0,0' },
		{ label: '-x', value: '-1,0,0' },
	]

	function parseUp(value: string): Vector3Tuple | undefined {
		const [x, y, z, ...rest] = value.split(',').map(Number)
		if (x === undefined || y === undefined || z === undefined || rest.length > 0) return undefined
		return [x, y, z]
	}

	// The field holds what is typed. On blur it shows `pointSize` again, so a rejected size never stays.
	// Zero is not valid: the visualizer reads a zero size as unset and draws its own default.
	function setPointSize(value: number | undefined) {
		if (value !== undefined && Number.isFinite(value) && value > 0) {
			pointSize = value
		}
	}

	function setUp(value: string) {
		const next = parseUp(value)
		if (next) {
			up = next
		}
	}
</script>

<!-- Bottom left is the one corner the visualizer draws nothing in. The frame's options button sits there, under this. -->
<div class="absolute bottom-11.5 left-2 z-10 flex max-h-full max-w-full flex-col">
	<Panel
		aria-label="View"
		class="min-h-0 overflow-auto"
	>
		<Folder title="View">
			<NumberField
				bind:value={() => pointSize, setPointSize}
				label="Point size"
				step={0.01}
				min={0}
				hint={POINT_SIZE_HINT}
			/>
			<Select
				bind:value={() => up.toString(), setUp}
				label="Up axis"
				items={coordSystems}
			/>
		</Folder>
	</Panel>
</div>
