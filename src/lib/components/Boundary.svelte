<script lang="ts">
	import * as Sentry from '@sentry/svelte'
	import { Banner } from '@viamrobotics/prime-ui'

	const { children } = $props()

	let isErrorExpanded = $state(false)

	function describeError(error: unknown) {
		const message = String(error)
		const stack = error instanceof Error ? error.stack : undefined
		if (stack === undefined) return message

		// A Chromium stack opens with the message. A Firefox or Safari stack holds only the call frames.
		return stack.startsWith(message) ? stack : `${message}\n${stack}`
	}
</script>

<svelte:boundary
	onerror={(error) => {
		Sentry.captureException(error)
	}}
>
	{@render children?.()}

	{#snippet failed(error, reset)}
		<div class="bg-extralight flex h-full w-full items-center justify-center p-2">
			<Banner variant="danger">
				<Banner.Title>Error: something went wrong</Banner.Title>
				<Banner.Actions>
					<button
						class="button button-compact"
						type="button"
						onclick={() => {
							isErrorExpanded = false
							reset()
						}}
					>
						Try again
					</button>
				</Banner.Actions>
				<Banner.Details
					bind:open={isErrorExpanded}
					summary="Error details"
				>
					<pre class="text-wrap">{describeError(error)}</pre>
				</Banner.Details>
			</Banner>
		</div>
	{/snippet}
</svelte:boundary>
