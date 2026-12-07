import type { MLModel, Resource } from '@viamrobotics/sdk'

// The SDK's ML model client has no `doCommand`, so it is not a `Resource`. This names the one
// method the mutation calls, so its argument is typed as `FlatTensors`.
export interface InferableResource extends Resource {
	infer: MLModel['infer']
}
