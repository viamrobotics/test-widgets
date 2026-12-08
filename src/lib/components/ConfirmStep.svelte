<!--
@component
A send button with an optional armed step. A press arms it into Cancel and a confirm button, and
only the confirm press sends. The armed step holds until Cancel, the confirm press, or focus
leaving the pair. While the call is in flight the send button is busy and ignores presses. After
a success it holds a check for 500 ms and announces the result. After a failure it holds a cross
for 500 ms and announces "<label> failed", which stays until the next press.
-->
<script
	lang="ts"
	module
>
	const DONE_MS = 500
</script>

<script lang="ts">
	import { mdiCheck, mdiClose } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { tick } from 'svelte'

	import type { InFlightOutcome } from './in-flight-guard.svelte'

	import HeldBack from './HeldBack.svelte'

	interface Props {
		/** Idle label, such as "Reset to zero" or "Execute". */
		label: string
		/** The armed send button's label, such as "Confirm reset". */
		confirmLabel: string
		/** False sends on the first press with no armed step. */
		isConfirmRequired: boolean
		/** Why the send is held back, such as the host's group being busy with another call. */
		blockedReason?: string
		/** Bound by a host that locks its fields while armed. */
		isArmed?: boolean
		/** Sends the call. Pass the guard's `run` result, so `undefined` means the group was busy and nothing was sent. */
		onconfirm: () => Promise<InFlightOutcome> | undefined
	}

	let {
		label,
		confirmLabel,
		isConfirmRequired,
		onconfirm,
		blockedReason,
		isArmed = $bindable(),
	}: Props = $props()

	let doneTimer: ReturnType<typeof setTimeout> | undefined
	let isTornDown = false
	// Safari does not focus a clicked button, so pressing Confirm blurs Cancel with no next target.
	let isPointerDownInPair = false

	// Held here too, so an unbound host keeps its armed state when its props change.
	let isArmedLocally = $state(false)

	function setArmed(next: boolean) {
		isArmedLocally = next
		isArmed = next
	}

	let phase = $state<'ready' | 'pending' | 'done' | 'failed'>('ready')
	let announcement = $state('')
	let sendButton = $state<HTMLButtonElement>()
	let cancelButton = $state<HTMLButtonElement>()
	let armedPair = $state<HTMLDivElement>()

	// The host's group is busy with our own call while pending, and that state reads busy, not disabled.
	const sendBlockedReason = $derived(phase === 'ready' ? blockedReason : undefined)

	async function send() {
		phase = 'pending'
		const outcome = onconfirm()
		const result = outcome === undefined ? undefined : await outcome
		if (result === undefined || isTornDown) {
			phase = 'ready'
			return
		}

		phase = result === 'succeeded' ? 'done' : 'failed'
		announcement = result === 'succeeded' ? `${label}: done` : `${label} failed`
		doneTimer = setTimeout(() => {
			phase = 'ready'
		}, DONE_MS)
	}

	function disarm() {
		isPointerDownInPair = false
		setArmed(false)
	}

	async function focusSendButton() {
		await tick()
		sendButton?.focus()
	}

	async function arm() {
		setArmed(true)
		await tick()
		cancelButton?.focus()
	}

	function onsendclick() {
		if (phase === 'pending' || sendBlockedReason !== undefined) return
		clearTimeout(doneTimer)
		phase = 'ready'
		announcement = ''
		if (isConfirmRequired) {
			void arm()
			return
		}

		void send()
	}

	function oncancelclick() {
		if (!isArmedLocally) return
		disarm()
		void focusSendButton()
	}

	function onconfirmclick() {
		if (!isArmedLocally || phase === 'pending' || blockedReason !== undefined) return
		disarm()
		void focusSendButton()
		void send()
	}

	function onfocusout(event: FocusEvent) {
		if (!isArmedLocally) return
		const nextFocusTarget = event.relatedTarget
		if (nextFocusTarget instanceof Node && armedPair?.contains(nextFocusTarget)) return
		if (nextFocusTarget === null && isPointerDownInPair) return
		disarm()
	}

	function onpointerdown() {
		isPointerDownInPair = true
	}

	function onpointerend() {
		isPointerDownInPair = false
	}

	$effect(() => () => {
		isTornDown = true
		clearTimeout(doneTimer)
	})
</script>

<svelte:window
	onpointerup={onpointerend}
	onpointercancel={onpointerend}
/>

<div class="flex flex-wrap justify-end gap-2">
	<span
		class="sr-only"
		aria-live="polite"
	>
		{announcement}
	</span>
	{#if isArmedLocally}
		<div
			bind:this={armedPair}
			class="flex flex-wrap justify-end gap-2"
			{onfocusout}
		>
			<button
				bind:this={cancelButton}
				class="button button-compact"
				type="button"
				{onpointerdown}
				onclick={oncancelclick}
			>
				Cancel
			</button>
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-compact button-danger"
						type="button"
						{onpointerdown}
						{...heldBack}
						onclick={onconfirmclick}
					>
						{confirmLabel}
					</button>
				{/snippet}
			</HeldBack>
		</div>
	{:else}
		<HeldBack reason={sendBlockedReason}>
			{#snippet children(heldBack)}
				<button
					bind:this={sendButton}
					class="button button-dark button-compact"
					type="button"
					aria-busy={phase === 'pending'}
					{...heldBack}
					onclick={onsendclick}
				>
					{#if phase === 'pending'}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{:else if phase === 'done'}
						<Icon
							icon={mdiCheck}
							size="sm"
						/>
					{:else if phase === 'failed'}
						<Icon
							icon={mdiClose}
							size="sm"
						/>
					{/if}
					{label}
				</button>
			{/snippet}
		</HeldBack>
	{/if}
</div>
