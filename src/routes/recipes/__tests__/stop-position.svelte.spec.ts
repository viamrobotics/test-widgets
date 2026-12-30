import '../../../app.css'

import type { Component } from 'svelte'

import { fireEvent, render } from '@testing-library/svelte'
import {
	shownStatusText,
	statusLineOf,
	stopButton,
} from '#lib/components/__tests__/fixtures/locators.js'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import ArmControl from '../arm/control-interface.svelte'
import ArmCard from '../arm/test-card.svelte'
import BaseControl from '../base/control-interface.svelte'
import BaseCard from '../base/test-card.svelte'
import GantryControl from '../gantry/control-interface.svelte'
import GantryCard from '../gantry/test-card.svelte'
import GripperControl from '../gripper/control-interface.svelte'
import GripperCard from '../gripper/test-card.svelte'
import MotorControl from '../motor/control-interface.svelte'
import MotorCard from '../motor/test-card.svelte'
import ServoControl from '../servo/control-interface.svelte'
import ServoCard from '../servo/test-card.svelte'
import StateMachineCard from '../state-machine/test-card.svelte'
import TaskCard from '../task/test-card.svelte'

const NARROW_PX = 400
const WIDE_PX = 900

interface Recipe {
	name: string
	recipe: Component<{ partID: string; resourceName: string }>
}

const recipes: Recipe[] = [
	{ name: 'Arm control interface', recipe: ArmControl },
	{ name: 'Arm test card', recipe: ArmCard },
	{ name: 'Base control interface', recipe: BaseControl },
	{ name: 'Base test card', recipe: BaseCard },
	{ name: 'Gantry control interface', recipe: GantryControl },
	{ name: 'Gantry test card', recipe: GantryCard },
	{ name: 'Gripper control interface', recipe: GripperControl },
	{ name: 'Gripper test card', recipe: GripperCard },
	{ name: 'Motor control interface', recipe: MotorControl },
	{ name: 'Motor test card', recipe: MotorCard },
	{ name: 'Servo control interface', recipe: ServoControl },
	{ name: 'Servo test card', recipe: ServoCard },
	{ name: 'StateMachine test card', recipe: StateMachineCard },
	{ name: 'Task test card', recipe: TaskCard },
]

const cases = recipes.flatMap(({ name, recipe }) =>
	[NARROW_PX, WIDE_PX].map((width) => ({ name, recipe, width }))
)

function stopCorner() {
	const { left, top } = stopButton().getBoundingClientRect()
	return { left, top }
}

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
}))

describe('Stop in a recipe', () => {
	it.each(cases)('stays put in the $name at $width px', async ({ recipe, width }) => {
		await page.viewport(width, 1200)
		render(recipe, { props: { partID: 'test-part', resourceName: 'test-resource' } })
		await document.fonts.ready
		const idle = stopCorner()

		await fireEvent.click(stopButton())
		expect(stopCorner(), 'while sending').toEqual(idle)

		await mutationCall('stop').reject(new Error('refused'))
		await expect.poll(() => shownStatusText(statusLineOf(stopButton()))).toBe('Stop failed')
		expect(stopCorner(), 'after a failure').toEqual(idle)
	})
})
