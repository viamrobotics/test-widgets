<script lang="ts">
	import { mdiAlertCircle, mdiAlertCircleOutline, mdiContentCopy } from '@mdi/js'
	import { Icon, Popover } from '@viamrobotics/prime-ui'

	import {
		COPY_RESULT_ICON,
		COPY_RESULT_TEXT,
		type CopyResult,
		RESULT_MS,
	} from '../clipboard-result'
	import { errorKey } from './error-key'
	import { useSectionScope } from './section-scope-context.svelte'

	interface Props {
		/** Leave it out to read the enclosing `Section.Scope`'s errors. */
		errors?: Error[]
		/** Names the indicator when `errors` comes from several methods, such as the section's heading. */
		label?: string
	}

	const { errors: ownErrors, label: ownLabel }: Props = $props()

	const titleId = $props.id()

	let resultTimer: ReturnType<typeof setTimeout> | undefined
	// The cue replays and the live region re-announces only when the held set changes to a non-empty
	// one, so a steady failing poll fires once and each new distinct error or failed attempt fires again.
	let lastKeys = ''
	let arrivals = 0

	const scope = useSectionScope()

	let copyResult = $state<CopyResult>()

	const errors = $derived(ownErrors ?? scope?.errors ?? [])
	const count = $derived(errors.length)
	const hasErrors = $derived(count > 0)
	const summary = $derived(hasErrors ? `${count} ${count === 1 ? 'error' : 'errors'}` : 'No errors')
	const text = $derived(errors.map((error) => `${error.name}: ${error.message}`).join('\n'))

	// Errors the caller passes belong to the caller, so the scope's method does not name them. The
	// caller's label does.
	const method = $derived(ownLabel ?? (ownErrors ? undefined : (scope?.method ?? scope?.title)))

	const announcement = $derived.by(() => {
		if (!hasErrors) return ''
		if (!method) return summary
		return count === 1 ? `${method} failed` : `${summary} in ${method}`
	})

	const label = $derived.by(() => {
		const prefix = method ? `${method}: ` : ''
		return `${prefix}${hasErrors ? `${summary}, show details` : summary}`
	})

	const copyIcon = $derived(copyResult ? COPY_RESULT_ICON[copyResult] : mdiContentCopy)
	const copyResultText = $derived(copyResult ? COPY_RESULT_TEXT[copyResult] : '')

	const arrival = $derived.by(() => {
		const keys = errors.map((error) => errorKey(error)).join('\0\0')
		if (keys !== lastKeys) {
			lastKeys = keys
			if (keys !== '') arrivals += 1
		}

		return arrivals
	})

	function showCopyResult(next: CopyResult) {
		copyResult = next
		clearTimeout(resultTimer)
		resultTimer = setTimeout(() => {
			copyResult = undefined
		}, RESULT_MS)
	}

	async function copy() {
		try {
			await globalThis.navigator.clipboard.writeText(text)
		} catch {
			showCopyResult('failed')
			return
		}

		showCopyResult('copied')
	}

	$effect(() => () => clearTimeout(resultTimer))
</script>

<span
	class="sr-only"
	aria-live="polite"
>
	{#key arrival}
		{announcement}
	{/key}
</span>
<Popover>
	<Popover.Trigger
		aria-label={label}
		class={[
			'icon-button',
			hasErrors
				? 'text-danger-dark hover:text-danger-dark active:text-danger-dark h-6 w-auto min-w-6 gap-0.5 px-1'
				: 'size-6',
		]}
	>
		{#key arrival}
			<span class={['inline-flex rounded-full', arrival > 0 && 'arrival']}>
				<Icon
					icon={hasErrors ? mdiAlertCircle : mdiAlertCircleOutline}
					size="sm"
				/>
			</span>
		{/key}
		{#if hasErrors}
			<span class="font-roboto-mono text-xs leading-none">{count}</span>
		{/if}
	</Popover.Trigger>
	<Popover.Content
		aria-labelledby={titleId}
		class={[
			'text-default flex max-h-(--bits-popover-content-available-height) max-w-(--bits-popover-content-available-width) flex-col gap-2 overflow-y-auto text-xs',
			hasErrors && 'w-80',
		]}
	>
		<div class="flex items-center justify-between gap-2">
			<p
				id={titleId}
				class="font-semibold"
			>
				{summary}
			</p>
			{#if hasErrors}
				<!-- Above the errors, so opening the panel focuses it at the top and the arrow keys scroll from there. -->
				<button
					class="button button-compact"
					type="button"
					onclick={copy}
				>
					<Icon
						icon={copyIcon}
						size="sm"
					/>
					{copyResultText || 'Copy'}
				</button>
			{/if}
			<span
				class="sr-only"
				aria-live="polite"
			>
				{copyResultText}
			</span>
		</div>
		{#each errors as error (errorKey(error))}
			<p class="font-roboto-mono wrap-anywhere whitespace-pre-wrap">
				{error.name}: {error.message}
			</p>
		{/each}
	</Popover.Content>
</Popover>

<style>
	@keyframes arrival {
		0% {
			transform: scale(1) rotate(0deg);
			background-color: transparent;
		}
		15% {
			transform: scale(1.35) rotate(-14deg);
			background-color: color-mix(in srgb, var(--color-danger-light) 50%, transparent);
		}
		30% {
			transform: scale(1.35) rotate(14deg);
			background-color: color-mix(in srgb, var(--color-danger-light) 50%, transparent);
		}
		45% {
			transform: scale(1.35) rotate(-14deg);
			background-color: color-mix(in srgb, var(--color-danger-light) 50%, transparent);
		}
		60% {
			transform: scale(1.35) rotate(14deg);
			background-color: color-mix(in srgb, var(--color-danger-light) 50%, transparent);
		}
		80% {
			transform: scale(1.35) rotate(0deg);
			background-color: color-mix(in srgb, var(--color-danger-light) 50%, transparent);
		}
		100% {
			transform: scale(1) rotate(0deg);
			background-color: transparent;
		}
	}

	.arrival {
		animation: arrival 600ms cubic-bezier(0.165, 0.84, 0.44, 1) 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.arrival {
			animation: none;
		}
	}
</style>
