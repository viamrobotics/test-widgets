<script lang="ts">
	import { untrack } from 'svelte'

	import { providePip } from '../../context.svelte'

	interface Props {
		/** Receives the provided player, so the spec can drive it. */
		onprovide: (pip: ReturnType<typeof providePip>) => void
	}

	const { onprovide }: Props = $props()

	const pip = providePip()
	untrack(() => onprovide(pip))
</script>
