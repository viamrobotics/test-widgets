<script lang="ts">
	import type { StandardGamepadEvent } from '../../standard-gamepad-event'

	import { sceneHandlers } from './scene-handlers'

	interface Props {
		onchange: (event: StandardGamepadEvent) => void
		onconnectionchange: (connected: boolean) => void
	}

	const { onchange, onconnectionchange }: Props = $props()

	$effect.pre(() => {
		sceneHandlers.onchange = onchange
		sceneHandlers.onconnectionchange = onconnectionchange
	})

	// As the real scene does when it is taken down.
	$effect(() => () => {
		onconnectionchange(false)
	})
</script>
