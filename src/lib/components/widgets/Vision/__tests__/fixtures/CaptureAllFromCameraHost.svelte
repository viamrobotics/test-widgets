<script lang="ts">
	import '../../../../../../app.css'

	import { createAddImageToDatasetContext, type ImageData } from '#lib/add-image-to-dataset.js'
	import { untrack } from 'svelte'

	import CaptureAllFromCameraWidget from '../../CaptureAllFromCameraWidget.svelte'

	interface Props {
		cameraName?: string
		/** Provides the legacy dataset context with this handler. */
		onaddimage: (imageData: ImageData) => void
	}

	const { onaddimage, cameraName }: Props = $props()

	// Contexts are set once at init, so the first handler decides it.
	untrack(() => createAddImageToDatasetContext(onaddimage))
</script>

<div class="w-80">
	<CaptureAllFromCameraWidget
		partID="test-part"
		resourceName="test-vision"
		{cameraName}
	/>
</div>
