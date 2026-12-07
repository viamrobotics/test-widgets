<script lang="ts">
	import { Servo, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			aria-label="At a glance"
			class="flex flex-wrap items-start justify-between gap-2 p-2"
			role="group"
		>
			<Servo.IsMoving
				{partID}
				{resourceName}
			/>
			<Servo.Stop
				{partID}
				{resourceName}
			/>
		</div>

		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Servo.Move
				{partID}
				{resourceName}
			/>
			<Servo.QuickMove
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Servo.MoveTo
				{partID}
				{resourceName}
			/>
		</div>

		<div class="p-2">
			<Servo.GetPosition
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
