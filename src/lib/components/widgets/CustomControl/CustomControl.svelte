<script lang="ts">
	import type { GuestLayout } from '@viamrobotics/post-message-sdk/host'

	import { Section } from '#lib/components/Section/index.js'
	import {
		claimSectionHostScope,
		createSectionScope,
		provideSectionScope,
	} from '#lib/components/Section/section-scope-context.svelte.js'
	import { toError } from '#lib/to-error.js'
	import { type Snippet, untrack } from 'svelte'

	import type { ControlFailureSnippet } from './control-failure'

	import ControlFrame from './ControlFrame.svelte'
	import { customControlTitle } from './custom-control-title'

	interface Props {
		partID: string
		resourceName: string
		/** The resource's model triplet, such as `acme:weather:station`. Its last part names the heading. */
		model?: string
		html: string
		loading?: Snippet
		error?: ControlFailureSnippet
		/**
		 * Receives the guest's stated layout once per connect, bounded: `minWidth` is capped at 320,
		 * and each ideal is at least its minimum. Never called for a guest that states no layout.
		 * The frame applies the bounded minimums as its own `min-width` and `min-height`.
		 *
		 * A guest that never reports a size keeps the frame at its 160 px class height.
		 */
		onlayout?: (layout: GuestLayout) => void
	}

	const { partID, resourceName, model, html, loading, error, onlayout }: Props = $props()

	const title = $derived(customControlTitle(model))

	// Inside a host's scope the host's header carries the title and the indicator. Bare, the widget scopes itself.
	const hostScope = claimSectionHostScope()
	function buildOwnSources() {
		return {}
	}

	if (hostScope === undefined) provideSectionScope(createSectionScope(buildOwnSources))

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() => hostScope?.register(buildOwnSources))
	})
</script>

{#if hostScope === undefined}
	<div class="px-2 pb-2">
		<Section.Heading>
			<span class="font-mono">{title}</span>
			{#snippet aside()}
				<Section.Errors label={title} />
			{/snippet}
		</Section.Heading>
	</div>
{/if}

{#key html}
	<svelte:boundary>
		<ControlFrame
			{partID}
			{resourceName}
			{html}
			{loading}
			{onlayout}
		/>

		{#snippet failed(thrown, reset)}
			{@const failure = toError(thrown)}
			<div
				class="bg-extralight flex min-h-40 w-full items-center justify-center p-2"
				role="alert"
			>
				{#if error}
					{@render error({ failure, reset })}
				{:else}
					<!-- Reports into the section's indicator and draws nothing, so the box stays empty. -->
					<Section.Error error={failure} />
				{/if}
			</div>
		{/snippet}
	</svelte:boundary>
{/key}
