<!--
@component
Runs the model on tensors the person enters, using `infer`, and lists each output tensor with a copy button for the JSON. It reads `metadata` once and starts with one draft per input tensor, with the name, data type, and shape filled in, and the person adds the data. Each draft takes a name, a data type, a shape, and JSON data, and Execute is held back while a draft is incomplete or invalid and while an inference is in flight. It changes nothing on the machine, so it joins no conflict group. It takes no config props.
-->
<script
	lang="ts"
	module
>
	import { TENSOR_DATA_TYPES } from './tensor-data-type'

	const JSON_INDENT = 2
	const FIRST_SEEDED_DRAFT_ID = -1
	const DATA_TYPE_ITEMS = TENSOR_DATA_TYPES.map((dataType) => ({
		value: dataType,
		label: dataType,
	}))

	const NAME_DUPLICATE_MESSAGE = 'Give each input tensor a different name.'
	const INCOMPLETE_HINT = 'Enter a name and data for each tensor to execute.'
	const SHAPE_MESSAGE =
		'Enter Shape as whole numbers separated by commas, or leave it empty for a single value.'

	const DYNAMIC_SHAPE_MESSAGE =
		'The model takes any size where Shape reads -1. Replace each -1 with a size.'

	const DYNAMIC_EXTENT = /(?:^|,)\s*-1\s*(?:,|$)/u
	const BUSY_REASON = 'Wait for the inference in flight to finish.'
</script>

