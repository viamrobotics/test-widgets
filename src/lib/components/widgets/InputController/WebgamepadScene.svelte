<script lang="ts">
	import { useGamepad } from '@threlte/extras'

	import type { StandardGamepadEvent } from './standard-gamepad-event'

	interface Props {
		onchange: (event: StandardGamepadEvent) => void
		onconnectionchange: (connected: boolean) => void
	}

	const { onchange, onconnectionchange }: Props = $props()

	const { on, connected } = useGamepad()

	$effect.pre(() => {
		on('change', onchange)
	})

	$effect.pre(() => {
		onconnectionchange($connected)
	})

	// A scene taken down, as when the machine connection drops, reads no gamepad.
	$effect(() => () => {
		onconnectionchange(false)
	})
</script>
