<script lang="ts">
	import { Gantry, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<div
			aria-label="At a glance"
			class="flex flex-wrap items-start gap-2 *:grow-0 *:last:ml-auto"
			role="group"
		>
			<Gantry.IsMoving
				{partID}
				{resourceName}
			/>
			<Gantry.Stop
				{partID}
				{resourceName}
			/>
		</div>

		<Gantry.QuickMove
			{partID}
			{resourceName}
		/>
		<Gantry.Home
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
