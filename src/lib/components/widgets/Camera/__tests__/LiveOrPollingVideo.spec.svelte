<script lang="ts">
	import '../../../../../app.css'

	import type { MediaFit } from '#lib/components/MediaFrame/media-fit.js'

	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
	import { commonApi } from '@viamrobotics/sdk'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { providePip } from '#lib/pip/context.svelte.js'

	import LiveOrPollingVideo from '../LiveOrPollingVideo.svelte'
	import SectionErrorReporterReset from '../SectionErrorReporterReset.svelte'

	interface PolledImage {
		sourceName: string
		mimeType: string
		image: Uint8Array
	}

	interface Props {
		partID: string
		resourceName: string
		error?: Error
		/** Shows a button that fails the poll with this error after the video has mounted. */
		failsLater?: Error
		isLive?: boolean
		/** The polling query's loading state. */
		isLoading?: boolean
		/** The last polled GetImages response's images. */
		images?: PolledImage[]
		fit?: MediaFit
		/** Classes for a box around the video, to give it a size. */
		boxClass?: string
		showMousePositionTooltip?: boolean
		/** Draws the video inside a section whose indicator lists the errors it reports. */
		inSection?: boolean
		/** With `inSection`, wraps the video in `SectionErrorReporterReset`. */
		resetsSectionErrors?: boolean
		onFrame?: (frame: { fps: number; width: number; height: number }) => void
		onPollingError?: (error: Error | undefined) => void
		onStreamError?: (error: Error) => void
	}

	const {
		partID,
		resourceName,
		error,
		failsLater,
		isLive = false,
		isLoading = false,
		images,
		fit = 'keep-ratio',
		boxClass,
		showMousePositionTooltip,
		inSection = false,
		resetsSectionErrors = false,
		onFrame,
		onPollingError,
		onStreamError,
	}: Props = $props()

	const { capturedAt } = new commonApi.ResponseMetadata({ capturedAt: {} })
	const data = $derived(images && capturedAt ? { images, metadata: { capturedAt } } : undefined)

	providePip()
	const queryClient = new QueryClient()
	const sectionErrors = useSectionErrors(() => ({}))

	let laterError = $state.raw<Error>()
</script>

{#snippet video()}
	{#if failsLater}
		<button
			type="button"
			onclick={() => {
				laterError = failsLater
			}}
		>
			Fail the poll
		</button>
	{/if}
	<div class={boxClass}>
		<LiveOrPollingVideo
			{partID}
			{resourceName}
			{isLive}
			{data}
			error={error ?? laterError}
			{isLoading}
			refetch={() => Promise.resolve()}
			{fit}
			{showMousePositionTooltip}
			{onFrame}
			{onPollingError}
			{onStreamError}
		/>
	</div>
{/snippet}

<QueryClientProvider client={queryClient}>
	{#if inSection}
		<Section errorReporter={sectionErrors}>
			<Section.Heading>
				Feed
				{#snippet aside()}
					<Section.Errors errors={sectionErrors.errors} />
				{/snippet}
			</Section.Heading>
			{#if resetsSectionErrors}
				<SectionErrorReporterReset>
					{@render video()}
				</SectionErrorReporterReset>
			{:else}
				{@render video()}
			{/if}
		</Section>
	{:else}
		<div
			data-testid="scroller"
			class="h-50 overflow-auto"
		>
			{@render video()}
			<div class="h-500"></div>
		</div>
	{/if}
</QueryClientProvider>
