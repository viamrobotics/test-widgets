<!--
@component
The button that stops a resource. Its capitals are for a Stop that stops the machine, so do not
copy them onto a button that only ends something in the page.
-->
<script lang="ts">
	interface Props {
		onstop: () => void
	}

	const { onstop }: Props = $props()
</script>

<button
	class="button button-danger button-outline button-compact w-fit uppercase"
	type="button"
	onclick={onstop}
>
	Stop
</button>
