<!--
@component
Downloads the SLAM service's internal state as a file, using `getInternalState`, and reads `getProperties` for the file extension. The download runs only on the button press, because the state is large, and a press during a download is dropped. It is a read, so it joins no conflict group. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BYTES_PER_KB = 1024
	const KB_DIGITS = 1
	const FALLBACK_FILE_EXTENSION = 'bin'
	const BUSY_REASON = 'Wait for the download in flight to finish.'
</script>

<script lang="ts">
	import { SlamClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		SlamClient,
		() => partID,
		() => resourceName
	)

	// Same query as GetProperties, so the query cache shares one request.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	// The internal state is large, so it is fetched only when the button is pressed.
	const internalStateQuery = createResourceQuery(client, 'getInternalState', {
		enabled: false,
		refetchInterval: false,
	})

	let lastDownloadBytes = $state<number>()
	let hasLastDownloadFailed = $state(false)

	const lastDownloadText = $derived(
		lastDownloadBytes === undefined
			? undefined
			: (lastDownloadBytes / BYTES_PER_KB).toFixed(KB_DIGITS)
	)

	const fileExtension = $derived.by(() => {
		const fileType = propertiesQuery.data?.internalStateFileType ?? ''
		const withoutDot = fileType.replace(/^\./u, '')
		return withoutDot === '' ? FALLBACK_FILE_EXTENSION : withoutDot
	})

	function saveInternalState(internalState: Uint8Array) {
		const blob = new Blob([new Uint8Array(internalState)], { type: 'application/octet-stream' })
		const url = URL.createObjectURL(blob)
		const link = document.createElement('a')
		link.href = url
		link.download = `${resourceName}-internal-state.${fileExtension}`
		link.click()
		URL.revokeObjectURL(url)
	}

	// The button stays focusable while a download is in flight, so a press then is dropped here.
	async function downloadInternalState() {
		if (internalStateQuery.isFetching) return
		hasLastDownloadFailed = false
		const result = await internalStateQuery.refetch()
		if (result.isError || result.data === undefined) {
			hasLastDownloadFailed = true
			return
		}

		saveInternalState(result.data)
		lastDownloadBytes = result.data.byteLength
	}

	const isFailureShown = $derived(!internalStateQuery.isFetching && hasLastDownloadFailed)
	const statusText = $derived.by(() => {
		if (internalStateQuery.isFetching) return 'Downloading.'
		if (hasLastDownloadFailed) return 'Download failed'
		return lastDownloadBytes === undefined ? '' : 'Downloaded.'
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetInternalState"
	api={ResourceTriplets.Slam}
	queries={[internalStateQuery]}
>
	<div class="flex items-center gap-2">
		<HeldBack reason={internalStateQuery.isFetching ? BUSY_REASON : undefined}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={downloadInternalState}
				>
					{#if internalStateQuery.isFetching}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Download internal state
				</button>
			{/snippet}
		</HeldBack>
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={isFailureShown}
				isSpokenOnly={!isFailureShown}
			/>
		</div>
	</div>
	<ReadoutRow
		label="Last download"
		value={lastDownloadText}
		suffix="KB"
	/>
</ApiSection>
