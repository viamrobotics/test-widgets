<script lang="ts">
	import '../../../../../../app.css'

	import type { MediaFit } from '#lib/components/MediaFrame/media-fit.js'

	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
	import {
		type AddImageToDatasetForm,
		createAddImageToDatasetContext,
		type ImageData,
	} from '#lib/add-image-to-dataset.js'
	import { providePip } from '#lib/pip/context.svelte.js'
	import { untrack } from 'svelte'

	import CameraControls from '../../CameraControls.svelte'

	interface Props {
		partID: string
		resourceName: string
		autoplay?: boolean
		widthPx?: number
		heightPx?: number
		defaultFit?: MediaFit
		/** Provides the app's dataset context with its own form, which turns on Add to dataset for a point cloud too. */
		datasetForm?: AddImageToDatasetForm
		/** Provides the app's legacy dataset context, which turns on Add to dataset. */
		onaddimage?: (imageData: ImageData) => void
	}

	const {
		partID,
		resourceName,
		autoplay,
		widthPx,
		heightPx,
		defaultFit,
		onaddimage,
		datasetForm,
	}: Props = $props()

	const addImageHandler = untrack(() => datasetForm ?? onaddimage)
	const queryClient = new QueryClient()

	providePip()
	if (addImageHandler) createAddImageToDatasetContext(addImageHandler)
</script>

<QueryClientProvider client={queryClient}>
	<CameraControls
		{partID}
		{resourceName}
		{autoplay}
		{widthPx}
		{heightPx}
		{defaultFit}
	/>
</QueryClientProvider>
