import type { useWorld } from '@viamrobotics/visualization'

export type SpawnedPointCloud = ReturnType<ReturnType<typeof useWorld>['spawn']>
