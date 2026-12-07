<script lang="ts">
	import { useThrelte } from '@threlte/core'
	import { Container, Text } from 'threlte-uikit'

	import { lightTextColors } from './color'
	import { type Detection, useDetections } from './context.svelte'
	import { BOX_BORDER_WIDTH_PX, INACTIVE_BOX_COLOR } from './draw-detection-boxes'

	interface Props {
		detection: Detection
		factor?: number
	}

	const { detection, factor = 0 }: Props = $props()

	const { size } = useThrelte()

	const context = useDetections('Detection')

	let hovering = $state(false)

	const factoredxMin = $derived(Number(detection.xMin) * factor)
	const factoredxMax = $derived(Number(detection.xMax) * factor)
	const factoredyMin = $derived(Number(detection.yMin) * factor)
	const factoredyMax = $derived(Number(detection.yMax) * factor)

	const isSelected = $derived(context.selected === detection.id)
	const isActive = $derived(isSelected || context.hovered.has(detection.id))

	// These are ballparking, but seem good enough for nearly all cases
	const isDetectionNearTop = $derived(factoredyMin < 30)
	const isDetectionNearRight = $derived(factoredxMin > $size.width * 0.66)
</script>

<Container
	positionType="absolute"
	positionLeft={factoredxMin}
	positionTop={factoredyMin}
	borderColor={isActive ? detection.color : INACTIVE_BOX_COLOR}
	borderWidth={BOX_BORDER_WIDTH_PX}
	width={factoredxMax - factoredxMin}
	height={factoredyMax - factoredyMin}
	onpointerenter={() => {
		context.hovered.add(detection.id)
		hovering = true
	}}
	onpointerleave={() => {
		context.hovered.delete(detection.id)
		hovering = false
	}}
	onclick={() => {
		context.selected = context.selected === detection.id ? null : detection.id
	}}
>
	{#if hovering}
		<Text
			positionType="absolute"
			positionBottom={isDetectionNearTop ? undefined : '100%'}
			positionTop={isDetectionNearTop ? -1 : undefined}
			positionLeft={isDetectionNearRight ? undefined : -2}
			positionRight={isDetectionNearRight ? -2 : undefined}
			borderColor={detection.color}
			backgroundColor={detection.color}
			color={lightTextColors.includes(detection.color) ? 'white' : 'black'}
			borderWidth={2}
			paddingX={8}
			paddingY={4}
			fontSize={11}
			fontWeight="medium"
			fontFamily="publicSans"
			text={`${detection.className} (${detection.confidence.toString()}%)`}
		/>
	{/if}
</Container>
