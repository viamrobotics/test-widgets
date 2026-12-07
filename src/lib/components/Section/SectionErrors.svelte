<script lang="ts">
	import { mdiAlertCircle, mdiAlertCircleOutline, mdiCheck } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	import { RESULT_MS } from '../clipboard-result'
	import { errorKey } from './error-key'
	import { useSectionScope } from './section-scope-context.svelte'

	interface Props {
		/** Leave it out to read the enclosing `Section.Scope`'s errors. */
		errors?: Error[]
		/** Names the indicator when `errors` comes from several methods, such as the section's heading. */
		label?: string
	}

	const { errors: ownErrors, label: ownLabel }: Props = $props()

	let copiedTimer: ReturnType<typeof setTimeout> | undefined
	// The cue replays and the live region re-announces only when the held set changes to a non-empty
	// one, so a steady failing poll fires once and each new distinct error or failed attempt fires again.
	let lastKeys = ''
	let arrivals = 0

	const scope = useSectionScope()

	let copied = $state(false)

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
		if (copied) return `${prefix}Copied ${summary}`
		return `${prefix}${hasErrors ? `${summary}, copy to clipboard` : summary}`
	})

	const iconPath = $derived.by(() => {
		if (copied) return mdiCheck
		return hasErrors ? mdiAlertCircle : mdiAlertCircleOutline
	})

	const arrival = $derived.by(() => {
		const keys = errors.map((error) => errorKey(error)).join('\0\0')
		if (keys !== lastKeys) {
			lastKeys = keys
			if (keys !== '') arrivals += 1
		}

		return arrivals
	})

	async function copy() {
		if (!hasErrors) return
		try {
			await globalThis.navigator.clipboard.writeText(text)
			copied = true
			clearTimeout(copiedTimer)
			copiedTimer = setTimeout(() => {
				copied = false
			}, RESULT_MS)
		} catch (error) {
			console.error('Failed to copy errors to clipboard', error)
		}
	}

	$effect(() => () => clearTimeout(copiedTimer))
</script>

<span
	class="sr-only"
	aria-live="polite"
>
	{#key arrival}
		{announcement}
	{/key}
</span>
<Tooltip>
	<Tooltip.Trigger>
		<button
			aria-label={label}
			class={[
				// The pseudo-element pads the hit area to 24px (WCAG 2.5.8) without growing the heading row.
				'relative inline-flex items-center gap-0.5 p-0.5 after:absolute after:-inset-0.5',
				{
					'text-subtle-2': !hasErrors && !copied,
					'text-danger-dark hover:bg-medium': hasErrors && !copied,
					'text-success-dark': copied,
				},
			]}
			type="button"
			onclick={copy}
		>
			{#key arrival}
				<span class={['inline-flex rounded-full', arrival > 0 && 'arrival']}>
					<Icon icon={iconPath} />
				</span>
			{/key}
			{#if hasErrors}
				<span class="font-roboto-mono text-xs leading-none">{count}</span>
			{/if}
		</button>
	</Tooltip.Trigger>
	<Tooltip.Content class="flex min-w-0 flex-col gap-1">
		<div class="text-gray-5 flex justify-between gap-3">
			<span>{summary}</span>
			{#if hasErrors}
				<span class="shrink-0">{copied ? 'Copied' : 'Click to copy'}</span>
			{/if}
		</div>
		{#each errors as error (errorKey(error))}
			<p class="font-roboto-mono wrap-anywhere">{error.name}: {error.message}</p>
		{/each}
	</Tooltip.Content>
</Tooltip>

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
