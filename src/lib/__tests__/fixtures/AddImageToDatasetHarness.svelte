<script lang="ts">
	import {
		type AddImageToDatasetForm,
		createAddImageToDatasetContext,
		type ImageData,
		useAddImageToDataset,
		useAddToDatasetAction,
	} from '#lib/add-image-to-dataset.js'

	interface Props {
		provide: boolean
		handler?: ((imageData: ImageData) => void) | AddImageToDatasetForm
		onaction: (getAction: ReturnType<typeof useAddToDatasetAction>) => void
		onlegacy: (
			addImageToDataset: ReturnType<typeof useAddImageToDataset>['addImageToDataset']
		) => void
		args?: () => { partID: string; cameraName: string; methodName: string }
	}

	const props: Props = $props()

	function setup() {
		if (props.provide) {
			createAddImageToDatasetContext(props.handler)
		}

		props.onaction(
			useAddToDatasetAction(
				props.args ??
					(() => ({
						partID: 'part-1',
						cameraName: 'cam-1',
						methodName: 'GetImages',
					}))
			)
		)

		props.onlegacy(useAddImageToDataset().addImageToDataset)
	}

	setup()
</script>
