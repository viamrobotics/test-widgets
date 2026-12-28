<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'

	import HeldBack from '../../HeldBack.svelte'
</script>

<div class="flex items-center gap-2">
	<input
		aria-label="Pin"
		class="input"
	/>
	<!-- A block wrapper and an icon, as callers have, so an inline tooltip trigger would lift the button. -->
	<div class="ml-auto">
		<HeldBack reason={undefined}>
			{#snippet children(heldBack)}
				<button
					class="button button-compact"
					type="button"
					{...heldBack}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
