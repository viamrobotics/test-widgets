<script
	module
	lang="ts"
>
	const MINIMUM_RPM = 0
</script>

<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint } from '@viamrobotics/prime-ui'

	import { readValidRpm } from './read-valid-rpm'
	import { resolveMaxRpm } from './resolve-max-rpm'

	interface Props {
		/** Help text for the field's info tooltip. */
		hint: string
		/** The typed speed in revolutions per minute. An empty field is `undefined`. */
		value?: number
		/**
		 * The most RPM a send may carry, from the gpio motor config's `max_rpm`, in revolutions per
		 * minute. The field caps at it, and a value over it is flagged and never clamped. Used only
		 * when finite and above 0. @default undefined
		 */
		maxRpm?: number
	}

	let { value = $bindable(), hint, maxRpm }: Props = $props()

	const messageId = $props.id()

	const limit = $derived(resolveMaxRpm(maxRpm))
	const isOverLimit = $derived(
		value !== undefined && limit !== undefined && Number.isFinite(value) && value > limit
	)

	const isInvalid = $derived(readValidRpm(value, maxRpm) === undefined)
	const errorMessage = $derived(
		isOverLimit ? `RPM cannot exceed the motor's limit of ${limit}.` : 'Enter an RPM of 0 or more.'
	)
</script>

<NumberField
	bind:value
	label="RPM"
	{hint}
	min={MINIMUM_RPM}
	max={limit}
	state={isInvalid ? 'error' : undefined}
	clearable
	aria-describedby={isInvalid ? messageId : undefined}
/>
{#if isInvalid}
	<Hint
		id={messageId}
		state="error"
		role="alert"
	>
		{errorMessage}
	</Hint>
{/if}
