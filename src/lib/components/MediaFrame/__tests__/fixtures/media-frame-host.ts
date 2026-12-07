import type { ComponentProps } from 'svelte'

import type { MediaFrame } from '../../index'

export type RootProps = ComponentProps<typeof MediaFrame>
export type ScreenshotProps = ComponentProps<typeof MediaFrame.Screenshot>
export type PictureInPictureProps = ComponentProps<typeof MediaFrame.PictureInPicture>
export type AddToDatasetProps = ComponentProps<typeof MediaFrame.AddToDataset>

export type FormVariant = 'input' | 'autofocus' | 'skip-disabled' | 'button-only'
