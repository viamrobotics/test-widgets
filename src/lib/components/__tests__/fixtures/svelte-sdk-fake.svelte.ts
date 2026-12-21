import type { Resource, RobotClient } from '@viamrobotics/sdk'
import type * as SvelteSdk from '@viamrobotics/svelte-sdk'

import { MachineConnectionEvent, robotApi } from '@viamrobotics/sdk'
import { tick } from 'svelte'
import { beforeEach } from 'vitest'

// A typed stand-in for the svelte-sdk hooks. A spec mocks the package with this module, stages
// what each read returns, and reads every request the widget made. Everything resets before each
// test.
// vi.mock('@viamrobotics/svelte-sdk', () => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'))

type ArgsAfterClientAndKey<TArgs extends unknown[]> = TArgs extends [
	unknown,
	unknown,
	...infer TRest,
]
	? TRest
	: never

interface PartClientRef<TClient> {
	current: TClient | undefined
	partID: string
}

type ClientClass<TResource extends Resource> = new (part: RobotClient, name: string) => TResource

type FakeQueryResult<TResource extends Resource, TMethod extends keyof TResource> = ReturnType<
	typeof SvelteSdk.createResourceQuery<TResource, TMethod>
>

/** What a read resolves to, taken from the real hook's `data`. */
export type QueryData<TResource extends Resource, TMethod extends keyof TResource> = NonNullable<
	FakeQueryResult<TResource, TMethod>['data']
>

// No field set is a read still in flight. `data` with `refetching` is a background refetch.
// `settled` alone is a read that finished with nothing to show.
interface QueryStage<TData> {
	data?: TData
	error?: Error
	refetching?: boolean
	settled?: boolean
}

// Left out, it applies to every resource.
interface ResourceTarget {
	name?: string
}

// Narrows a stage to one resource and to the arguments the widget passed. Left out, it applies to
// all.
interface QueryTarget extends ResourceTarget {
	args?: readonly unknown[]
}

type QueryKind = 'resource' | 'robot'

/** What a robot query resolves to, taken from the real hook's `data`. */
export type RobotQueryData<TMethod extends keyof RobotClient> = NonNullable<
	ReturnType<typeof SvelteSdk.createRobotQuery<RobotClient, TMethod>>['data']
>

interface QueryScope {
	readonly kind: QueryKind
	readonly partID: string
	readonly name: string
	readonly clientClass: ClientClass<Resource> | undefined
}

// The query options a widget asked for, read when the spec reads them.
interface RequestedQueryOptions {
	enabled?: boolean
	staleTime?: number
	refetchOnMount?: boolean
	refetchInterval?: number | false
	refetchIntervalInBackground?: boolean
}

// `args` and `options` read the widget's current values.
interface QueryRequest {
	readonly method: string
	readonly partID: string
	readonly name: string
	// Whether a resource query or a robot query made it. Robot queries have an empty `name`.
	readonly kind: QueryKind
	readonly args: readonly unknown[] | undefined
	readonly options: RequestedQueryOptions
	// Mount fetches while enabled, each interval tick, and every `refetch()`, enabled or not.
	readonly fetches: number
	// The client class passed to `createResourceClient`. Undefined for a robot query.
	readonly clientClass: ClientClass<Resource> | undefined
}

/** One `mutate` or `mutateAsync` call, settled only by the spec. */
export interface MutationCall {
	readonly method: string
	readonly partID: string
	readonly name: string
	readonly args: readonly unknown[]
	/** The client class passed to `createResourceClient`. Undefined for a robot mutation. */
	readonly clientClass: ClientClass<Resource> | undefined
	/** Settles the call with `data`, then lets Svelte flush. */
	resolve: (data?: unknown) => Promise<void>
	/** Fails the call with `error`, then lets Svelte flush. */
	reject: (error: Error) => Promise<void>
}

/** One `createStreamClient` a widget made. `isReleased` turns true once its owner unmounts. */
export interface StreamRequest {
	readonly partID: string
	readonly name: string
	isReleased: boolean
}

