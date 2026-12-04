<!--
@component
The reset button beside an editable control that has no `action` prop, such as a slider. It puts
the control back on the live value. It keeps its box while the control is unedited and only hides,
so the row never changes width. A `NumberField` or `Point` takes its reset as `action` instead.

```svelte
<JointPositionSlider label="Joint 0" value={target} {onValueChange} />
<ResetToCurrentButton label="joint 0" current="12.5°" {isEdited} onreset={reset} />
```
-->
<script lang="ts">
	import { mdiBackupRestore } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	interface Props {
		/** The control's name, for the accessible name "Reset <label> to <current>". */
		label: string
		/** The live value as the user reads it, unit included. */
		current: string
		/** Whether the control holds an edit. Unedited, the button is hidden and out of the tab order. */
		isEdited: boolean
		onreset: () => void
	}

	const { label, current, isEdited, onreset }: Props = $props()
</script>

<!-- Disabled while unedited, so no tooltip opens over the hidden button. The button keeps its 24 px box (WCAG 2.5.8), and the negative margin keeps the row at the control's height. -->
<Tooltip disabled={!isEdited}>
	<Tooltip.Trigger class="flex shrink-0">
		<button
			type="button"
			class="input-button -my-1"
			style:visibility={isEdited ? undefined : 'hidden'}
			aria-label="Reset {label} to {current}"
			onclick={onreset}
		>
			<Icon
				icon={mdiBackupRestore}
				size="sm"
			/>
		</button>
	</Tooltip.Trigger>
	<Tooltip.Content>Reset to {current}</Tooltip.Content>
</Tooltip>
