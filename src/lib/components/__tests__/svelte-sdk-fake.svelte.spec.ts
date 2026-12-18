import { BoardClient, GantryClient, MachineConnectionEvent, RobotClient } from '@viamrobotics/sdk'
import { flushSync } from 'svelte'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import {
	createResourceClient,
	createResourceMutation,
	createResourceQuery,
	createRobotMutation,
	createRobotQuery,
	createStreamClient,
	holdRefetches,
	mutationCall,
	mutationCalls,
	queryRequest,
	queryRequests,
	refetchCall,
	resourceStatus,
	stageConnectionStatus,
	stageQuery,
	stageResourceStatuses,
	stageRobotQuery,
	stageStream,
	streamRequests,
	stubClient,
	stubRobotClient,
	useConnectionStatus,
	useResourceStatuses,
	useRobotClient,
} from './fixtures/svelte-sdk-fake.svelte.js'

const robotClient = { current: undefined, partID: 'part-1' }

function mountHooks<R>(create: () => R): R {
	const created: R[] = []
	const destroy = $effect.root(() => {
		created.push(create())
	})

	onTestFinished(destroy)
	flushSync()
	const [value] = created
	if (value === undefined) throw new Error('The hooks never ran')
	return value
}

function gantry(name = 'gantry-1') {
	return createResourceClient(
		GantryClient,
		() => 'part-1',
		() => name
	)
}

function camera(name = 'camera-1') {
	return createStreamClient(
		() => 'part-1',
		() => name
	)
}

function useFakeTimers() {
	vi.useFakeTimers()
	onTestFinished(() => {
		vi.useRealTimers()
	})
}

function disabledPosition() {
	return mountHooks(() => createResourceQuery(gantry(), 'getPosition', () => ({ enabled: false })))
}

