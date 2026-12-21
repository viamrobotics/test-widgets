<script lang="ts">
	import { CameraStream } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<CameraStream
	class="w-full"
	{partID}
	{resourceName}
/>
