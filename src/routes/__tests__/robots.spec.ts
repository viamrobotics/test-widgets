import { afterEach, describe, expect, it, vi } from 'vitest'

import { buildDialConf, buildDialConfs, loadRobots } from '../robots'

const robot = { host: 'h', partId: 'p', signalingAddress: 's' }

describe('loadRobots', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	it.each([undefined, ''])('returns {} for %j', (value) => {
		vi.stubEnv('VITE_PLAYGROUND_ROBOTS', value)
		expect(loadRobots()).toEqual({})
	})

	it('returns the record for valid JSON', () => {
		vi.stubEnv('VITE_PLAYGROUND_ROBOTS', JSON.stringify({ a: robot }))
		expect(loadRobots()).toEqual({ a: robot })
	})

	it('throws naming the env var for malformed input', () => {
		vi.stubEnv('VITE_PLAYGROUND_ROBOTS', '{nope')
		expect(() => loadRobots()).toThrow(/VITE_PLAYGROUND_ROBOTS/u)
	})

	it.each([
		{ shape: 'an empty object', value: '{}' },
		{
			shape: 'a config missing partId',
			value: JSON.stringify({ a: { host: 'h', signalingAddress: 's' } }),
		},
	])('throws naming the env var for valid JSON of the wrong shape: $shape', ({ value }) => {
		vi.stubEnv('VITE_PLAYGROUND_ROBOTS', value)
		expect(() => loadRobots()).toThrow(/VITE_PLAYGROUND_ROBOTS/u)
	})
})

describe('buildDialConf', () => {
	it('returns api-key credentials when both key fields are set', () => {
		const conf = buildDialConf({ ...robot, apiKeyId: 'id', apiKeyValue: 'secret' })

		expect(conf.credentials).toEqual({ type: 'api-key', payload: 'secret', authEntity: 'id' })
	})

	it('falls back serviceHost to host', () => {
		expect(buildDialConf(robot).serviceHost).toBe('h')
	})

	it('keeps an explicit serviceHost', () => {
		expect(buildDialConf({ ...robot, serviceHost: 'svc' }).serviceHost).toBe('svc')
	})

	it.each([
		{ disableSessions: undefined, expected: false },
		{ disableSessions: true, expected: true },
	])('coerces disableSessions $disableSessions to $expected', ({ disableSessions, expected }) => {
		expect(buildDialConf({ ...robot, disableSessions }).disableSessions).toBe(expected)
	})
})

describe('buildDialConfs', () => {
	it('keys the confs by partId', () => {
		const confs = buildDialConfs({
			first: { host: 'h1', partId: 'p1', signalingAddress: 's' },
			second: { host: 'h2', partId: 'p2', signalingAddress: 's' },
		})

		expect(Object.keys(confs)).toEqual(['p1', 'p2'])
		expect(confs['p2']?.host).toBe('h2')
	})
})
