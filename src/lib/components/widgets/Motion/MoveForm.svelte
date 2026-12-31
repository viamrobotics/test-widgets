<script
	lang="ts"
	module
>
	const POSE_REFETCH_INTERVAL_MS = 500
	const MOVING = 'Moving'
	const MOVE_FAILED = 'Move failed'
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'

	import { MotionClient, type RobotClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createRobotQuery,
		useRobotClient,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { type SectionQuery } from '#lib/components/Section/useSectionErrors.svelte.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'

	import Move from './Move.svelte'
	import { type MoveInput, parseMoveArgs } from './parse-move-args'

	interface Props {
		partID: string
		resourceName: string
		/** The frame to move, a frame from the machine's frame system. */
		frameName: string
		/** The reference frame the destination pose is expressed in. */
		destination: string
		/** Queries the surrounding controls read, so their errors reach the section's indicator. */
		queries?: SectionQuery[]
		/** Controls rendered above the move form, inside the section. */
		children?: Snippet
		/** Controls that act on what the section reads, at the end of its heading. */
		actions?: Snippet
	}

	const {
		partID,
		resourceName,
		frameName,
		destination,
		queries = [],
		children,
		actions,
	}: Props = $props()

	const client = createResourceClient(
		MotionClient,
		() => partID,
		() => resourceName
	)
	const move = createResourceMutation(client, 'move')

	const robotClient = useRobotClient(() => partID)

	let parseError = $state<Error>()
	let status = $state({ text: '', isFailure: false })

	// Fields that are not edited follow the frame's current pose in the destination frame, whatever moved it.
	const poseArgs = $derived<Parameters<RobotClient['getPose']>>([frameName, destination, []])
	// A mutation-shaped source, so a pose that fails to parse shows in the section's indicator.
	const parseFailure = $derived({ error: parseError ?? null })

	const poseQuery = createRobotQuery(
		robotClient,
		'getPose',
		() => poseArgs,
		() => ({ enabled: frameName !== '', refetchInterval: POSE_REFETCH_INTERVAL_MS })
	)

	const currentPose = $derived(poseQuery.data?.pose)

	// `move` resolves to whether the motion succeeded. The pose is read again once the move settles,
	// whatever its outcome, because a failed move can still have gone part of the way.
	async function executeMove(input: MoveInput) {
		let args: ReturnType<typeof parseMoveArgs>
		try {
			parseError = undefined
			args = parseMoveArgs(frameName, input)
		} catch (error) {
			parseError = toError(error)
			status = { text: MOVE_FAILED, isFailure: true }
			return
		}

		status = { text: MOVING, isFailure: false }
		try {
			const isSuccess = await move.mutateAsync(args)
			status = {
				text: isSuccess ? 'Move succeeded' : 'Move returned false',
				isFailure: false,
			}
		} catch {
			status = { text: MOVE_FAILED, isFailure: true }
		} finally {
			void poseQuery.refetch()
		}
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Move"
	api={ResourceTriplets.Motion}
	queries={[...queries, poseQuery]}
	mutations={[move, parseFailure]}
	{actions}
>
	<div class="flex min-w-0 flex-col gap-2">
		{#if children}
			<div class="flex min-w-0 flex-col gap-2">
				{@render children()}
			</div>
		{/if}
		<Move
			{frameName}
			{destination}
			{currentPose}
			isPending={move.isPending}
			hasReadFailed={poseQuery.isError}
			statusText={status.text}
			isFailure={status.isFailure}
			storageKey={`${partID}/${resourceName}/motion-move`}
			onexecute={executeMove}
		/>
	</div>
</ApiSection>
