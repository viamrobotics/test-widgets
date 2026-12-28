<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the resolution change in flight to finish.'
	const NO_OPTIONS_REASON = 'The camera returned no resolution options.'
	// The hint is always there. A Select that gains or loses its hint redraws its trigger and loses its popover anchor.
	const RESOLUTION_HINT =
		'Execute sets the stream to the picked size. Reset returns it to the default.'
</script>

<script lang="ts">
	import { createMutation, createQuery } from '@tanstack/svelte-query'
	import { Select } from '@viamrobotics/prime-controls'
	import { type streamApi, StreamClient } from '@viamrobotics/sdk'
	import { useRobotClient } from '@viamrobotics/svelte-sdk'
	import { assertExists } from '#lib/assert.js'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { useReportedError } from '#lib/components/MediaFrame/useReportedError.svelte.js'

	import type { ResolutionChange } from './stream-resolution-row'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const noOptionsReasonId = $props.id()

	const resolutionMutation = createMutation(() => ({
		mutationKey: [partID, resourceName, 'setOptions'],
		// The machine can be reachable while the browser reports offline, when the default mode holds the call.
		networkMode: 'always',
		mutationFn: async (change: ResolutionChange) => {
			assertExists(streamClient, 'Expected stream client')
			if (change.kind === 'set') {
				return streamClient.setOptions(
					resourceName,
					change.resolution.width,
					change.resolution.height
				)
			}

			return streamClient.resetOptions(resourceName)
		},
	}))

	const robotClient = useRobotClient(() => partID)

	useReportedError(() => resolutionMutation.error)

	// The first option until the person picks one.
	let pickedResolutionKey = $state<string>()

	const streamClient = $derived(
		robotClient.current ? new StreamClient(robotClient.current) : undefined
	)

	// getOptions answers an empty list when the camera has no options, so it does not reject.
	const optionsQuery = createQuery(() => ({
		queryKey: [partID, resourceName, 'getOptions'],
		enabled: streamClient !== undefined,
		refetchOnWindowFocus: false,
		networkMode: 'always',
		// Pinned, because TanStack turns this off under `always`.
		refetchOnReconnect: true,
		queryFn: () => {
			assertExists(streamClient, 'Expected stream client')
			return streamClient.getOptions(resourceName)
		},
	}))

	function resolutionKey({ width, height }: streamApi.Resolution) {
		return `${width} x ${height}`
	}

	const resolutionOptions = $derived(optionsQuery.data ?? [])

	const resolutionItems = $derived(
		resolutionOptions.map((resolution) => ({
			value: resolutionKey(resolution),
			label: resolutionKey(resolution),
		}))
	)

	const selectedResolution = $derived(
		resolutionOptions.find((resolution) => resolutionKey(resolution) === pickedResolutionKey) ??
			resolutionOptions[0]
	)

	// Reset and Execute each set the stream's size, so one in flight holds both rather than racing them.
	const isSettingResolution = $derived(resolutionMutation.isPending)
	const hasOptions = $derived(resolutionOptions.length > 0)
	const isResettingResolution = $derived(
		isSettingResolution && resolutionMutation.variables?.kind === 'reset'
	)

	const isExecutingResolution = $derived(
		isSettingResolution && resolutionMutation.variables?.kind === 'set'
	)

	function selectResolution(next: string | undefined) {
		pickedResolutionKey = next
	}

	const resetBlockedReason = $derived(isSettingResolution ? BUSY_REASON : undefined)
	const executeBlockedReason = $derived.by(() => {
		if (!hasOptions) return NO_OPTIONS_REASON
		return isSettingResolution ? BUSY_REASON : undefined
	})

	// The buttons stay focusable while a call is in flight, so a press then is dropped here.
	function resetResolution() {
		if (isSettingResolution) return
		resolutionMutation.mutate({ kind: 'reset' })
	}

	function executeResolution() {
		if (isSettingResolution || !selectedResolution) return
		resolutionMutation.mutate({ kind: 'set', resolution: selectedResolution })
	}
</script>

<div class="flex flex-wrap items-center gap-2">
	<div class="flex min-w-0 grow basis-56 items-center gap-2">
		<span class="control-label shrink-0">
			Resolution <span class="text-subtle-2">(width x height)</span>
		</span>
		<div class="max-w-50 min-w-0 flex-1">
			<Select
				bind:value={
					() => (selectedResolution ? resolutionKey(selectedResolution) : undefined),
					selectResolution
				}
				aria-label="Resolution (width x height)"
				items={resolutionItems}
				placeholder="Camera did not return resolution options"
				hint={RESOLUTION_HINT}
				aria-disabled={hasOptions ? undefined : true}
				aria-describedby={hasOptions ? undefined : noOptionsReasonId}
			/>
			{#if !hasOptions}
				<span
					id={noOptionsReasonId}
					class="sr-only"
				>
					{NO_OPTIONS_REASON}
				</span>
			{/if}
		</div>
	</div>
	<div class="flex items-center gap-2">
		<HeldBack reason={resetBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-compact button-dark"
					type="button"
					{...heldBack}
					onclick={resetResolution}
				>
					{#if isResettingResolution}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Reset
				</button>
			{/snippet}
		</HeldBack>
		<HeldBack reason={executeBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-compact button-dark"
					type="button"
					{...heldBack}
					onclick={executeResolution}
				>
					{#if isExecutingResolution}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
