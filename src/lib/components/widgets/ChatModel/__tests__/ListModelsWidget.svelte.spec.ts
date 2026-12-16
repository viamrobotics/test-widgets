import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { chatModelApi, ChatModelClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ListModelsWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	async () => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('ChatModel.ListModels', () => {
	it('lists each model, marking the default and an adapter base', async () => {
		stageQuery(ChatModelClient, 'listModels', {
			data: [
				new chatModelApi.ModelInfo({
					id: 'qwen',
					contextLength: 32_768,
					supportsTools: true,
					isDefault: true,
				}),
				new chatModelApi.ModelInfo({ id: 'me', baseModel: 'qwen', contextLength: 32_768 }),
			],
		})
		await renderInPane(Subject, { resourceName: 'test-llm' })

		expect(screen.getByRole('button', { name: 'qwen (default)' })).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'me' }))
		expect(screen.getByText('32768 tokens')).toBeInTheDocument()
	})

	it('says None when the service serves no models', async () => {
		stageQuery(ChatModelClient, 'listModels', { data: [] })
		await renderInPane(Subject, { resourceName: 'test-llm' })

		expect(screen.getByText('None')).toBeInTheDocument()
	})
})