describe('svelte-sdk fake', () => {
	describe('reset between tests', () => {
		it('stages a query, a client stub, a connection status, statuses, a stream, a request, and a call', () => {
			stageQuery(GantryClient, 'isMoving', { data: true })
			stubClient(GantryClient, undefined)
			stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)
			stageResourceStatuses([resourceStatus({ name: 'builtin', subtype: 'motion' })])
			stageStream({ mediaStream: new MediaStream() })
			const query = mountHooks(() => createResourceQuery(gantry(), 'isMoving'))
			const stream = mountHooks(() => camera())

			mountHooks(() => createResourceMutation(gantry(), 'stop')).mutate([])

			expect(query.data).toBe(true)
			expect(stream.mediaStream).not.toBeNull()
			expect(queryRequests()).toHaveLength(1)
			expect(streamRequests()).toHaveLength(1)
			expect(mutationCalls()).toHaveLength(1)
		})

		it('starts the next test with nothing staged and nothing recorded', () => {
			const requestsBefore = queryRequests().length
			const streamRequestsBefore = streamRequests().length
			const callsBefore = mutationCalls().length

			const hooks = mountHooks(() => ({
				client: gantry(),
				query: createResourceQuery(gantry(), 'isMoving'),
				connection: useConnectionStatus(() => 'part-1'),
				statuses: useResourceStatuses(() => 'part-1'),
				stream: camera(),
			}))

			expect(requestsBefore, 'query requests').toBe(0)
			expect(streamRequestsBefore, 'stream requests').toBe(0)
			expect(hooks.stream.mediaStream, 'staged stream').toBeNull()
			expect(callsBefore, 'mutation calls').toBe(0)
			expect(hooks.query.data, 'staged query').toBeUndefined()
			expect(hooks.client.current, 'client stub').toEqual({})
			expect(hooks.connection.current, 'connection status').toBe(MachineConnectionEvent.CONNECTED)
			expect(hooks.statuses.current, 'resource statuses').toEqual([])
		})
	})

	describe('createStreamClient', () => {
		it('has no stream and no error until one is staged', () => {
			const stream = mountHooks(() => camera())

			expect({ mediaStream: stream.mediaStream, error: stream.error }).toEqual({
				mediaStream: null,
				error: undefined,
			})
		})

		it('returns the staged stream and error', () => {
			const mediaStream = new MediaStream()
			const error = new Error('stream dropped')
			stageStream({ mediaStream, error })

			const stream = mountHooks(() => camera())

			expect(stream.mediaStream).toBe(mediaStream)
			expect(stream.error).toBe(error)
		})

		it('uses a stream staged for its camera name over one staged for all cameras', () => {
			const everyCamera = new MediaStream()
			const oneCamera = new MediaStream()
			stageStream({ mediaStream: everyCamera })
			stageStream({ mediaStream: oneCamera }, { name: 'camera-1' })

			const hooks = mountHooks(() => ({ one: camera('camera-1'), other: camera('camera-2') }))

			expect(hooks.one.mediaStream).toBe(oneCamera)
			expect(hooks.other.mediaStream).toBe(everyCamera)
		})

		it('logs each createStreamClient call, marked released once the component that made it is destroyed', () => {
			const destroy = $effect.root(() => {
				camera('camera-1')
			})
			flushSync()

			expect(streamRequests()).toEqual([{ partID: 'part-1', name: 'camera-1', isReleased: false }])

			destroy()

			expect(streamRequests().map((request) => request.isReleased)).toEqual([true])
		})
	})

	describe('createResourceQuery', () => {
		it('reads the staged data as a success', () => {
			stageQuery(GantryClient, 'getPosition', { data: [12, 34] })

			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect({ data: query.data, status: query.status }).toEqual({
				data: [12, 34],
				status: 'success',
			})
		})

		it('reads a staged error as a failed read that is no longer fetching', () => {
			const failure = new Error('gantry unreachable')
			stageQuery(GantryClient, 'getPosition', { error: failure })

			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect({
				error: query.error,
				fetchStatus: query.fetchStatus,
				isLoading: query.isLoading,
				status: query.status,
			}).toEqual({ error: failure, fetchStatus: 'idle', isLoading: false, status: 'error' })
		})

		it('reads as a first load in flight while nothing is staged', () => {
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect({
				fetchStatus: query.fetchStatus,
				isLoading: query.isLoading,
				status: query.status,
			}).toEqual({ fetchStatus: 'fetching', isLoading: true, status: 'pending' })
		})

		it('updates a reader when data is staged after the query was created', () => {
			const hooks = mountHooks(() => {
				const query = createResourceQuery(gantry(), 'isMoving')
				const label = $derived(query.data ? 'Moving' : 'Idle')
				return {
					get label() {
						return label
					},
				}
			})

			stageQuery(GantryClient, 'isMoving', { data: true })

			expect(hooks.label).toBe('Moving')
		})

		it('prefers a stage for one resource over a stage for every resource', () => {
			stageQuery(GantryClient, 'isMoving', { data: false })
			stageQuery(GantryClient, 'isMoving', { data: true }, { name: 'gantry-2' })

			const queries = mountHooks(() => [
				createResourceQuery(gantry('gantry-1'), 'isMoving'),
				createResourceQuery(gantry('gantry-2'), 'isMoving'),
			])

			expect(queries.map((query) => query.data)).toEqual([false, true])
		})
	})

	describe('enabled', () => {
		it('has no data and fetches nothing while the options say enabled: false', () => {
			useFakeTimers()
			stageQuery(GantryClient, 'isMoving', { data: true })
			const query = mountHooks(() =>
				createResourceQuery(gantry(), 'isMoving', () => ({ enabled: false, refetchInterval: 1000 }))
			)

			vi.advanceTimersByTime(3000)

			expect(query.data).toBeUndefined()
			expect(queryRequest('isMoving').fetches).toBe(0)
		})

		it('fetches once and reads the stage when enabled turns true', () => {
			stageQuery(GantryClient, 'isMoving', { data: true })
			let enabled = $state(false)
			const query = mountHooks(() => createResourceQuery(gantry(), 'isMoving', () => ({ enabled })))

			enabled = true
			flushSync()

			expect(query.data).toBe(true)
			expect(queryRequest('isMoving').fetches).toBe(1)
		})
	})

	describe('refetchInterval', () => {
		it('fetches on mount and again at each interval the options ask for', () => {
			useFakeTimers()
			mountHooks(() => createResourceQuery(gantry(), 'isMoving', () => ({ refetchInterval: 1000 })))

			vi.advanceTimersByTime(3000)

			expect(queryRequest('isMoving').fetches).toBe(4)
		})

		it('stops refetching once the interval turns false', () => {
			useFakeTimers()
			let refetchInterval = $state<number | false>(1000)
			mountHooks(() => createResourceQuery(gantry(), 'isMoving', () => ({ refetchInterval })))

			refetchInterval = false
			flushSync()
			vi.advanceTimersByTime(3000)

			expect(queryRequest('isMoving').fetches).toBe(1)
		})

		it('follows a new interval', () => {
			useFakeTimers()
			let refetchInterval = $state<number | false>(1000)
			mountHooks(() => createResourceQuery(gantry(), 'isMoving', () => ({ refetchInterval })))

			refetchInterval = 500
			flushSync()
			vi.advanceTimersByTime(1500)

			expect(queryRequest('isMoving').fetches).toBe(4)
		})
	})

	describe('request record', () => {
		it('reads the method, the resource, and the arguments and options the widget asks for now', () => {
			let pin = $state('7')
			mountHooks(() =>
				createResourceQuery(
					createResourceClient(
						BoardClient,
						() => 'part-1',
						() => 'board-1'
					),
					'getGPIO',
					(): [pin: string] => [pin],
					() => ({ refetchInterval: 500 })
				)
			)

			pin = '8'

			expect(queryRequest('getGPIO')).toMatchObject({
				args: ['8'],
				method: 'getGPIO',
				name: 'board-1',
				options: { refetchInterval: 500 },
				partID: 'part-1',
			})
		})

		it('reads a lone argument after the method as the options, as the real hook does', () => {
			mountHooks(() => createResourceQuery(gantry(), 'isMoving', () => ({ refetchInterval: 1000 })))

			expect(queryRequest('isMoving')).toMatchObject({
				args: undefined,
				options: { refetchInterval: 1000 },
			})
		})

		it('counts a refetch as a fetch', async () => {
			const query = mountHooks(() => createResourceQuery(gantry(), 'isMoving'))

			await query.refetch()

			expect(queryRequest('isMoving').fetches).toBe(2)
		})

		it('throws naming the method when no query asked for it', () => {
			mountHooks(() => createResourceQuery(gantry(), 'isMoving'))

			expect(() => queryRequest('getPosition')).toThrow('No query was created for getPosition')
		})
	})

	describe('refetch of a disabled query', () => {
		it('counts a fetch and reads the staged data once it resolves', async () => {
			stageQuery(GantryClient, 'getPosition', { data: [1, 2] })
			const query = disabledPosition()

			await query.refetch()

			expect({ data: query.data, fetches: queryRequest('getPosition').fetches }).toEqual({
				data: [1, 2],
				fetches: 1,
			})
		})

		it('resolves with an error result for the staged error', async () => {
			const failure = new Error('gantry unreachable')
			stageQuery(GantryClient, 'getPosition', { error: failure })
			const query = disabledPosition()

			const { error, isError, status } = await query.refetch()

			expect({ error, isError, status }).toEqual({ error: failure, isError: true, status: 'error' })
			expect(query.error).toBe(failure)
		})

		it('stays in flight while the spec holds it, then reads the stage on resolve', async () => {
			stageQuery(GantryClient, 'getPosition', { data: [1, 2] })
			holdRefetches('getPosition')
			const query = disabledPosition()

			const pending = query.refetch()
			flushSync()
			const whileHeld = {
				data: query.data,
				isFetching: query.isFetching,
				isLoading: query.isLoading,
			}

			await refetchCall('getPosition').resolve()
			await pending

			expect(whileHeld).toEqual({ data: undefined, isFetching: true, isLoading: true })
			expect({ data: query.data, isFetching: query.isFetching }).toEqual({
				data: [1, 2],
				isFetching: false,
			})
		})

		it('fails a held refetch with the error the spec rejects it with', async () => {
			const failure = new Error('timed out')
			holdRefetches('getPosition')
			const query = disabledPosition()

			const pending = query.refetch()
			await refetchCall('getPosition').reject(failure)

			const { error, isError } = await pending
			expect({ error, isError }).toEqual({ error: failure, isError: true })
			expect({ error: query.error, isFetching: query.isFetching }).toEqual({
				error: failure,
				isFetching: false,
			})
		})

		it('refuses to settle a held refetch twice', async () => {
			holdRefetches('getPosition')
			const query = disabledPosition()
			void query.refetch()

			await refetchCall('getPosition').resolve()

			await expect(refetchCall('getPosition').resolve()).rejects.toThrow(
				'This getPosition refetch has already settled'
			)
		})

		it('throws at the lookup when no refetch was held', () => {
			expect(() => refetchCall('getPosition')).toThrow('getPosition was never refetched while held')
		})
	})

	describe('stage flags', () => {
		it('reads data with a background refetch as a success that is fetching', () => {
			stageQuery(GantryClient, 'getPosition', { data: [1, 2], refetching: true })

			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect({
				data: query.data,
				isFetching: query.isFetching,
				isLoading: query.isLoading,
				isRefetching: query.isRefetching,
				status: query.status,
			}).toEqual({
				data: [1, 2],
				isFetching: true,
				isLoading: false,
				isRefetching: true,
				status: 'success',
			})
		})

		it('reads a settled stage with no data and no error as a finished read', () => {
			stageQuery(GantryClient, 'getPosition', { settled: true })

			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect({
				data: query.data,
				error: query.error,
				isFetching: query.isFetching,
				status: query.status,
			}).toEqual({ data: undefined, error: null, isFetching: false, status: 'success' })
		})
	})

	describe('staging by arguments', () => {
		it('reads different data for the same method with different arguments', () => {
			stageQuery(BoardClient, 'getPWM', { data: 0 })
			stageQuery(BoardClient, 'getPWM', { data: 0.1 }, { args: ['1'] })
			stageQuery(BoardClient, 'getPWM', { data: 0.2 }, { args: ['2'] })

			const queries = mountHooks(() => {
				const board = createResourceClient(
					BoardClient,
					() => 'part-1',
					() => 'board-1'
				)

				return [
					createResourceQuery(board, 'getPWM', (): [pin: string] => ['1'], {}),
					createResourceQuery(board, 'getPWM', (): [pin: string] => ['2'], {}),
					createResourceQuery(board, 'getPWM', (): [pin: string] => ['3'], {}),
				]
			})

			expect(queries.map((query) => query.data)).toEqual([0.1, 0.2, 0])
		})
	})

	describe('dataUpdatedAt', () => {
		it('advances on a staged change and on each fetch', async () => {
			stageQuery(GantryClient, 'getPosition', { data: [1] })
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))
			const mounted = query.dataUpdatedAt

			stageQuery(GantryClient, 'getPosition', { data: [2] })
			const staged = query.dataUpdatedAt
			await query.refetch()
			const refetched = query.dataUpdatedAt

			expect(mounted, 'after mount').toBeGreaterThan(0)
			expect(staged, 'after a staged change').toBeGreaterThan(mounted)
			expect(refetched, 'after a refetch').toBeGreaterThan(staged)
		})

		it('keeps the last success time when a staged error arrives with data', () => {
			stageQuery(GantryClient, 'getPosition', { data: [1] })
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))
			const before = query.dataUpdatedAt

			stageQuery(GantryClient, 'getPosition', { data: [1], error: new Error('read failed') })

			expect(query.status).toBe('error')
			expect(before, 'after the success').toBeGreaterThan(0)
			expect(query.dataUpdatedAt, 'after the staged error').toBe(before)
		})

		it('keeps the last success time when a refetch fails', async () => {
			stageQuery(GantryClient, 'getPosition', { data: [1] })
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))
			const before = query.dataUpdatedAt
			holdRefetches('getPosition')

			void query.refetch()
			await refetchCall('getPosition').reject(new Error('read failed'))

			expect(query.status).toBe('error')
			expect(query.dataUpdatedAt).toBe(before)
		})

		it('is 0 for a query that never had data', () => {
			stageQuery(GantryClient, 'getPosition', { error: new Error('read failed') })
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect(query.dataUpdatedAt).toBe(0)
		})

		it('is 0 while there is nothing to show', () => {
			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect(query.dataUpdatedAt).toBe(0)
		})
	})

	describe('client class', () => {
		it('records the class on the query request and the mutation call', () => {
			const board = mountHooks(() =>
				createResourceClient(
					BoardClient,
					() => 'part-1',
					() => 'board-1'
				)
			)

			mountHooks(() => createResourceQuery(board, 'getGPIO', (): [pin: string] => ['7']))
			mountHooks(() => createResourceMutation(board, 'setGPIO')).mutate(['7', true])

			expect(queryRequest('getGPIO').clientClass).toBe(BoardClient)
			expect(mutationCall('setGPIO').clientClass).toBe(BoardClient)
		})
	})

	describe('robot hooks', () => {
		it('stages, logs, and exposes the options of a robot query', () => {
			stageRobotQuery('resourceNames', { data: [] })

			const query = mountHooks(() =>
				createRobotQuery(robotClient, 'resourceNames', () => ({ refetchInterval: 1000 }))
			)

			expect(query.data).toEqual([])
			expect(queryRequest('resourceNames')).toMatchObject({
				clientClass: undefined,
				fetches: 1,
				kind: 'robot',
				options: { refetchInterval: 1000 },
				partID: 'part-1',
			})
		})

		it('keeps a robot stage apart from a resource stage of the same method', () => {
			stageRobotQuery('resourceNames', { data: [] })

			const query = mountHooks(() => createResourceQuery(gantry(), 'getPosition'))

			expect(query.data).toBeUndefined()
		})

		it('records a robot mutation and holds it until the spec settles it', async () => {
			const mutation = mountHooks(() => createRobotMutation(robotClient, 'stopAll'))

			mutation.mutate([])
			const whileHeld = mutation.status
			await mutationCall('stopAll').resolve()

			expect({ whileHeld, settled: mutation.status }).toEqual({
				whileHeld: 'pending',
				settled: 'success',
			})

			expect(mutationCall('stopAll').partID).toBe('part-1')
		})

		it('makes the robot client arrive later when it is staged later', () => {
			const robot = new RobotClient()
			stubRobotClient(undefined)
			const context = mountHooks(() => useRobotClient(() => 'part-1'))
			const before = context.current

			stubRobotClient(robot)

			expect(before).toBeUndefined()
			expect(context.current).toBe(robot)
			expect(context.partID).toBe('part-1')
		})

		it('prefers a robot staged for one part over one staged for every part', () => {
			const everyPart = new RobotClient()
			const onePart = new RobotClient()
			stubRobotClient(everyPart)
			stubRobotClient(onePart, { partID: 'part-2' })

			const contexts = mountHooks(() => [
				useRobotClient(() => 'part-1'),
				useRobotClient(() => 'part-2'),
			])

			expect(contexts.map((context) => context.current)).toEqual([everyPart, onePart])
		})
	})

	describe('createResourceMutation', () => {
		it('records the call and holds it pending until the spec settles it', () => {
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'stop'))

			void mutation.mutateAsync([])

			expect(mutation.status).toBe('pending')
			expect(mutationCall('stop')).toMatchObject({
				args: [],
				method: 'stop',
				name: 'gantry-1',
				partID: 'part-1',
			})
		})

		it('settles the call with the data the spec resolves it with', async () => {
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'home'))
			const done = mutation.mutateAsync([])

			await mutationCall('home').resolve(true)

			await expect(done).resolves.toBe(true)
			expect({ data: mutation.data, status: mutation.status }).toEqual({
				data: true,
				status: 'success',
			})
		})

		it('fails the call with the error the spec rejects it with', async () => {
			const refusal = new Error('gantry refused to stop')
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'stop'))
			const failed = expect(mutation.mutateAsync([])).rejects.toBe(refusal)

			await mutationCall('stop').reject(refusal)

			await failed
			expect({ error: mutation.error, status: mutation.status }).toEqual({
				error: refusal,
				status: 'error',
			})
		})

		it('keeps a rejected mutate() from throwing and reports its error', async () => {
			const refusal = new Error('gantry refused to stop')
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'stop'))
			mutation.mutate([])

			await mutationCall('stop').reject(refusal)

			expect(mutation.error).toBe(refusal)
		})

		it("runs the call's own onSuccess with the resolved data and the arguments", async () => {
			const onSuccess = vi.fn()
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'home'))
			mutation.mutate([], { onSuccess })

			await mutationCall('home').resolve(true)

			expect(onSuccess).toHaveBeenCalledWith(true, [], undefined)
		})

		it('throws at the lookup when the call never started', () => {
			mountHooks(() => createResourceMutation(gantry(), 'stop'))

			expect(() => mutationCall('stop')).toThrow('stop was never called')
		})

		it('refuses to settle a call twice', async () => {
			const mutation = mountHooks(() => createResourceMutation(gantry(), 'stop'))
			mutation.mutate([])
			const call = mutationCall('stop')
			await call.resolve()

			await expect(call.resolve()).rejects.toThrow('This stop call has already settled')
		})
	})

	describe('createResourceClient', () => {
		it('holds the stub staged for its client class', () => {
			const stub = { home: async () => true }
			stubClient(GantryClient, stub)

			const client = mountHooks(() => gantry())

			expect(client.current).toBe(stub)
		})

		it('holds no client when the stub is undefined', () => {
			stubClient(GantryClient, undefined)

			const client = mountHooks(() => gantry())

			expect(client.current).toBeUndefined()
		})
	})

	describe('useConnectionStatus', () => {
		it('reads the staged connection status', () => {
			stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

			const connection = mountHooks(() => useConnectionStatus(() => 'part-1'))

			expect(connection.current).toBe(MachineConnectionEvent.DISCONNECTED)
		})
	})

	describe('useResourceStatuses', () => {
		it('lists only the staged statuses of the asked subtype', () => {
			stageResourceStatuses([
				resourceStatus({ name: 'arm-1', subtype: 'arm' }),
				resourceStatus({ name: 'builtin', subtype: 'motion', type: 'service' }),
			])

			const statuses = mountHooks(() => useResourceStatuses(() => 'part-1', 'motion'))

			expect(statuses.current.map((status) => status.name?.name)).toEqual(['builtin'])
		})
	})
})
