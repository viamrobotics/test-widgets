import { commonApi, robotApi } from '@viamrobotics/sdk'
import { stageRobotQuery } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'

export const stageFrameSystem = (frameNames: string[] | undefined) => {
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

export const stageWorldPose = (pose: ConstructorParameters<typeof commonApi.Pose>[0]) => {
	if (pose === undefined) {
		stageRobotQuery('getPose', { settled: true })
		return
	}
	stageRobotQuery('getPose', {
		data: new commonApi.PoseInFrame({ referenceFrame: 'world', pose: new commonApi.Pose(pose) }),
	})
}