/** One `refetch()` the spec holds in flight. */
export interface RefetchCall {
	readonly method: string
	readonly partID: string
	readonly name: string
	/** Finishes the refetch with whatever is staged, then lets Svelte flush. */
	resolve: () => Promise<void>
	/** Fails the refetch with `error`, then lets Svelte flush. */
	reject: (error: Error) => Promise<void>
}

interface StagedQuery {
	kind: QueryKind
	method: string
	name: string | undefined
	argsKey: string | undefined
	stage: QueryStage<unknown>
	updatedAt: number
}

interface HeldRefetch {
	method: string
	name: string | undefined
}

interface StubbedRobot {
	partID: string | undefined
	robot: RobotClient | undefined
}

interface StubbedClient {
	client: unknown
	name: string | undefined
	stub: unknown
}

interface StagedStream {
	name: string | undefined
	mediaStream: MediaStream | null
	error: Error | undefined
}

type QueryStatus = 'error' | 'pending' | 'success'
type MutationStatus = 'error' | 'idle' | 'pending' | 'success'

let stagedQueries = $state.raw<StagedQuery[]>([])
let stubbedClients = $state.raw<StubbedClient[]>([])
let stubbedRobots = $state.raw<StubbedRobot[]>([])
let connectionStatus = $state.raw<MachineConnectionEvent | undefined>(
	MachineConnectionEvent.CONNECTED
)

let resourceStatuses = $state.raw<SvelteSdk.ResourceStatus[]>([])
let stagedStreams = $state.raw<StagedStream[]>([])
const streamRequestLog: StreamRequest[] = []
const queryRequestLog: QueryRequest[] = []
const mutationCallLog: MutationCall[] = []
const refetchCallLog: RefetchCall[] = []
const clientClasses = new WeakMap<object, ClientClass<Resource>>()
let heldRefetches: HeldRefetch[] = []
let updateClock = 0

beforeEach(() => {
	stubbedRobots = []
	refetchCallLog.length = 0
	heldRefetches = []
	updateClock = 0
	stagedQueries = []
	stubbedClients = []
	connectionStatus = MachineConnectionEvent.CONNECTED
	resourceStatuses = []
	stagedStreams = []
	streamRequestLog.length = 0
	queryRequestLog.length = 0
	mutationCallLog.length = 0
})

function matchesTarget(entryName: string | undefined, name: string) {
	return entryName === undefined || entryName === name
}

// Prefers an entry staged for the name over one staged for all.
function findForResource<TEntry extends { name: string | undefined }>(
	entries: readonly TEntry[],
	name: string,
	matches: (entry: TEntry) => boolean
): TEntry | undefined {
	return (
		entries.findLast((entry) => matches(entry) && entry.name === name) ??
		entries.findLast((entry) => matches(entry) && entry.name === undefined)
	)
}

function resolveValue(value: unknown): unknown {
	return typeof value === 'function' ? value() : value
}

function readQueryOptions(raw: unknown): RequestedQueryOptions {
	const value = resolveValue(raw)
	const options: RequestedQueryOptions = {}
	if (typeof value !== 'object' || value === null) return options
	if ('enabled' in value && typeof value.enabled === 'boolean') options.enabled = value.enabled
	if ('staleTime' in value && typeof value.staleTime === 'number') {
		options.staleTime = value.staleTime
	}

	if ('refetchOnMount' in value && typeof value.refetchOnMount === 'boolean') {
		options.refetchOnMount = value.refetchOnMount
	}

	if (
		'refetchInterval' in value &&
		(typeof value.refetchInterval === 'number' || value.refetchInterval === false)
	) {
		options.refetchInterval = value.refetchInterval
	}

	if (
		'refetchIntervalInBackground' in value &&
		typeof value.refetchIntervalInBackground === 'boolean'
	) {
		options.refetchIntervalInBackground = value.refetchIntervalInBackground
	}

	return options
}

function readQueryArgs(raw: unknown): readonly unknown[] | undefined {
	const value = resolveValue(raw)
	return Array.isArray(value) ? value : undefined
}

function queryStatusOf(stage: QueryStage<unknown> | undefined): QueryStatus {
	if (stage?.error !== undefined) return 'error'
	if (stage?.data !== undefined || stage?.settled === true) return 'success'
	return 'pending'
}

