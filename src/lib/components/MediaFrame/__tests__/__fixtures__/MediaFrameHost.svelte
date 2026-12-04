<script lang="ts">
	import '../../../../../app.css'

	import { providePip } from '#lib/pip/context.svelte.js'
	import { type ComponentProps, untrack } from 'svelte'

	import type { MediaFitState } from '../../media-fit.svelte'
	import type { DatasetFormProps } from '../../media-frame-capture'

	import {
		provideSectionErrorReporter,
		type SectionErrorReporter,
	} from '../../../Section/section-error-reporter'
	import { MediaFrame } from '../../index'

	type RootProps = ComponentProps<typeof MediaFrame>
	type ScreenshotProps = ComponentProps<typeof MediaFrame.Screenshot>
	type PictureInPictureProps = ComponentProps<typeof MediaFrame.PictureInPicture>
	type AddToDatasetProps = ComponentProps<typeof MediaFrame.AddToDataset>

	type FormVariant = 'input' | 'autofocus' | 'skip-disabled' | 'button-only'

	interface Props {
		label?: string
		aspectRatio?: RootProps['aspectRatio']
		running?: RootProps['running']
		onStart?: RootProps['onStart']
		startLabel?: RootProps['startLabel']
		startAutomatically?: boolean
		fps?: RootProps['fps']
		screenshot?: ScreenshotProps['screenshot']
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
		/** `false` leaves `providePip` out, as a frame rendered without a `WidgetsProvider`. */
		withPip?: boolean
		reporter?: SectionErrorReporter
		/** Classes on the pane around the frame, such as `w-80` for a 320 px pane. */
		paneClass?: string
	}

	let {
		label = 'GetImages',
		aspectRatio,
		running,
		onStart,
		startLabel,
		startAutomatically = $bindable(),
		fps,
		screenshot,
		pictureInPicture,
		addToDataset,
		cursorPosition = $bindable(),
		fit,
		withForm = false,
		formVariant = 'input',
		withOverlay = false,
		withChildren = false,
		withSource = false,
		withPip = true,
		reporter,
		paneClass,
	}: Props = $props()

	// The context is made once at init, so a later change to `withPip` does not apply.
	if (untrack(() => withPip)) providePip()
	provideSectionErrorReporter(() => reporter)

	const hostAddToDataset = $derived.by(() => {
		if (!addToDataset || !withForm) return addToDataset
		return { ...addToDataset, form: datasetForm }
	})

	const hasActions = $derived(
		screenshot !== undefined || pictureInPicture !== undefined || addToDataset !== undefined
	)
</script>

{#snippet media()}
	<div
		data-testid="media"
		class="bg-dark size-full"
	></div>
{/snippet}

{#snippet hostSource()}
	<div data-testid="host-source">Camera</div>
{/snippet}

{#snippet overlayPanel()}
	<div
		data-testid="overlay"
		class="absolute top-2 right-2"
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
		{formProps.resourceName}
		{formProps.methodName}
		{formProps.mimeType}
		{formProps.binaryData.length} bytes
	</p>
{/snippet}

<div
	data-testid="pane"
	class={paneClass}
>
	<MediaFrame
		{label}
		{media}
		{aspectRatio}
		overlay={withOverlay ? overlayPanel : undefined}
		source={withSource ? hostSource : undefined}
		{running}
		{onStart}
		{startLabel}
		{fps}
	>
		{#if hasActions}
			<MediaFrame.Actions {fit}>
				{#if screenshot}
					<MediaFrame.Screenshot {screenshot} />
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
	</MediaFrame>
</div>
<p data-testid="start-automatically">{startAutomatically}</p>
<p data-testid="cursor-position">{cursorPosition}</p>
