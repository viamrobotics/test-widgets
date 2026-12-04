<script lang="ts">
	import type { JsonValue } from '@viamrobotics/sdk'

	import { Select, ToggleButtons } from '@viamrobotics/prime-controls'
	import { isEqual } from 'lodash-es'

	import type { VariantField } from './variant-fields'

	import { fieldLabel } from './field-label'
	import { fieldValueLabel } from './field-value-label'

	interface Props {
		field: VariantField
		/** The selected variant's value for this field, undefined when the variant lacks it. */
		value: JsonValue | undefined
		/** Called with the picked value, or undefined when the pick is the absent option. */
		onPick: (value: JsonValue | undefined) => void
	}

	const { field, value, onPick }: Props = $props()

	// A field draws as ToggleButtons with 2 or 3 options whose labels total at most 12 characters, else a Select.
	// The toggle gets about 138 px at 320 px wide, and 12 characters in 3 options measure 123 px.
	const TOGGLE_MIN_OPTIONS = 2
	const TOGGLE_MAX_OPTIONS = 3
	const TOGGLE_MAX_TOTAL_LENGTH = 12

	const ABSENT_ITEM_VALUE = 'absent'
	const ABSENT_LABEL = 'Not set'

	// prime-controls `Select` values are strings, so each item's value is its index in `field.values`.
	// A field some variants lack ends with an option that picks one of them.
	const items = $derived([
		...field.values.map((fieldValue, index) => ({
			value: String(index),
			label: fieldValueLabel(fieldValue),
		})),
		...(field.hasAbsent ? [{ value: ABSENT_ITEM_VALUE, label: ABSENT_LABEL }] : []),
	])

	const selectedIndex = $derived(field.values.findIndex((fieldValue) => isEqual(fieldValue, value)))

	const getSelected = () => {
		if (value === undefined) return field.hasAbsent ? ABSENT_ITEM_VALUE : ''
		return selectedIndex === -1 ? '' : String(selectedIndex)
	}

	const pick = (next: string | undefined) => {
		if (next === undefined || next === '') return
		if (next === ABSENT_ITEM_VALUE) {
			onPick(undefined)
			return
		}
		const picked = field.values[Number(next)]
		if (picked === undefined) return
		onPick(picked)
	}

	const totalLabelLength = $derived(items.reduce((total, item) => total + item.label.length, 0))

	const isToggle = $derived(
		items.length >= TOGGLE_MIN_OPTIONS &&
			items.length <= TOGGLE_MAX_OPTIONS &&
			totalLabelLength <= TOGGLE_MAX_TOTAL_LENGTH
	)

	const labelId = $props.id()
</script>

<div class="field-row min-w-0">
	<span
		id={labelId}
		class="control-label min-w-0 shrink-0 truncate"
		title={fieldLabel(field.key)}
	>
		{fieldLabel(field.key)}
	</span>
	<div class="min-w-0 flex-1">
		{#if isToggle}
			<ToggleButtons
				{items}
				bind:value={getSelected, pick}
				aria-labelledby={labelId}
			/>
		{:else}
			<Select
				{items}
				bind:value={getSelected, pick}
				aria-labelledby={labelId}
				placeholder="-"
			/>
		{/if}
	</div>
</div>