function argsKeyOf(args: readonly unknown[] | undefined) {
	return args === undefined ? undefined : JSON.stringify(args)
}

function findStaged(
	kind: QueryKind,
	method: string,
	name: string,
	readArgs: () => readonly unknown[] | undefined
): StagedQuery | undefined {
	let key: string | undefined
	let hasKey = false
	function keyOfQuery() {
		if (!hasKey) {
			key = argsKeyOf(readArgs())
			hasKey = true
		}

		return key
	}

	let best: StagedQuery | undefined
	let bestScore = -1
	for (const entry of stagedQueries) {
		const isMatch =
			entry.kind === kind &&
			entry.method === method &&
			(entry.name === undefined || entry.name === name) &&
			(entry.argsKey === undefined || entry.argsKey === keyOfQuery())

		if (!isMatch) continue
		const score = (entry.argsKey === undefined ? 0 : 2) + (entry.name === undefined ? 0 : 1)
		if (score >= bestScore) {
			best = entry
			bestScore = score
		}
	}

	return best
}

function addStage(
	kind: QueryKind,
	method: string,
	stage: QueryStage<unknown>,
	target: QueryTarget
) {
	const argsKey = argsKeyOf(target.args)
	updateClock += 1
	stagedQueries = [
		...stagedQueries.filter(
			(entry) =>
				entry.kind !== kind ||
				entry.method !== method ||
				entry.name !== target.name ||
				entry.argsKey !== argsKey
		),
		{ kind, method, name: target.name, argsKey, stage, updatedAt: updateClock },
	]
}

function readCallback(callbacks: unknown, key: 'onError' | 'onSettled' | 'onSuccess') {
	if (typeof callbacks !== 'object' || callbacks === null || !(key in callbacks)) return
	const callback: unknown = Reflect.get(callbacks, key)
	return typeof callback === 'function' ? callback : undefined
}

/**
 * Stages what `method` reads for every query on `client`, on one resource with `target.name`, or
 * for the queries passing `target.args`. `data` is typed by the client method's return.
 */
export function stageQuery<TResource extends Resource, TMethod extends keyof TResource>(
	_client: ClientClass<TResource>,
	method: TMethod,
	stage: QueryStage<QueryData<TResource, TMethod>>,
	target: QueryTarget = {}
): void {
	addStage('resource', String(method), stage, target)
}

/** Stages what a robot query of `method` reads, for every call or for the ones passing `target.args`. */
export function stageRobotQuery<TMethod extends keyof RobotClient>(
	method: TMethod,
	stage: QueryStage<RobotQueryData<TMethod>>,
	target: Pick<QueryTarget, 'args'> = {}
): void {
	addStage('robot', String(method), stage, target)
}

/**
 * Holds every later `refetch()` of `method` in flight until the spec settles it with
 * `refetchCall(method).resolve()` or `.reject(error)`.
 */
export function holdRefetches(method: string, target: ResourceTarget = {}): void {
	heldRefetches = [...heldRefetches, { method, name: target.name }]
}

/**
 * Sets what `useRobotClient(...).current` holds, for every part or for `target.partID`.
 * `undefined` stands for a client that is not there yet, which is also the unstubbed default.
 * Staging a robot later makes `.current` arrive later.
 */
export function stubRobotClient(
	robot: RobotClient | undefined,
	target: { partID?: string } = {}
): void {
	stubbedRobots = [
		...stubbedRobots.filter((entry) => entry.partID !== target.partID),
		{ partID: target.partID, robot },
	]
}

/**
 * Sets what `createResourceClient(client, ...).current` holds. `undefined` stands for a client
 * that is not there yet. Unstubbed, `current` is an empty object.
 */
export function stubClient<TResource extends Resource>(
	client: ClientClass<TResource>,
	stub: Partial<TResource> | undefined,
	target: ResourceTarget = {}
): void {
	stubbedClients = [
		...stubbedClients.filter((entry) => entry.client !== client || entry.name !== target.name),
		{ client, name: target.name, stub },
	]
}

