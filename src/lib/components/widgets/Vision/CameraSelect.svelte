<script
	module
	lang="ts"
>
	// Resource names cannot contain a space, so this value never collides with a camera's name.
	const DEFAULT_CAMERA_ITEM = 'Default camera'
</script>

<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'

	import { type CameraChoice, DEFAULT_CAMERA_NAME } from './camera-choice.svelte'

	interface Props {
		choice: CameraChoice
	}

	const { choice }: Props = $props()

	const items = $derived([
		{ value: DEFAULT_CAMERA_ITEM, label: DEFAULT_CAMERA_ITEM },
		...choice.cameras.map((name) => ({ value: name, label: name })),
	])

	function resolveValue() {
		return choice.cameraName === DEFAULT_CAMERA_NAME ? DEFAULT_CAMERA_ITEM : choice.cameraName
	}

	function setValue(next: string | undefined) {
		if (next === undefined) return
		choice.pick(next === DEFAULT_CAMERA_ITEM ? DEFAULT_CAMERA_NAME : next)
	}
</script>

<div class="max-w-60 min-w-40 flex-1">
	<Select
		bind:value={resolveValue, setValue}
		label="Camera"
		{items}
	/>
</div>
