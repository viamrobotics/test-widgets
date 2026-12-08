<script
	lang="ts"
	module
>
	// Round trips under this many ms read as healthy.
	const SUCCESS_BELOW_MS = 50
	// Round trips under this many ms read as slow, and from here as failing.
	const WARNING_BELOW_MS = 500
</script>

<script lang="ts">
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		rtt: number | undefined
	}

	const { rtt }: Props = $props()

	function classifyRtt(currentRtt: number | undefined) {
		if (currentRtt === undefined) {
			return { badgeClass: 'badge-neutral', word: '' }
		}

		if (currentRtt < SUCCESS_BELOW_MS) {
			return { badgeClass: 'badge-success', word: 'healthy' }
		}

		if (currentRtt < WARNING_BELOW_MS) {
			return { badgeClass: 'badge-warning', word: 'slow' }
		}

		return { badgeClass: 'badge-danger', word: 'failing' }
	}

	function formatLabel(currentRtt: number | undefined, word: string) {
		return currentRtt === undefined ? 'RTT -' : `RTT ${formatNumeric(currentRtt, 0)} ms, ${word}`
	}

	const level = $derived(classifyRtt(rtt))
</script>

<!-- The word carries the level for anyone who cannot tell the badge colors apart. -->
<span class={['badge', level.badgeClass]}>{formatLabel(rtt, level.word)}</span>
