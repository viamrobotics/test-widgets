<script
	lang="ts"
	module
>
	const KILL_PENDING_REASON = 'Wait for this kill to finish.'
</script>

<script lang="ts">
	import { Tooltip } from '@viamrobotics/prime-ui'
	import { robotApi } from '@viamrobotics/sdk'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		operations: robotApi.Operation[]
		/** The operation whose cancellation is in flight, if any. */
		pendingOperationId?: string | undefined
		cancelOperation: (id: string) => void
	}

	const { operations, cancelOperation, pendingOperationId }: Props = $props()

	function computeElapsedTimeMs(startedAt: robotApi.Operation['started']): number {
		const now = new Date()
		const started = startedAt
			? new Date(Number(startedAt.seconds) * 1000 + startedAt.nanos / 1_000_000)
			: new Date()

		return now.getTime() - started.getTime()
	}

	// sort operations by elapsed time in descending order
	// so that short-lived operations dont result in excessive element-shifting
	const formattedOperations = $derived(
		operations
			.map((operation) => ({
				...operation,
				elapsedTime: computeElapsedTimeMs(operation.started),
			}))
			.toSorted((a, b) => b.elapsedTime - a.elapsedTime)
	)
</script>

{#snippet kill(operation: { id: string; method: string })}
	{@const isPending = operation.id === pendingOperationId}
	<!-- HeldBack draws its own tooltip while the kill is pending, so this one steps aside. -->
	<Tooltip disabled={isPending}>
		<Tooltip.Trigger class="flex shrink-0">
			<HeldBack reason={isPending ? KILL_PENDING_REASON : undefined}>
				{#snippet children(heldBack)}
					<button
						aria-label="Kill {operation.method}"
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={() => {
							if (isPending) return
							cancelOperation(operation.id)
						}}
					>
						Kill
					</button>
				{/snippet}
			</HeldBack>
		</Tooltip.Trigger>
		<Tooltip.Content>Request cancellation of the operation.</Tooltip.Content>
	</Tooltip>
{/snippet}

<!-- ReadoutRow's label column has no room in a table cell, where the column header names the value. -->
{#snippet elapsedCell(ms: number)}
	<span class="readout font-roboto-mono">
		<span class="readout-value">{formatNumeric(ms, 0)}</span>
		<span class="readout-suffix">ms</span>
	</span>
{/snippet}

{#if formattedOperations.length === 0}
	<p class="text-subtle-2 text-xs">No operations currently available</p>
{:else}
	<div class="@container min-w-0">
		<ul
			aria-label="Operations"
			class="divide-light flex flex-col divide-y @2xl:hidden"
			role="list"
		>
			{#each formattedOperations as operation (operation.id)}
				<li class="flex min-w-0 flex-col gap-1 py-2">
					<div class="flex items-start justify-between gap-2">
						<span class="font-roboto-mono min-w-0 text-xs break-all">{operation.method}</span>
						{@render kill(operation)}
					</div>
					<ReadoutRow
						label="Elapsed time"
						value={formatNumeric(operation.elapsedTime, 0)}
						suffix="ms"
					/>
					<span
						title={operation.sessionId}
						class="text-subtle-2 truncate text-xs"
					>
						Session {operation.sessionId}
					</span>
					<span
						title={operation.id}
						class="text-subtle-2 truncate text-xs"
					>
						Operation {operation.id}
					</span>
				</li>
			{/each}
		</ul>
		<table class="hidden w-full table-fixed @2xl:table">
			<thead class="table-header">
				<tr>
					<th class="table-header-cell w-1/4 text-left font-normal">ID</th>
					<th class="table-header-cell w-1/4 text-left font-normal">Session</th>
					<th class="table-header-cell w-1/4 text-left font-normal">Method</th>
					<th class="table-header-cell w-1/6 text-left font-normal">Elapsed time</th>
					<th class="table-header-cell w-24 text-left font-normal">
						<span class="sr-only">Actions</span>
					</th>
				</tr>
			</thead>
			<tbody class="text-xs">
				{#each formattedOperations as operation (operation.id)}
					<tr class="border-light border-b text-left">
						<td
							title={operation.id}
							class="truncate p-2"
						>
							{operation.id}
						</td>
						<td
							title={operation.sessionId}
							class="truncate p-2"
						>
							{operation.sessionId}
						</td>
						<td
							title={operation.method}
							class="font-roboto-mono truncate p-2"
						>
							{operation.method}
						</td>
						<td class="truncate p-2">{@render elapsedCell(operation.elapsedTime)}</td>
						<td class="p-2">{@render kill(operation)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