<script lang="ts">
	import type { FlatTensors, Metadata } from '@viamrobotics/sdk'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Folder, Select, TextField } from '@viamrobotics/prime-controls'
	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { MLModelClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import type { InferableResource } from './inferable-resource'
	import type { TensorDraft } from './tensor-draft'

	import { buildFlatTensors, type TensorInput } from './build-flat-tensors'
	import { DATA_HINT, describeDataError } from './describe-data-error'
	import { describeOutputTensors } from './describe-output-tensors'
	import { isMetadataResponse } from './metadata-response'
	import { parseTensorData, parseTensorShape } from './parse-tensor-input'
	import { DEFAULT_TENSOR_DATA_TYPE, isTensorDataType } from './tensor-data-type'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const idPrefix = $props.id()
	const incompleteHintId = `${idPrefix}-incomplete-hint`
	let nextDraftId = 0

	const client = createResourceClient<InferableResource>(
		// @ts-expect-error No resource type overlap
		MLModelClient,
		() => partID,
		() => resourceName
	)

	// @ts-expect-error No resource overlap
	const metadataQuery = createResourceQuery(client, 'metadata', () => ({ refetchInterval: false }))
	const inferMutation = createResourceMutation(client, 'infer')

	let editedTensors = $state<TensorDraft[] | undefined>()

	function newTensor(overrides: Partial<TensorDraft> = {}): TensorDraft {
		return {
			draftId: nextDraftId++,
			name: '',
			isNameFixed: false,
			isRemovable: false,
			dataType: DEFAULT_TENSOR_DATA_TYPE,
			shapeText: '',
			dataText: '',
			...overrides,
		}
	}

	const metadata = $derived.by((): Metadata | undefined => {
		const response: unknown = metadataQuery.data
		return isMetadataResponse(response) ? response.metadata : undefined
	})

	// Metadata's inputs are the drafts until the first edit, add, or remove. That edit copies them
	// into `editedTensors`, which then wins, so a Metadata refetch never overwrites a draft.
	// Seeded ids are negative, so they never meet the ids `newTensor` hands out.
	const seededTensors = $derived.by((): TensorDraft[] => {
		const inputInfo = metadata?.inputInfo ?? []
		if (inputInfo.length === 0) return [newTensor({ draftId: FIRST_SEEDED_DRAFT_ID })]
		return inputInfo.map((info, index) => ({
			draftId: FIRST_SEEDED_DRAFT_ID - index,
			name: info.name,
			isNameFixed: info.name !== '',
			isRemovable: false,
			dataType: isTensorDataType(info.dataType) ? info.dataType : DEFAULT_TENSOR_DATA_TYPE,
			shapeText: info.shape.join(', '),
			dataText: '',
		}))
	})

	const tensors = $derived(editedTensors ?? seededTensors)

	function findDraftField(draft: TensorDraft, key: string): unknown {
		for (const [name, value] of Object.entries(draft)) {
			if (name === key) return value
		}

		return undefined
	}

	function updateDraft(draftId: number, patch: Partial<TensorDraft>) {
		const current = tensors.find((draft) => draft.draftId === draftId)
		if (current === undefined) return
		const isChange = Object.entries(patch).some(
			([key, value]) => findDraftField(current, key) !== value
		)

		if (!isChange) return
		editedTensors = tensors.map((draft) =>
			draft.draftId === draftId ? { ...draft, ...patch } : draft
		)
	}

	function tensorTitle(draft: TensorDraft, index: number): string {
		return draft.name.trim() === '' ? `Input ${index + 1}` : draft.name.trim()
	}

	function isBlank(text: string): boolean {
		return text.trim() === ''
	}

	function hasDuplicateName(draft: TensorDraft): boolean {
		return (
			!isBlank(draft.name) &&
			tensors.some(
				(other) => other.draftId !== draft.draftId && other.name.trim() === draft.name.trim()
			)
		)
	}

	// An empty Shape is the scalar spelling, so it never holds Execute back.
	function isDraftIncomplete(draft: TensorDraft): boolean {
		return isBlank(draft.name) || isBlank(draft.dataText)
	}

	function nameMessage(draft: TensorDraft): string | undefined {
		return hasDuplicateName(draft) ? NAME_DUPLICATE_MESSAGE : undefined
	}

	function shapeMessage(draft: TensorDraft): string | undefined {
		if (parseTensorShape(draft.shapeText) !== undefined) return undefined
		return DYNAMIC_EXTENT.test(draft.shapeText) ? DYNAMIC_SHAPE_MESSAGE : SHAPE_MESSAGE
	}

	function dataMessage(draft: TensorDraft): string | undefined {
		if (isBlank(draft.dataText)) return undefined
		return describeDataError(draft.dataText, draft.dataType, draft.shapeText)
	}

	function messageId(draft: TensorDraft, field: string): string {
		return `${idPrefix}-${field}-${draft.draftId}-message`
	}

	const firstProblem = $derived.by((): { id: string; text: string } | undefined => {
		for (const draft of tensors) {
			const problems = [
				{ field: 'name', text: nameMessage(draft) },
				{ field: 'shape', text: shapeMessage(draft) },
				{ field: 'data', text: dataMessage(draft) },
			]

			const problem = problems.find((candidate) => candidate.text !== undefined)
			if (problem?.text !== undefined) {
				return { id: messageId(draft, problem.field), text: problem.text }
			}
		}

		return undefined
	})

	const isAnyDraftIncomplete = $derived(tensors.some((draft) => isDraftIncomplete(draft)))
	const isHintShown = $derived(firstProblem === undefined && isAnyDraftIncomplete)
	const executeDescriptionId = $derived(isHintShown ? incompleteHintId : firstProblem?.id)
	const isFormBlocked = $derived(firstProblem !== undefined || isAnyDraftIncomplete)
	const blockedReason = $derived.by((): string | undefined => {
		if (inferMutation.isPending) return BUSY_REASON
		if (firstProblem !== undefined) return firstProblem.text
		return isAnyDraftIncomplete ? INCOMPLETE_HINT : undefined
	})

	// The form already shows its own reason, so the button points at that text.
	const shownReasonId = $derived(
		!inferMutation.isPending && isFormBlocked ? executeDescriptionId : undefined
	)

	const canExecute = $derived(blockedReason === undefined)

	const statusText = $derived.by(() => {
		if (inferMutation.isPending) return 'Inferring.'
		return inferMutation.error ? 'Infer failed' : ''
	})

	function toTensorInput(draft: TensorDraft): TensorInput | undefined {
		const shape = parseTensorShape(draft.shapeText)
		const values = parseTensorData(draft.dataText, draft.dataType)
		if (shape === undefined || values === undefined) return undefined
		return { name: draft.name.trim(), dataType: draft.dataType, shape, values }
	}

	function execute() {
		if (!canExecute) return
		const inputs = tensors.map((draft) => toTensorInput(draft))
		const readyInputs = inputs.filter((input) => input !== undefined)
		if (readyInputs.length !== inputs.length) return
		inferMutation.mutate([buildFlatTensors(readyInputs)])
	}

	function addTensor() {
		editedTensors = [...tensors, newTensor({ isRemovable: true })]
	}

	function removeTensor(draftId: number) {
		editedTensors = tensors.filter((draft) => draft.draftId !== draftId)
	}

	function isInferResponse(value: unknown): value is { outputTensors?: FlatTensors } {
		return typeof value === 'object' && value !== null && 'outputTensors' in value
	}

	const outputRows = $derived.by(() => {
		const response: unknown = inferMutation.data
		if (!isInferResponse(response)) return []
		return describeOutputTensors(response.outputTensors)
	})

	const outputJson = $derived(
		JSON.stringify(
			Object.fromEntries(outputRows.map((row) => [row.name, row.summary])),
			undefined,
			JSON_INDENT
		)
	)
</script>

{#snippet wrappedReadout(labelId: string, label: string, value: string)}
	<div class="field-row min-w-0 items-start">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			{label}
		</span>
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0"
			role="group"
		>
			<span class="readout-value wrap-anywhere whitespace-normal">{value}</span>
		</span>
	</div>
{/snippet}

{#snippet fieldError(id: string, message: string | undefined)}
	{#if message !== undefined}
		<Hint
			{id}
			state="error"
		>
			{message}
		</Hint>
	{/if}
{/snippet}

{#snippet fieldHint(id: string, error: string | undefined, format: string)}
	<Hint
		{id}
		state={error === undefined ? undefined : 'error'}
	>
		{error ?? format}
	</Hint>
{/snippet}

<ApiSection
	class="flex-col gap-2"
	method="Infer"
	api={ResourceTriplets.MLModel}
	queries={[metadataQuery]}
	mutations={[inferMutation]}
>
	<div class="flex min-w-0 flex-col gap-2">
		{#each tensors as draft, index (draft.draftId)}
			{@const dataLabelId = `${idPrefix}-data-${draft.draftId}`}
			{@const message = nameMessage(draft)}
			{@const shapeError = shapeMessage(draft)}
			{@const dataError = dataMessage(draft)}
			<Folder title={tensorTitle(draft, index)}>
				<div class="field-grid min-w-0 gap-y-2">
					{#if !draft.isNameFixed || hasDuplicateName(draft)}
						<TextField
							bind:value={
								() => draft.name,
								(next) => updateDraft(draft.draftId, { name: next, isNameFixed: false })
							}
							label="Name"
							state={message === undefined ? undefined : 'error'}
							aria-describedby={message === undefined ? undefined : messageId(draft, 'name')}
						/>
						{@render fieldError(messageId(draft, 'name'), message)}
					{/if}
					<Select
						bind:value={
							() => draft.dataType,
							(next) => {
								if (isTensorDataType(next)) updateDraft(draft.draftId, { dataType: next })
							}
						}
						label="Data type"
						items={DATA_TYPE_ITEMS}
					/>
					<TextField
						bind:value={
							() => draft.shapeText, (next) => updateDraft(draft.draftId, { shapeText: next })
						}
						label="Shape"
						placeholder="1, 224, 224, 3"
						state={shapeError === undefined ? undefined : 'error'}
						aria-describedby={messageId(draft, 'shape')}
					/>
					{@render fieldHint(messageId(draft, 'shape'), shapeError, SHAPE_MESSAGE)}
					<div class="flex flex-col gap-1">
						<span
							id={dataLabelId}
							class="control-label"
						>
							Data
						</span>
						<CodeEditor
							bind:value={
								() => draft.dataText, (next) => updateDraft(draft.draftId, { dataText: next })
							}
							aria-labelledby={dataLabelId}
							class="h-24 [&_.cm-editor]:h-full"
							language="json"
							aria-invalid={dataError !== undefined}
							aria-describedby={messageId(draft, 'data')}
						/>
						{@render fieldHint(messageId(draft, 'data'), dataError, DATA_HINT)}
					</div>
					{#if draft.isRemovable}
						<button
							aria-label={`Remove ${tensorTitle(draft, index)}`}
							class="button button-compact justify-self-start"
							type="button"
							onclick={() => removeTensor(draft.draftId)}
						>
							Remove
						</button>
					{/if}
				</div>
			</Folder>
		{/each}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2">
		<button
			class="button button-compact"
			type="button"
			onclick={addTensor}
		>
			Add tensor
		</button>
		<HeldBack
			reason={blockedReason}
			reasonId={shownReasonId}
		>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
	<StatusLine
		text={statusText}
		isFailure={!inferMutation.isPending && Boolean(inferMutation.error)}
	/>
	{#if isHintShown}
		<p
			id={incompleteHintId}
			class="text-subtle-1 text-xs"
		>
			{INCOMPLETE_HINT}
		</p>
	{/if}

	{#if outputRows.length > 0}
		<div class="flex min-w-0 flex-col gap-2">
			<div class="flex items-center justify-between gap-2">
				<h4 class="text-xs font-semibold">Output</h4>
				<CopyButton
					data={outputJson}
					ariaLabel="Copy JSON"
				/>
			</div>
			{#each outputRows as row, index (row.name)}
				<Folder title={row.name}>
					<div class="field-grid min-w-0 gap-y-1">
						<ReadoutRow
							label="Data type"
							value={row.dataType}
						/>
						{@render wrappedReadout(`${idPrefix}-output-${index}-shape`, 'Shape', row.shape)}
						{@render wrappedReadout(
							`${idPrefix}-output-${index}-preview`,
							'First 8 values',
							row.preview
						)}
					</div>
				</Folder>
			{/each}
		</div>
	{/if}
</ApiSection>
