<script lang="ts">
	import '../../../../../app.css'

	import { providePip } from '#lib/pip/context.svelte.js'

	import type { MediaFitState } from '../../media-fit.svelte'
	import type { DatasetFormProps } from '../../media-frame-capture'
	import type {
		AddToDatasetProps,
		FormVariant,
		PictureInPictureProps,
		RootProps,
		ScreenshotProps,
	} from './media-frame-host'

	import {
		provideSectionErrorReporter,
		type SectionErrorReporter,
	} from '../../../Section/section-error-reporter'
	import { MediaFrame } from '../../index'

	interface Props {
		label?: string
		aspectRatio?: RootProps['aspectRatio']
		running?: RootProps['running']
		onstart?: RootProps['onstart']
		startLabel?: RootProps['startLabel']
		startAutomatically?: boolean
		fps?: RootProps['fps']
		emptyReason?: RootProps['emptyReason']
		captureFrame?: ScreenshotProps['captureFrame']
		pictureInPicture?: PictureInPictureProps['pictureInPicture']
		addToDataset?: AddToDatasetProps['addToDataset']
		cursorPosition?: boolean
		fit?: MediaFitState
		/** Passes the fixture's dataset form in `addToDataset.form`. */
		withForm?: boolean
		/** Which form `withForm` draws. */
		formVariant?: FormVariant
		withOverlay?: boolean
		withChildren?: boolean
		withSource?: boolean
		/** Adds a button to the children that is drawn only while the frame runs. */
		withRunningControl?: boolean
		reporter?: SectionErrorReporter
		/** Classes on the pane around the frame, such as `w-80` for a 320 px pane. */
		paneClass?: string
	}

	let {
		label = 'GetImages',
		aspectRatio,
		running,
		onstart,
		startLabel,
		startAutomatically = $bindable(),
		fps,
		emptyReason,
		captureFrame,
		pictureInPicture,
		addToDataset,
		cursorPosition = $bindable(),
		fit,
		withForm = false,
		formVariant = 'input',
		withOverlay = false,
		withChildren = false,
		withSource = false,
		withRunningControl = false,
		reporter,
		paneClass,
	}: Props = $props()

	const hostAddToDataset = $derived.by(() => {
		if (!addToDataset || !withForm) return addToDataset
		return { ...addToDataset, form: datasetForm }
	})

	const hasActions = $derived(
		captureFrame !== undefined || pictureInPicture !== undefined || addToDataset !== undefined
	)

	providePip()
	provideSectionErrorReporter(() => reporter)
</script>

{#snippet media()}
	<div
		class="bg-dark size-full"
		data-testid="media"
	></div>
{/snippet}

{#snippet hostSource()}
	<div data-testid="host-source">Camera</div>
{/snippet}

{#snippet overlayPanel()}
	<div
		class="absolute top-2 right-2"
		data-testid="overlay"
	>
		<button type="button">Legend</button>
	</div>
{/snippet}

{#snippet datasetForm(formProps: DatasetFormProps)}
	{#if formVariant === 'input'}
		<label>
			Dataset
			<input type="text" />
		</label>
	{:else if formVariant === 'autofocus'}
		<label>
			Dataset
			<input type="text" />
		</label>
		<label>
			Tags
			<input
				type="text"
				data-autofocus
			/>
		</label>
	{:else if formVariant === 'skip-disabled'}
		<label>
			Locked
			<input
				type="text"
				disabled
			/>
		</label>
		<label>
			Dataset
			<input type="text" />
		</label>
	{:else}
		<button type="button">Pick a dataset</button>
	{/if}
	<p data-testid="form-props">
		{formProps.partID}
		{formProps.resourceName}
		{formProps.methodName}
		{formProps.mimeType}
		{formProps.binaryData.length} bytes
	</p>
{/snippet}

<div
	class={paneClass}
	data-testid="pane"
>
	<MediaFrame
		{label}
		{media}
		{aspectRatio}
		overlay={withOverlay ? overlayPanel : undefined}
		source={withSource ? hostSource : undefined}
		{running}
		{startLabel}
		{fps}
		{emptyReason}
		{onstart}
	>
		{#if hasActions}
			<MediaFrame.Actions {fit}>
				{#if captureFrame}
					<MediaFrame.Screenshot {captureFrame} />
				{/if}
				{#if pictureInPicture}
					<MediaFrame.PictureInPicture {pictureInPicture} />
				{/if}
				{#if hostAddToDataset}
					<MediaFrame.AddToDataset addToDataset={hostAddToDataset} />
				{/if}
			</MediaFrame.Actions>
		{:else if fit}
			<MediaFrame.Actions {fit} />
		{/if}
		{#if startAutomatically !== undefined || cursorPosition !== undefined}
			<MediaFrame.Options>
				{#if startAutomatically !== undefined}
					<MediaFrame.StartAutomatically
						bind:checked={
							() => startAutomatically ?? false,
							(checked) => {
								startAutomatically = checked
							}
						}
					/>
				{/if}
				{#if cursorPosition !== undefined}
					<MediaFrame.CursorPosition
						bind:checked={
							() => cursorPosition ?? false,
							(checked) => {
								cursorPosition = checked
							}
						}
					/>
				{/if}
			</MediaFrame.Options>
		{/if}
		{#if withChildren}
			<div data-testid="host-controls">Refresh rate</div>
		{/if}
		{#if withRunningControl && running}
			<button type="button">Resolution</button>
		{/if}
	</MediaFrame>
</div>
<p data-testid="start-automatically">{startAutomatically}</p>
<p data-testid="cursor-position">{cursorPosition}</p>
