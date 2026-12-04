<script lang="ts">
	import Boundary from '../Boundary.svelte'

	interface Props {
		error?: Error
		recovers?: boolean
	}

	const { error = new Error('test error'), recovers = false }: Props = $props()

	let attempts = 0

	const throwError = (): string => {
		attempts += 1
		if (recovers && attempts > 1) return 'recovered'
		throw error
	}
</script>

<Boundary>
	{@const message = throwError()}
	<p>{message}</p>
</Boundary>
