import type { CameraClient } from '@viamrobotics/sdk'

export type GetImagesResponse = Awaited<ReturnType<CameraClient['getImages']>>
