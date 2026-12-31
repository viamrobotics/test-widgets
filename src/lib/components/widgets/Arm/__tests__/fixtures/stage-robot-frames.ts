import { commonApi, robotApi } from '@viamrobotics/sdk'
import { stageRobotQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

export function stageFrameSystem(frameNames: string[] | undefined) {
	if (frameNames === undefined) {
		stageRobotQuery('frameSystemConfig', { settled: true })
		return
	}

	stageRobotQuery('frameSystemConfig', {
		data: frameNames.map(
			(referenceFrame) =>
				new robotApi.FrameSystemConfig({ frame: new commonApi.Transform({ referenceFrame }) })
		),
	})
}

export function stageWorldPose(pose: ConstructorParameters<typeof commonApi.Pose>[0]) {
	if (pose === undefined) {
		stageRobotQuery('getPose', { settled: true })
		return
	}

	stageRobotQuery('getPose', {
		data: new commonApi.PoseInFrame({ referenceFrame: 'world', pose: new commonApi.Pose(pose) }),
	})
}

/** Stages a pose read that failed after an earlier one answered `lastPose`, which the query keeps. */
export function stageFailedWorldPose(lastPose: ConstructorParameters<typeof commonApi.Pose>[0]) {
	stageRobotQuery('getPose', {
		data: new commonApi.PoseInFrame({
			referenceFrame: 'world',
			pose: new commonApi.Pose(lastPose),
		}),
		error: new Error('arm offline'),
	})
}
