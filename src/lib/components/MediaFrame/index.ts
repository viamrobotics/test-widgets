import Actions from './MediaFrameActions.svelte'
import AddToDataset from './MediaFrameAddToDataset.svelte'
import CursorPosition from './MediaFrameCursorPosition.svelte'
import Options from './MediaFrameOptions.svelte'
import PictureInPicture from './MediaFramePictureInPicture.svelte'
import Root from './MediaFrameRoot.svelte'
import Screenshot from './MediaFrameScreenshot.svelte'
import StartAutomatically from './MediaFrameStartAutomatically.svelte'

export const MediaFrame: typeof Root & {
	Actions: typeof Actions
	AddToDataset: typeof AddToDataset
	CursorPosition: typeof CursorPosition
	Options: typeof Options
	PictureInPicture: typeof PictureInPicture
	Screenshot: typeof Screenshot
	StartAutomatically: typeof StartAutomatically
} = Object.assign(Root, {
	Actions,
	AddToDataset,
	CursorPosition,
	Options,
	PictureInPicture,
	Screenshot,
	StartAutomatically,
})
