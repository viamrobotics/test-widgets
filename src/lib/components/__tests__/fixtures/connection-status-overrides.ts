import type { ComponentProps } from 'svelte'

import type ConnectionStatus from '../../ConnectionStatus.svelte'

export type Overrides = Partial<
	Pick<
		ComponentProps<typeof ConnectionStatus>,
		| 'connecting'
		| 'dialing'
		| 'disconnected'
		| 'disconnecting'
		| 'reconnecting'
		| 'reconnectionFailed'
	>
>