/** Sets what `useConnectionStatus(...).current` reads. It starts each test `CONNECTED`. */
export function stageConnectionStatus(status: MachineConnectionEvent | undefined): void {
	connectionStatus = status
}

/** Sets the statuses `useResourceStatuses` lists, before its subtype filter. Empty by default. */
export function stageResourceStatuses(statuses: SvelteSdk.ResourceStatus[]): void {
	resourceStatuses = statuses
}

/** A ready `rdk` resource status, for `stageResourceStatuses`. */
export function resourceStatus(name: {
	name: string
	subtype: string
	namespace?: string
	type?: string
}): SvelteSdk.ResourceStatus {
	return {
		name: { namespace: 'rdk', type: 'component', ...name },
		state: robotApi.ResourceStatus_State.READY,
		revision: '',
		error: '',
		reachability: robotApi.ResourceStatus_Reachability.UNSPECIFIED,
	}
}

/**
 * Sets what `createStreamClient` reads for every camera, or for one with `target.name`. Unstaged,
 * a stream reads as still opening: no `mediaStream` and no `error`.
 */
export function stageStream(
	stream: { mediaStream?: MediaStream; error?: Error },
	target: ResourceTarget = {}
): void {
	stagedStreams = [
		...stagedStreams.filter((entry) => entry.name !== target.name),
		{ name: target.name, mediaStream: stream.mediaStream ?? null, error: stream.error },
	]
}

/** Every `createStreamClient` the widgets made this test, oldest first. */
export function streamRequests(): readonly StreamRequest[] {
	return [...streamRequestLog]
}

/** Every query the widgets created this test, oldest first. */
export function queryRequests(): readonly QueryRequest[] {
	return [...queryRequestLog]
}

/** The newest query for `method`, or for `method` on `target.name`. Throws when there is none. */
export function queryRequest(method: string, target: ResourceTarget = {}): QueryRequest {
	const request = queryRequestLog.findLast(
		(entry) => entry.method === method && matchesTarget(target.name, entry.name)
	)

	if (request === undefined) throw new Error(`No query was created for ${method}`)
	return request
}

/** The newest held refetch of `method`, or of `method` on `target.name`. Throws when there is none. */
export function refetchCall(method: string, target: ResourceTarget = {}): RefetchCall {
	const call = refetchCallLog.findLast(
		(entry) => entry.method === method && matchesTarget(target.name, entry.name)
	)

	if (call === undefined) throw new Error(`${method} was never refetched while held`)
	return call
}

/** Every mutation call this test, oldest first. */
export function mutationCalls(): readonly MutationCall[] {
	return [...mutationCallLog]
}

/** The method of every mutation call this test, oldest first. */
export function mutationMethods() {
	return mutationCalls().map((call) => call.method)
}

/** The arguments of every mutation call this test, oldest first. */
export function mutationArgs() {
	return mutationCalls().map((call) => call.args)
}

/** The newest call of `method`, or of `method` on `target.name`. Throws when there is none. */
export function mutationCall(method: string, target: ResourceTarget = {}): MutationCall {
	const call = mutationCallLog.findLast(
		(entry) => entry.method === method && matchesTarget(target.name, entry.name)
	)

	if (call === undefined) throw new Error(`${method} was never called`)
	return call
}

function fakeResourceClient<TResource extends Resource>(
	client: ClientClass<TResource>,
	partID: () => string,
	resourceName: () => string
): SvelteSdk.ResourceClientContext<TResource>

function fakeResourceClient(
	client: ClientClass<Resource>,
	partID: () => string,
	resourceName: () => string
): object {
	const unstubbed = {}
	const context = {
		get current() {
			const entry = findForResource(
				stubbedClients,
				resourceName(),
				(item) => item.client === client
			)

			return entry === undefined ? unstubbed : entry.stub
		},
		get partID() {
			return partID()
		},
		get name() {
			return resourceName()
		},
	}

	clientClasses.set(context, client)
	return context
}

