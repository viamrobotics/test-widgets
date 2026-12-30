<script lang="ts">
	import { Arm, WidgetsProvider } from '@viamrobotics/test-widgets'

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
			class="flex flex-wrap items-start gap-2 *:grow-0"
			role="group"
		>
			<!-- First, so Stop is the first control reached, and its status text never moves it. -->
			<Arm.Stop
				{partID}
				{resourceName}
			/>
			<Arm.IsMoving
				{partID}
				{resourceName}
			/>
		</div>

		<div class="grid min-w-0 grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:items-start">
			<Arm.Jog
				{partID}
				{resourceName}
			/>
			<Arm.Joints
				{partID}
				{resourceName}
			/>
			<Arm.ManualMode
				{partID}
				{resourceName}
			/>
		</div>

		<Arm.GetJointPositions
			{partID}
			{resourceName}
		/>
		<Arm.GetEndPosition
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
