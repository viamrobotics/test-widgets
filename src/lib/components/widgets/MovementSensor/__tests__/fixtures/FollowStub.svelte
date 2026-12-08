<script lang="ts">
	interface Props {
		lat?: number
		lng?: number
		following?: boolean
	}

	let { lat, lng, following = $bindable() }: Props = $props()
</script>

<input
	bind:checked={
		() => following ?? false,
		(checked) => {
			following = checked
		}
	}
	aria-label="Follow"
	type="checkbox"
	data-lat={lat}
	data-lng={lng}
/>