function buildQuery(scope: QueryScope, methodName: string, additional: readonly unknown[]): object {
	const [first, second] = additional
	const isOptionsOnly = second === undefined && first !== undefined
	const rawArgs = isOptionsOnly ? undefined : first
	const rawOptions = isOptionsOnly ? first : second

	const options = $derived(readQueryOptions(rawOptions))
	const isQueryEnabled = $derived(options.enabled !== false)
	const interval = $derived(isQueryEnabled ? (options.refetchInterval ?? false) : false)

	let fetches = 0
	let fetchedAt = $state.raw(0)
	let heldCount = $state.raw(0)
	let hasRefetched = $state.raw(false)
	let refetchError = $state.raw<Error>()
	let lastSuccessAt = 0
	function stampFetch() {
		updateClock += 1
		fetchedAt = updateClock
	}

	function recordFetch() {
		fetches += 1
		stampFetch()
	}

	function current() {
		if (!isQueryEnabled && !hasRefetched) return
		const entry = findStaged(scope.kind, methodName, scope.name, () => readQueryArgs(rawArgs))
		return {
			data: entry?.stage.data,
			error: refetchError ?? entry?.stage.error,
			settled: entry?.stage.settled === true || hasRefetched,
			refetching: entry?.stage.refetching === true,
			updatedAt: entry?.updatedAt ?? 0,
		}
	}

	function status() {
		return queryStatusOf(current())
	}

	function isFetching() {
		return (
			heldCount > 0 || current()?.refetching === true || (isQueryEnabled && status() === 'pending')
		)
	}

	$effect(() => {
		if (isQueryEnabled) recordFetch()
	})

	$effect.pre(() => {
		if (status() === 'success') {
			lastSuccessAt = Math.max(lastSuccessAt, current()?.updatedAt ?? 0, fetchedAt)
		}
	})

	$effect(() => {
		const intervalMilliseconds = interval
		if (intervalMilliseconds === false || intervalMilliseconds <= 0) return
		const intervalId = setInterval(recordFetch, intervalMilliseconds)
		return () => {
			clearInterval(intervalId)
		}
	})

	queryRequestLog.push({
		get partID() {
			return scope.partID
		},
		get name() {
			return scope.name
		},
		get args() {
			return readQueryArgs(rawArgs)
		},
		get options() {
			return readQueryOptions(rawOptions)
		},
		get fetches() {
			return fetches
		},
		method: methodName,
		kind: scope.kind,
		clientClass: scope.clientClass,
	})

	function holdRefetch() {
		const { promise, resolve } = Promise.withResolvers<object>()
		heldCount += 1
		let isSettled = false
		function finish(error?: Error) {
			if (isSettled) throw new Error(`This ${methodName} refetch has already settled`)
			isSettled = true
			heldCount -= 1
			if (!isQueryEnabled) hasRefetched = true
			if (error !== undefined) refetchError = error
		}

		refetchCallLog.push({
			get partID() {
				return scope.partID
			},
			get name() {
				return scope.name
			},
			method: methodName,
			resolve: async () => {
				finish()
				resolve(query)
				await tick()
			},
			reject: async (reason: Error) => {
				finish(reason)
				resolve(query)
				await tick()
			},
		})

		return promise
	}

	const query = {
		get data() {
			return current()?.data
		},
		get error() {
			return current()?.error ?? null
		},
		get failureReason() {
			return current()?.error ?? null
		},
		get status() {
			return status()
		},
		get fetchStatus() {
			return isFetching() ? 'fetching' : 'idle'
		},
		get isPending() {
			return status() === 'pending'
		},
		get isSuccess() {
			return status() === 'success'
		},
		get isError() {
			return status() === 'error'
		},
		get isLoading() {
			return isFetching() && status() === 'pending'
		},
		get isInitialLoading() {
			return isFetching() && status() === 'pending'
		},
		get isLoadingError() {
			return status() === 'error' && current()?.data === undefined
		},
		get isRefetchError() {
			return status() === 'error' && current()?.data !== undefined
		},
		get isFetching() {
			return isFetching()
		},
		get isFetched() {
			return status() !== 'pending'
		},
		get isFetchedAfterMount() {
			return status() !== 'pending'
		},
		get isEnabled() {
			return isQueryEnabled
		},
		get isRefetching() {
			return isFetching() && status() !== 'pending'
		},
		get dataUpdatedAt() {
			if (status() === 'success') {
				lastSuccessAt = Math.max(lastSuccessAt, current()?.updatedAt ?? 0, fetchedAt)
			}

			return lastSuccessAt
		},
		get queryKey() {
			const args = readQueryArgs(rawArgs)
			return [
				'viam-svelte-sdk',
				'partID',
				scope.partID,
				'resource',
				scope.name,
				methodName,
				...(args === undefined ? [] : [args]),
			]
		},
		isPaused: false,
		isPlaceholderData: false,
		isStale: false,
		errorUpdatedAt: 0,
		errorUpdateCount: 0,
		failureCount: 0,
		refetch: async (): Promise<object> => {
			refetchError = undefined
			const isHeld = heldRefetches.some(
				(entry) => entry.method === methodName && matchesTarget(entry.name, scope.name)
			)

			if (isHeld) {
				fetches += 1
				return holdRefetch()
			}

			recordFetch()
			if (isQueryEnabled) return query
			hasRefetched = true
			return query
		},
	}

	return query
}

