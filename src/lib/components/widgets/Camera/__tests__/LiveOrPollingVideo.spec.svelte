<script lang="ts">
	import '../../../../../app.css'

	import type { MediaFit } from '#lib/components/MediaFrame/media-fit.js'

	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
	import { commonApi } from '@viamrobotics/sdk'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { providePip } from '#lib/pip/context.svelte.js'

	import type { VideoFrameInfo } from '../live-or-polling-video'
	import type { PolledImage } from './fixtures/polled-image'

	import LiveOrPollingVideo from '../LiveOrPollingVideo.svelte'
	import SectionErrorReporterReset from '../SectionErrorReporterReset.svelte'

	interface Props {
		partID: string
		resourceName: string
		error?: Error
		failsLater?: Error
		isLive?: boolean
		isLoading?: boolean
		images?: PolledImage[]
		fit?: MediaFit
		boxClass?: string
		showMousePositionTooltip?: boolean
		inSection?: boolean
		resetsSectionErrors?: boolean
		onframe?: (frame: VideoFrameInfo) => void
		onpollingerror?: (error: Error | undefined) => void
		onstreamerror?: (error: Error) => void
		onrefetch?: () => void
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
		onframe,
		onpollingerror,
		onstreamerror,
		onrefetch,
	}: Props = $props()

	const { capturedAt } = new commonApi.ResponseMetadata({ capturedAt: {} })
	const queryClient = new QueryClient()
	const sectionErrors = useSectionErrors(() => ({}))

	let laterError = $state.raw<Error>()
	let refetchCount = $state(0)

	const data = $derived(images && capturedAt ? { images, metadata: { capturedAt } } : undefined)

	providePip()

	// Reads and then writes state, as a query's `refetch` does, so a caller that tracks it re-runs.
	async function refetch() {
		const next = refetchCount + 1
		onrefetch?.()
		await Promise.resolve()
		refetchCount = next
	}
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
			{refetch}
			{fit}
			{showMousePositionTooltip}
			{onframe}
			{onpollingerror}
			{onstreamerror}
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
			class="h-50 overflow-auto"
			data-testid="scroller"
		>
			{@render video()}
			<div class="h-500"></div>
		</div>
	{/if}
</QueryClientProvider>
