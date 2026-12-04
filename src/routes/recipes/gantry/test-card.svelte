<script lang="ts">
	import { Gantry, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			role="group"
			aria-label="At a glance"
			class="flex flex-wrap items-start justify-between gap-2 p-2"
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

		<div
			role="group"
			aria-label="Mutators"
			class="divide-light grid grid-cols-1 divide-y @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<div class="divide-light flex min-w-0 flex-col divide-y *:p-2">
				<Gantry.QuickMove
					{partID}
					{resourceName}
				/>
				<Gantry.Home
					{partID}
					{resourceName}
				/>
			</div>
			<div class="p-2">
				<Gantry.MoveToPosition
					{partID}
					{resourceName}
				/>
			</div>
		</div>

		<div
			role="group"
			aria-label="Queries"
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Gantry.GetPosition
				{partID}
				{resourceName}
			/>
			<Gantry.GetLengths
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