function fakeResourceQuery<TResource extends Resource, TMethod extends keyof TResource>(
	client: SvelteSdk.ResourceClientContext<TResource>,
	method: TMethod,
	...additional: ArgsAfterClientAndKey<
		Parameters<typeof SvelteSdk.createResourceQuery<TResource, TMethod>>
	>
): FakeQueryResult<TResource, TMethod>

function fakeResourceQuery(
	client: SvelteSdk.ResourceClientContext<Resource>,
	method: PropertyKey,
	...additional: unknown[]
): object {
	return buildQuery(
		{
			get partID() {
				return client.partID
			},
			get name() {
				return client.name
			},
			kind: 'resource',
			clientClass: clientClasses.get(client),
		},
		String(method),
		additional
	)
}

function fakeRobotQuery<TClient extends RobotClient, TMethod extends keyof TClient>(
	client: PartClientRef<TClient>,
	method: TMethod,
	...additional: ArgsAfterClientAndKey<
		Parameters<typeof SvelteSdk.createRobotQuery<TClient, TMethod>>
	>
): ReturnType<typeof SvelteSdk.createRobotQuery<TClient, TMethod>>

function fakeRobotQuery(
	client: { partID: string },
	method: PropertyKey,
	...additional: unknown[]
): object {
	return buildQuery(
		{
			get partID() {
				return client.partID
			},
			kind: 'robot',
			clientClass: undefined,
			name: '',
		},
		String(method),
		additional
	)
}

function buildMutation(scope: QueryScope, methodName: string): object {
	let status = $state.raw<MutationStatus>('idle')
	let data = $state.raw<unknown>()
	let error = $state.raw<Error | null>(null)
	let variables = $state.raw<unknown>()
	let latestCall = 0

	function run(args: unknown, callbacks?: unknown): Promise<unknown> {
		latestCall += 1
		const call = latestCall
		status = 'pending'
		data = undefined
		error = null
		variables = args
		const { promise, reject, resolve } = Promise.withResolvers<unknown>()
		let isSettled = false
		function settle() {
			if (isSettled) throw new Error(`This ${methodName} call has already settled`)
			isSettled = true
		}

		mutationCallLog.push({
			get partID() {
				return scope.partID
			},
			get name() {
				return scope.name
			},
			method: methodName,
			clientClass: scope.clientClass,
			args: Array.isArray(args) ? args : [],
			resolve: async (value?: unknown) => {
				settle()
				if (call === latestCall) {
					status = 'success'
					data = value
				}

				readCallback(callbacks, 'onSuccess')?.(value, args, undefined)
				readCallback(callbacks, 'onSettled')?.(value, null, args, undefined)
				resolve(value)
				await tick()
			},
			reject: async (reason: Error) => {
				settle()
				if (call === latestCall) {
					status = 'error'
					error = reason
				}

				readCallback(callbacks, 'onError')?.(reason, args, undefined)
				readCallback(callbacks, 'onSettled')?.(undefined, reason, args, undefined)
				reject(reason)
				await tick()
			},
		})

		return promise
	}

	return {
		get data() {
			return data
		},
		get error() {
			return error
		},
		get failureReason() {
			return error
		},
		get variables() {
			return variables
		},
		get status() {
			return status
		},
		get isIdle() {
			return status === 'idle'
		},
		get isPending() {
			return status === 'pending'
		},
		get isSuccess() {
			return status === 'success'
		},
		get isError() {
			return status === 'error'
		},
		isPaused: false,
		failureCount: 0,
		submittedAt: 0,
		context: undefined,
		mutateAsync: run,
		mutate: (args: unknown, callbacks?: unknown) => {
			run(args, callbacks).catch(() => undefined)
		},
		reset: () => {
			latestCall += 1
			status = 'idle'
			data = undefined
			error = null
			variables = undefined
		},
	}
}

