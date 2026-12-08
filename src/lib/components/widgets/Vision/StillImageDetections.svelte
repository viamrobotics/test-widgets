<script lang="ts">
	import type { Detection } from '@viamrobotics/sdk'

	import type { Box } from './still-image-detections.ts'

	import { PERCENT } from '../../percent'
	import { labelToColor, lightTextColors } from './color'

	interface Props {
		/** The image file, drawn at full width and its own ratio. */
		file: File
		/** The image's natural size in pixels, the space the detection boxes are in. */
		width: number
		height: number
		detections: Detection[]
		alt: string
	}

	const { file, width, height, detections, alt }: Props = $props()

	const url = $derived(URL.createObjectURL(file))

	const boxes = $derived(
		detections
			.map((detection, index) => toBox(detection, index))
			.filter((box): box is Box => box !== undefined)
	)

	function toPercent(value: number, of: number) {
		return `${((value / of) * PERCENT).toString()}%`
	}

	function textColorFor(color: string) {
		return lightTextColors.includes(color) ? 'white' : 'black'
	}

	// Percentages of the natural size scale each box with the displayed image.
	function toBox(detection: Detection, index: number): Box | undefined {
		const { xMin, yMin, xMax, yMax, className } = detection
		if (xMin === undefined || yMin === undefined || xMax === undefined || yMax === undefined) {
			return undefined
		}

		const color = labelToColor(className)
		return {
			key: `${index.toString()}:${className}`,
			className,
			color,
			textColor: textColorFor(color),
			left: toPercent(Number(xMin), width),
			top: toPercent(Number(yMin), height),
			width: toPercent(Number(xMax - xMin), width),
			height: toPercent(Number(yMax - yMin), height),
		}
	}

	$effect(() => {
		const current = url
		return () => URL.revokeObjectURL(current)
	})
</script>

<div class="relative w-full overflow-hidden">
	<img
		class="block h-auto w-full"
		src={url}
		{alt}
		{width}
		{height}
	/>
	{#each boxes as box (box.key)}
		<div
			class="absolute box-border border-2"
			style:left={box.left}
			style:top={box.top}
			style:width={box.width}
			style:height={box.height}
			style:border-color={box.color}
			aria-hidden="true"
			data-testid="detection-box"
		>
			<span
				class="absolute top-0 left-0 px-1 text-xs"
				style:background-color={box.color}
				style:color={box.textColor}
			>
				{box.className}
			</span>
		</div>
	{/each}
</div>
