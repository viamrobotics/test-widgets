import { describe, expect, it } from 'vitest'

import { readPastedConnection } from '../read-pasted-connection'

const typescriptSample = `import * as VIAM from '@viamrobotics/sdk';

const main = async () => {
  const host = 'rover-main.abc123.viam.cloud';

  const machine = await VIAM.createRobotClient({
    host,
    credentials: {
      type: 'api-key',
      payload: 'secret-key',
      authEntity: 'key-id',
    },
    signalingAddress: 'https://app.viam.com:443',
  });
};`

const pythonSample = `async def connect():
    opts = RobotClient.Options.with_api_key(
        api_key='secret-key',
        api_key_id='key-id'
    )
    return await RobotClient.at_address('rover-main.abc123.viam.cloud', opts)`

function config(name: string) {
	return {
		host: `${name}.example.com`,
		partId: `${name}-part`,
		signalingAddress: 'https://app.viam.com:443',
	}
}

describe(readPastedConnection, () => {
	it('reads the host, the API key, and the signaling address from the TypeScript sample', () => {
		expect(readPastedConnection(typescriptSample)).toEqual({
			kind: 'details',
			details: {
				name: 'rover-main',
				host: 'rover-main.abc123.viam.cloud',
				apiKeyId: 'key-id',
				apiKeyValue: 'secret-key',
				signalingAddress: 'https://app.viam.com:443',
			},
		})
	})

	it('reads the host and the API key from the Python sample', () => {
		expect(readPastedConnection(pythonSample)).toEqual({
			kind: 'details',
			details: {
				name: 'rover-main',
				host: 'rover-main.abc123.viam.cloud',
				apiKeyId: 'key-id',
				apiKeyValue: 'secret-key',
			},
		})
	})

	it('skips the key placeholders the CONNECT tab prints while the key is hidden', () => {
		const hidden = typescriptSample
			.replace('secret-key', '<API-KEY>')
			.replace('key-id', '<API-KEY-ID>')

		const pasted = readPastedConnection(hidden)

		expect(pasted?.kind === 'details' && pasted.details).toEqual({
			name: 'rover-main',
			host: 'rover-main.abc123.viam.cloud',
			signalingAddress: 'https://app.viam.com:443',
		})
	})

	it('reads one machine config as JSON into the details', () => {
		const pasted = readPastedConnection(JSON.stringify({ name: 'bench', ...config('bench') }))

		expect(pasted).toEqual({ kind: 'details', details: { name: 'bench', ...config('bench') } })
	})

	it('reads several machine configs as whole configs', () => {
		const pasted = readPastedConnection(
			JSON.stringify({ bench: config('bench'), rover: config('rover') })
		)

		expect(pasted).toEqual({
			kind: 'configs',
			configs: [
				{ name: 'bench', ...config('bench') },
				{ name: 'rover', ...config('rover') },
			],
		})
	})

	it('finds nothing in text with no connection detail', () => {
		expect(readPastedConnection('hello')).toBeUndefined()
	})
})
