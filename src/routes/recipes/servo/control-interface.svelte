<script lang="ts">
	import { Servo, WidgetsProvider } from '@viamrobotics/test-widgets'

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
			<Servo.Stop
				{partID}
				{resourceName}
			/>
			<Servo.IsMoving
				{partID}
				{resourceName}
			/>
		</div>

		<Servo.QuickMove
			{partID}
			{resourceName}
		/>
		<Servo.MoveTo
			{partID}
			{resourceName}
		/>

		<Servo.GetPosition
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
