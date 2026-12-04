<script lang="ts">
	import { untrack } from 'svelte'

	import { providePip } from '../../context.svelte'

	interface Props {
		/** Receives the provided player, so the spec can drive it. */
		onProvide: (pip: ReturnType<typeof providePip>) => void
	}

	const { onProvide }: Props = $props()

	const pip = providePip()
	untrack(() => onProvide(pip))
</script>
