import type { JsonValue } from '@viamrobotics/sdk'

import { describe, expect, it, vi } from 'vitest'

import { loadCustomControl, prepareArtifact } from '../custom-control'

const csp =
	"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"

const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`

const prepared = [
	{
		name: 'a head',
		html: '<!doctype html><html><head><title>t</title></head><body><p>x</p></body></html>',
		expected: `<!doctype html><html><head>${meta}<title>t</title></head><body><p>x</p></body></html>`,
	},
	{
		name: 'an uppercase head with attributes',
		html: '<HTML><HEAD lang="en"><title>t</title></HEAD><BODY></BODY></HTML>',
		expected: `<HTML><HEAD lang="en">${meta}<title>t</title></HEAD><BODY></BODY></HTML>`,
	},
	{
		name: 'no head',
		html: '<!doctype html><html lang="en"><body><p>x</p></body></html>',
		expected: `<!doctype html><html lang="en"><head>${meta}</head><body><p>x</p></body></html>`,
	},
	{
		name: 'a bare fragment',
		html: '<p>x</p>',
		expected: `<head>${meta}</head><p>x</p>`,
	},
	{
		name: 'a header element, which is not a head',
		html: '<header>h</header>',
		expected: `<head>${meta}</head><header>h</header>`,
	},
	{
		name: 'a doctype and leading comments',
		html: '<!-- built --><!doctype html><p>x</p>',
		expected: `<!-- built --><!doctype html><head>${meta}</head><p>x</p>`,
	},
	{
		name: 'an uppercase doctype',
		html: '<!DOCTYPE html><p>x</p>',
		expected: `<!DOCTYPE html><head>${meta}</head><p>x</p>`,
	},
	{
		name: 'a comment between the html and head tags',
		html: '<html><!-- c --><head><title>t</title></head></html>',
		expected: `<html><!-- c --><head>${meta}<title>t</title></head></html>`,
	},
]

const hostile = [
	{ name: 'a head inside a comment', html: '<!-- <head> --><p>x</p>' },
	{
		name: 'a head inside a script string',
		html: `<script>const s = '<head>'</script><p>x</p>`,
	},
	{ name: 'a head inside an attribute value', html: '<p title="<head>">x</p>' },
	{
		name: 'a head whose attribute value contains a closing bracket',
		html: '<head a=">"><title>t</title></head>',
	},
	{
		name: 'a head tag with a non-breaking space for whitespace',
		html: '<head lang="en"><title>t</title></head>',
	},
	{ name: 'a head after a comment that closes early', html: '<!--> <head> --><p>x</p>' },
	{
		name: 'a head after a comment that closes with --!>',
		html: '<!-- a --!> <head> --><p>x</p>',
	},
	{ name: 'the exact meta inside a comment', html: `<!-- ${meta} --><p>x</p>` },
	{
		name: 'the exact meta inside a script',
		html: `<script>const s = '${meta}'</script><p>x</p>`,
	},
]

type DoCommand = Parameters<typeof loadCustomControl>[0]['doCommand']

function clientReturning(reply: JsonValue) {
	return {
		doCommand: vi.fn<DoCommand>().mockResolvedValue(reply),
	}
}

function parseFirstHeadElement(html: string) {
	return new DOMParser().parseFromString(html, 'text/html').head.firstElementChild
}

describe('loadCustomControl', () => {
	it('returns html and revision from the reply', async () => {
		const client = clientReturning({ html: '<p>hi</p>', revision: 'r1' })

		await expect(loadCustomControl(client)).resolves.toStrictEqual({
			html: '<p>hi</p>',
			revision: 'r1',
		})
	})

	it('asks with the get-custom-control command', async () => {
		const client = clientReturning({ html: '<p>hi</p>' })

		await loadCustomControl(client)

		expect(client.doCommand).toHaveBeenCalledWith({ command: 'get-custom-control' })
	})

	it.each<{ name: string; reply: JsonValue }>([
		{ name: 'revision and path', reply: { html: '<p/>' } },
		{ name: 'path', reply: { html: '<p/>', revision: 'r1' } },
		{ name: 'revision', reply: { html: '<p/>', path: 'ui/index.html' } },
	])('returns exactly the keys the reply has when $name is absent', async ({ reply }) => {
		const result = await loadCustomControl(clientReturning(reply))

		expect(result).toStrictEqual(reply)
	})

	it.each<{ description: string; reply: JsonValue }>([
		{ description: 'missing', reply: {} },
		{ description: 'null', reply: { html: null } },
		{ description: 'empty', reply: { html: '' } },
		{ description: 'whitespace-only', reply: { html: ' \n\t' } },
		{ description: 'a number', reply: { html: 5 } },
		{ description: 'an array', reply: { html: ['<p/>'] } },
	])('throws naming html when html is $description', async ({ reply }) => {
		await expect(loadCustomControl(clientReturning(reply))).rejects.toThrow(/html/)
	})

	it.each([
		{ description: 'null', reply: null },
		{ description: 'an array', reply: [] },
		{ description: 'a string', reply: '<p/>' },
		{ description: 'a number', reply: 3 },
	])('throws naming the object it expected when the reply is $description', async ({ reply }) => {
		await expect(loadCustomControl(clientReturning(reply))).rejects.toThrow(/expected an object/)
	})

	it.each([
		{ field: 'revision', value: 3 },
		{ field: 'revision', value: null },
		{ field: 'path', value: 3 },
		{ field: 'path', value: ['ui/index.html'] },
	])('throws naming $field when it is $value', async ({ field, value }) => {
		const client = clientReturning({ html: '<p/>', [field]: value })

		await expect(loadCustomControl(client)).rejects.toThrow(new RegExp(field))
	})

	it('rethrows the original error when doCommand rejects', async () => {
		const error = new Error('boom')
		const client = { doCommand: vi.fn<DoCommand>().mockRejectedValue(error) }

		await expect(loadCustomControl(client)).rejects.toBe(error)
	})
})

describe('prepareArtifact', () => {
	it.each(prepared)('puts the policy first in the head for $name', ({ html, expected }) => {
		expect(prepareArtifact(html)).toBe(expected)
	})

	it.each(prepared)('is idempotent for $name', ({ html }) => {
		const once = prepareArtifact(html)

		expect(prepareArtifact(once)).toBe(once)
	})

	it('keeps standards mode when it creates a head after the doctype', () => {
		const out = prepareArtifact('<!-- built --><!doctype html><p>x</p>')

		expect(new DOMParser().parseFromString(out, 'text/html').compatMode).toBe('CSS1Compat')
	})

	it.each([...prepared, ...hostile])(
		'has the browser parse the meta as the first head element for $name',
		({ html }) => {
			const first = parseFirstHeadElement(prepareArtifact(html))

			expect(first?.getAttribute('http-equiv')).toBe('Content-Security-Policy')
			expect(first?.getAttribute('content')).toBe(csp)
		}
	)
})
