<script lang="ts">
	import { Section } from '..'

	interface Props {
		isLoading: boolean
		skeleton: boolean
		throws?: boolean
	}

	const { isLoading, skeleton, throws = false }: Props = $props()

	const throwError = (): string => {
		throw new Error('bad news bears')
	}
</script>

<Section class="flex-col">
	<Section.Body
		{isLoading}
		{skeleton}
	>
		{#if throws}
			{@const message = throwError()}
			<p>{message}</p>
		{:else}
			<p>Position</p>
		{/if}
	</Section.Body>
</Section>
