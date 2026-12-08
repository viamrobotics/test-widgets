import type { streamApi } from '@viamrobotics/sdk'

export type ResolutionChange = { kind: 'set'; resolution: streamApi.Resolution } | { kind: 'reset' }
