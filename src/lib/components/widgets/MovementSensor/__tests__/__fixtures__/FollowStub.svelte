<script lang="ts">
	interface Props {
		lat?: number
		lng?: number
		following?: boolean
	}

	let { lat, lng, following = $bindable(false) }: Props = $props()
</script>

<input
	type="checkbox"
	aria-label="Follow"
	data-lat={lat}
	data-lng={lng}
	bind:checked={following}
/>
