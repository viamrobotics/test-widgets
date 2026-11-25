<script lang="ts">
	import { Button } from '@viamrobotics/prime-core'

	import { cameraPipKey, usePip } from '../../../pip/context.svelte'

	interface Props {
		partID: string
		resourceName: string
		rate: number | 'live' | false
	}

	const { partID, resourceName, rate }: Props = $props()

	const pip = usePip()

	const key = $derived(cameraPipKey({ partID, resourceName }))

	$effect(() => {
		if (pip?.key === key) {
			pip.setRate(rate)
		}
	})
</script>

<Button
	icon="picture-in-picture-top-right"
	onclick={() => pip?.toggle(key, { partID, resourceName })}
	progress={pip?.readyState === 'loading' ? 'indeterminate' : undefined}
>
	Picture-in-picture
</Button>
