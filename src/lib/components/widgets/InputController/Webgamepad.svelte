<!--
@component
Forwards a connected browser gamepad to the input controller as `triggerEvent` calls once its Forward gamepad button is on, and shows a Connected badge for the gamepad. It sends neutral events for any held control when forwarding turns off, the window loses focus, or the page hides. Events for separate controls do not contradict each other, so it joins no conflict group. It takes no config props. It works only on an input controller named `webgamepad`, and it needs a gamepad the browser has seen a button press on.
-->
<script
	lang="ts"
	module
>
	// The webgamepad module is the input controller that takes a browser gamepad's events.
	const WEBGAMEPAD_RESOURCE_NAME = 'webgamepad'

	// Threlte useGamepad button names → RDK input control names
	const CONTROL_MAP: Record<string, string> = {
		clusterBottom: 'ButtonSouth',
		clusterRight: 'ButtonEast',
		clusterLeft: 'ButtonWest',
		clusterTop: 'ButtonNorth',
		leftBumper: 'ButtonLT',
		rightBumper: 'ButtonRT',
		leftTrigger: 'AbsoluteZ',
		rightTrigger: 'AbsoluteRZ',
		select: 'ButtonSelect',
		start: 'ButtonStart',
		center: 'ButtonMenu',
		leftStickButton: 'ButtonLThumb',
		rightStickButton: 'ButtonRThumb',
	}

	// Threlte event types → RDK event types
	const EVENT_TYPE_MAP: Record<string, string> = {
		down: 'ButtonPress',
		press: 'ButtonPress',
		up: 'ButtonRelease',
		change: 'PositionChangeAbs',
	}

	// D-pad buttons map to Hat axes with signed values
	const DPAD_MAP: Record<string, { control: string; downValue: number }> = {
		directionalTop: { control: 'AbsoluteHat0Y', downValue: -1 },
		directionalBottom: { control: 'AbsoluteHat0Y', downValue: 1 },
		directionalLeft: { control: 'AbsoluteHat0X', downValue: -1 },
		directionalRight: { control: 'AbsoluteHat0X', downValue: 1 },
	}

	// Analog sticks emit {x, y} and map to separate X/Y controls
	const STICK_MAP: Record<string, { x: string; y: string }> = {
		leftStick: { x: 'AbsoluteX', y: 'AbsoluteY' },
		rightStick: { x: 'AbsoluteRX', y: 'AbsoluteRY' },
	}

	const FORWARDING_HINT = 'Forwarding. Each change is sent as one TriggerEvent.'
	const IDLE_HINT = 'Not forwarding. Turn on to send this gamepad’s changes as TriggerEvents.'
	const NO_GAMEPAD_HINT = 'No gamepad connected. Press a button on a gamepad to connect it.'
</script>

