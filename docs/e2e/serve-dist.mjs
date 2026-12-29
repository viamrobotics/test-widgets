import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = '/test-widgets/'
const DIST = fileURLToPath(new URL('../dist-e2e/', import.meta.url))
const PORT = Number(process.env.PORT)

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.wav': 'audio/wav',
	'.woff2': 'font/woff2',
	'.wasm': 'application/wasm',
}

async function fileFor(pathname) {
	if (!pathname.startsWith(BASE)) return undefined
	const relative = normalize(decodeURIComponent(pathname.slice(BASE.length)))
	if (relative.startsWith('..')) return undefined
	const target = join(DIST, relative)
	const info = await stat(target).catch(() => undefined)
	if (info?.isDirectory()) return fileFor(join(pathname, 'index.html'))
	return info?.isFile() ? target : undefined
}

const server = createServer(async (request, response) => {
	const { pathname } = new URL(request.url ?? '/', 'http://localhost')
	const file = await fileFor(pathname)
	if (file === undefined) {
		response.writeHead(404).end('Not found')
		return
	}
	response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
	createReadStream(file).pipe(response)
})

server.listen(PORT)

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => server.close(() => process.exit(0)))
}
