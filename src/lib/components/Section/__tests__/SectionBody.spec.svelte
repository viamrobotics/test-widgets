<script lang="ts">
	import { Section } from '..'

	interface Props {
		isLoading: boolean
		skeleton: boolean
		throws?: boolean
		hasHeading?: boolean
		hasSubheading?: boolean
	}

	const {
		isLoading,
		skeleton,
		throws = false,
		hasHeading = false,
		hasSubheading = false,
	}: Props = $props()

	function throwError(): string {
		throw new Error('bad news bears')
	}
</script>

{#snippet subheading()}<Section.Text>Move continuously</Section.Text>{/snippet}

<!-- The smallest gap a widget sets under its heading. -->
<Section class="flex-col gap-1">
	{#if hasHeading}
		<Section.Heading subheading={hasSubheading ? subheading : undefined}>
			Quick move
		</Section.Heading>
	{/if}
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
