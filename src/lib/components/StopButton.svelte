<script lang="ts">
	interface Props {
		onstop: () => void
	}

	const { onstop }: Props = $props()
</script>

<button
	class="button button-danger button-outline font-roboto-mono w-fit uppercase"
	type="button"
	onclick={onstop}
>
	Stop
</button>
