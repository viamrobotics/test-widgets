import { appRobotApi, Struct } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { transformComponentConfig } from '../transform-component-config.ts'

const QUALIFIED_API = 'my:qualified:api'
const QUALIFIED_MODEL = 'my:qualified:model'

describe('transformComponentConfig', () => {
	it.each([
		{ case: 'neither is qualified', api: 'not-qualified', model: 'my-model' },
		{ case: 'only the model is qualified', api: 'not-qualified', model: QUALIFIED_MODEL },
		{ case: 'only the api is qualified', api: QUALIFIED_API, model: 'my-model' },
		{ case: 'the api has an empty part', api: 'my::api', model: QUALIFIED_MODEL },
		{ case: 'the model has an empty part', api: QUALIFIED_API, model: 'my::model' },
		{ case: 'the api has four parts', api: 'my:qualified:api:extra', model: QUALIFIED_MODEL },
		{ case: 'the api has two parts', api: 'my:api', model: QUALIFIED_MODEL },
		{ case: 'the model has four parts', api: QUALIFIED_API, model: 'my:qualified:model:extra' },
		{ case: 'the model has two parts', api: QUALIFIED_API, model: 'my:model' },
	])('keeps namespace and type unless api and model are both qualified: $case', (row) => {
		const result = transformComponentConfig(
			new appRobotApi.ComponentConfig({
				api: row.api,
				model: row.model,
				namespace: 'my-namespace',
				type: 'my-type',
			})
		)

		expect(result.toJson()).toEqual({
			api: row.api,
			model: row.model,
			namespace: 'my-namespace',
			type: 'my-type',
		})
	})

	it('clears namespace and type when api and model are both qualified', () => {
		const result = transformComponentConfig(
			new appRobotApi.ComponentConfig({
				api: QUALIFIED_API,
				model: QUALIFIED_MODEL,
				namespace: 'my-namespace',
				type: 'my-type',
			})
		)

		expect(result.toJson()).toEqual({
			api: QUALIFIED_API,
			model: QUALIFIED_MODEL,
		})
	})

	describe('given a qualified api and model with a name and attributes', () => {
		const makeInput = () =>
			new appRobotApi.ComponentConfig({
				name: 'cam-0',
				api: QUALIFIED_API,
				model: QUALIFIED_MODEL,
				namespace: 'my-namespace',
				attributes: Struct.fromJson({ width_px: 640 }),
			})

		it('keeps the name and attributes in the copy', () => {
			const result = transformComponentConfig(makeInput())

			expect(result.toJson()).toEqual({
				name: 'cam-0',
				api: QUALIFIED_API,
				model: QUALIFIED_MODEL,
				attributes: { width_px: 640 },
			})
		})

		it('leaves the input unchanged', () => {
			const input = makeInput()

			transformComponentConfig(input)

			expect(input.toJson()).toEqual(makeInput().toJson())
		})
	})
})
