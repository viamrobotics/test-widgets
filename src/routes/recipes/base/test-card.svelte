<script lang="ts">
	import { Base, WidgetsProvider } from '@viamrobotics/test-widgets'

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
			<Base.IsMoving
				{partID}
				{resourceName}
			/>
			<Base.Stop
				{partID}
				{resourceName}
			/>
		</div>

		<div
			role="group"
			aria-label="Mutators"
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0 @4xl:grid-cols-3"
		>
			<Base.Spin
				{partID}
				{resourceName}
			/>
			<Base.MoveStraight
				{partID}
				{resourceName}
			/>
			<Base.QuickMove
				{partID}
				{resourceName}
			/>
			<Base.SetPower
				{partID}
				{resourceName}
			/>
			<Base.SetVelocity
				{partID}
				{resourceName}
			/>
		</div>

		<div class="p-2">
			<Base.GetProperties
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
