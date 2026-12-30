<script lang="ts">
	import { StateMachine, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container">
		<div class="flex flex-col @2xl:flex-row-reverse">
			<div
				aria-label="At a glance"
				class="border-light flex flex-wrap items-start gap-2 border-b p-2 *:grow-0 @2xl:min-w-36 @2xl:shrink-0 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch @2xl:border-b-0 @2xl:border-l"
				role="group"
			>
				<!-- The rail's least width holds Stop with its failure text, so a failure never moves it. -->
				<StateMachine.Stop
					{partID}
					{resourceName}
				/>
			</div>

			<div class="divide-light @container flex min-w-0 grow flex-col divide-y">
				<div class="p-2">
					<StateMachine.GetState
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<StateMachine.SendEvent
						{partID}
						{resourceName}
					/>
					<StateMachine.Reset
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<StateMachine.GetHistory
						{partID}
						{resourceName}
					/>
					<StateMachine.GetDefinition
						{partID}
						{resourceName}
					/>
				</div>
			</div>
		</div>
	</div>
</WidgetsProvider>