function fakeResourceMutation<TResource extends Resource, TMethod extends keyof TResource>(
	client: SvelteSdk.ResourceClientContext<TResource>,
	method: TMethod,
	queryKey?: Parameters<typeof SvelteSdk.createResourceMutation<TResource, TMethod>>[2]
): ReturnType<typeof SvelteSdk.createResourceMutation<TResource, TMethod>>

function fakeResourceMutation(
	client: SvelteSdk.ResourceClientContext<Resource>,
	method: PropertyKey
): object {
	return buildMutation(
		{
			get partID() {
				return client.partID
			},
			get name() {
				return client.name
			},
			kind: 'resource',
			clientClass: clientClasses.get(client),
		},
		String(method)
	)
}

function fakeRobotMutation<TClient extends RobotClient, TMethod extends keyof TClient>(
	client: PartClientRef<TClient>,
	method: TMethod
): ReturnType<typeof SvelteSdk.createRobotMutation<TClient, TMethod>>

function fakeRobotMutation(client: { partID: string }, method: PropertyKey): object {
	return buildMutation(
		{
			get partID() {
				return client.partID
			},
			kind: 'robot',
			clientClass: undefined,
			name: '',
		},
		String(method)
	)
}

export const createResourceClient: typeof SvelteSdk.createResourceClient = fakeResourceClient

export const createResourceQuery: typeof SvelteSdk.createResourceQuery = fakeResourceQuery

export const createResourceMutation: typeof SvelteSdk.createResourceMutation = fakeResourceMutation

export const createRobotQuery: typeof SvelteSdk.createRobotQuery = fakeRobotQuery

export const createRobotMutation: typeof SvelteSdk.createRobotMutation = fakeRobotMutation

export const createStreamClient: typeof SvelteSdk.createStreamClient = (partID, resourceName) => {
	// Holds the stream while its owner is mounted, as the real hook's subscription does.
	$effect(() => {
		const request: StreamRequest = { partID: partID(), name: resourceName(), isReleased: false }
		streamRequestLog.push(request)
		return () => {
			request.isReleased = true
		}
	})

	const staged = $derived(findForResource(stagedStreams, resourceName(), () => true))

	return {
		current: undefined,
		get error() {
			return staged?.error
		},
		get mediaStream() {
			return staged?.mediaStream ?? null
		},
		resolutions: undefined,
		setResolution: () => {},
	}
}

export const useRobotClient: typeof SvelteSdk.useRobotClient = (partID) => ({
	get current() {
		const id = partID()
		return (
			stubbedRobots.findLast((entry) => entry.partID === id) ??
			stubbedRobots.findLast((entry) => entry.partID === undefined)
		)?.robot
	},
	get partID() {
		return partID()
	},
})

export const useConnectionStatus: typeof SvelteSdk.useConnectionStatus = () => ({
	get current() {
		return connectionStatus
	},
})

export const useResourceStatuses: typeof SvelteSdk.useResourceStatuses = (
	_partID,
	resourceSubtype
) => {
	const current = $derived.by(() => {
		const subtype = resolveValue(resourceSubtype)
		if (typeof subtype !== 'string') return resourceStatuses
		return resourceStatuses.filter((status) => status.name?.subtype === subtype)
	})

	return {
		get current() {
			return current
		},
	}
}