<script lang="ts">
	import { Canvas } from '@threlte/core'
	import { InputControllerClient, type InputControllerEvent } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'

	import type { LastSentEvent } from './last-sent-event'
	import type { StandardGamepadEvent } from './standard-gamepad-event'

	import { buildEventTime } from './input-event-time'
	import WebgamepadScene from './WebgamepadScene.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const buttonEventNames = new Set(['ButtonPress', 'ButtonRelease'])

	// The last event sent per control, so a release can neutralize what is still held.
	const lastSentByControl = new Map<string, LastSentEvent>()

	const hintId = $props.id()

	const client = createResourceClient(
		InputControllerClient,
		() => partID,
		() => resourceName
	)

	const triggerEventMutation = createResourceMutation(client, 'triggerEvent')

	const sectionErrors = useSectionErrors(() => ({ mutations: [triggerEventMutation] }))

	let isConnected = $state(false)
	let isForwarding = $state(false)

	// Read by a screen reader only. The badge and the hint are not live regions.
	let announcement = $state('')

	const isWebgamepad = $derived(resourceName.toLowerCase() === WEBGAMEPAD_RESOURCE_NAME)
	const badgeTone = $derived(isConnected ? 'badge-success' : 'badge-neutral')
	const badgeText = $derived(isConnected ? 'Connected' : 'Disconnected')

	const forwardingHint = $derived.by(() => {
		if (!isConnected) return NO_GAMEPAD_HINT
		return isForwarding ? FORWARDING_HINT : IDLE_HINT
	})

	function isHeld(last: LastSentEvent) {
		return last.event === 'ButtonPress' || last.value !== 0
	}

	function neutralEventName(lastEventName: string) {
		return buttonEventNames.has(lastEventName) ? 'ButtonRelease' : 'PositionChangeAbs'
	}

	async function sendEvents(events: InputControllerEvent[]) {
		await Promise.allSettled(
			events.map(async (icEvent) => triggerEventMutation.mutateAsync([icEvent]))
		)
	}

	async function triggerEvent(event: StandardGamepadEvent) {
		// Nothing is sent until the user engages forwarding.
		if (!isForwarding) {
			return
		}

		const time = buildEventTime(Date.now())

		const events: InputControllerEvent[] = []

		const dpad = DPAD_MAP[event.target]
		const stick = STICK_MAP[event.target]

		if (dpad) {
			// D-pad: translate to Hat axis with -1/0/1 value
			events.push({
				event: 'PositionChangeAbs',
				control: dpad.control,
				value: event.type === 'down' ? dpad.downValue : 0,
				time,
			})
		} else if (stick && typeof event.value === 'object') {
			// Analog sticks: emit separate X and Y events
			const eventType = EVENT_TYPE_MAP[event.type] ?? event.type
			events.push(
				{ event: eventType, control: stick.x, value: event.value.x, time },
				{ event: eventType, control: stick.y, value: event.value.y, time }
			)
		} else {
			// Buttons and analog triggers
			const control = CONTROL_MAP[event.target] ?? event.target
			const value = typeof event.value === 'number' ? event.value : 0
			// Digital buttons need ButtonPress/ButtonRelease derived from value (1=press, 0=release).
			// Analog controls (AbsoluteZ, AbsoluteRZ) use PositionChangeAbs from EVENT_TYPE_MAP.
			let eventType: string
			if (control.startsWith('Button')) {
				eventType = value > 0 ? 'ButtonPress' : 'ButtonRelease'
			} else {
				eventType = EVENT_TYPE_MAP[event.type] ?? event.type
			}

			events.push({ event: eventType, control, value, time })
		}

		for (const icEvent of events) {
			lastSentByControl.set(icEvent.control, { event: icEvent.event, value: icEvent.value })
		}

		await sendEvents(events)
	}

	// Every release path lands here. Once forwarding is off it does nothing, so two paths firing
	// together send the neutral events once.
	function releaseForwarding() {
		if (!isForwarding) {
			return
		}

		isForwarding = false

		const time = buildEventTime(Date.now())
		const neutralEvents: InputControllerEvent[] = []
		for (const [control, last] of lastSentByControl) {
			if (isHeld(last)) {
				neutralEvents.push({ event: neutralEventName(last.event), control, value: 0, time })
			}
		}

		lastSentByControl.clear()

		void sendEvents(neutralEvents)
	}

	function toggleForwarding() {
		if (!isConnected) {
			return
		}

		announcement = ''
		if (isForwarding) {
			releaseForwarding()
			return
		}

		isForwarding = true
	}

	// The toggle is not what stopped forwarding here, so say that it stopped.
	function releaseOnLeave() {
		if (isForwarding) {
			announcement = 'Forwarding stopped.'
		}

		releaseForwarding()
	}

	function setGamepadConnected(connected: boolean) {
		if (connected === isConnected) {
			return
		}

		isConnected = connected
		if (connected) {
			announcement = 'Gamepad connected.'
			return
		}

		// An unplugged gamepad has nothing left to forward.
		announcement = isForwarding
			? 'Gamepad disconnected. Forwarding stopped.'
			: 'Gamepad disconnected.'

		releaseForwarding()
	}

	// Unmount is a release path: closing the pane with a stick held must not leave it driving.
	$effect(() => releaseForwarding)
</script>

<svelte:window onblur={releaseOnLeave} />

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'hidden') {
			releaseOnLeave()
		}
	}}
/>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<ControlSection
			title="Web gamepad"
			class="min-w-0 flex-col gap-2"
			{sectionErrors}
		>
			{#if isWebgamepad}
				<!-- Hidden because a Threlte Canvas isn't actually shown,
				     but the context must be provided. -->
				<div hidden>
					<Canvas>
						<WebgamepadScene
							onchange={triggerEvent}
							onconnectionchange={setGamepadConnected}
						/>
					</Canvas>
				</div>

				<div class="flex flex-col items-start gap-2">
					<div class="flex items-center gap-2">
						<span class="control-label">Gamepad</span>
						<span class={['badge', badgeTone]}>{badgeText}</span>
					</div>
					<HeldBack
						reason={isConnected ? undefined : NO_GAMEPAD_HINT}
						reasonId={hintId}
					>
						{#snippet children(heldBack)}
							<button
								class={['button button-compact', isForwarding && 'button-dark']}
								type="button"
								aria-pressed={isForwarding}
								{...heldBack}
								aria-describedby={hintId}
								onclick={toggleForwarding}
							>
								Forward gamepad
							</button>
						{/snippet}
					</HeldBack>
					<p
						id={hintId}
						class="text-subtle-1 text-xs"
					>
						{forwardingHint}
					</p>
					<span
						class="sr-only"
						role="status"
					>
						{announcement}
					</span>
				</div>
			{:else}
				<Section.Text>Gamepad forwarding needs an input controller named webgamepad.</Section.Text>
			{/if}
		</ControlSection>
	{/snippet}
</ConnectionStatus>
