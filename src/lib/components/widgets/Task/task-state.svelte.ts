import { defineResourceState } from '#lib/resource-widget-state.js'
import { untrack } from 'svelte'

interface TaskState {
	// How many mounted `Task.GetTaskStatus` widgets poll the read on their own Pause and rate
	// controls. While one does, `Task.Status` draws from its reads and runs no timer of its own.
	statusPollers: number
	// How many of them are paused. The reads stop once all of them are.
	pausedStatusPollers: number
}

/** Returns the state the task widgets naming one `partID` and `resourceName` share. */
export const useTaskState = defineResourceState<TaskState>('task', createTaskState)

/**
 * Makes the calling widget's poll controls set the pace of `getTaskStatus` while it is mounted, so
 * `Task.Status` follows its Pause and adds no requests. Call it during component setup.
 */
export function useStatusPollOwnership(state: () => TaskState, readIsPaused: () => boolean): void {
	$effect(() => {
		const taskState = state()
		// The count is written here, so reading it must not subscribe this effect to it.
		untrack(() => {
			taskState.statusPollers += 1
		})

		return () => {
			taskState.statusPollers -= 1
		}
	})

	$effect(() => {
		if (!readIsPaused()) return

		const taskState = state()
		untrack(() => {
			taskState.pausedStatusPollers += 1
		})

		return () => {
			taskState.pausedStatusPollers -= 1
		}
	})
}

function createTaskState(): TaskState {
	const state = $state<TaskState>({ statusPollers: 0, pausedStatusPollers: 0 })
	return state
}
