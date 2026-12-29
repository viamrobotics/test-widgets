import { mdiCheck, mdiClipboardAlertOutline } from '@mdi/js'

export type CopyResult = 'copied' | 'failed'

export type PasteResult = 'pasted' | 'failed'

export const RESULT_MS = 750

export const COPY_RESULT_TEXT: Record<CopyResult, string> = {
	copied: 'Copied',
	failed: 'Copy failed',
}

export const COPY_RESULT_ICON: Record<CopyResult, string> = {
	copied: mdiCheck,
	failed: mdiClipboardAlertOutline,
}

export const PASTE_RESULT_TEXT: Record<PasteResult, string> = {
	pasted: 'Pasted',
	failed: 'Paste failed',
}

export const PASTE_RESULT_ICON: Record<PasteResult, string> = {
	pasted: mdiCheck,
	failed: mdiClipboardAlertOutline,
}
