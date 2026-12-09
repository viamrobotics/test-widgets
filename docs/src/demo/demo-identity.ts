/** The part every demo machine answers as. Recipes on the docs pages receive it as `partID`. */
export const DEMO_PART_ID = 'demo-part'

/**
 * The name a demo resource answers to, which a recipe receives as `resourceName`.
 *
 * @param api The API's file name under `docs/src/demo/resources/`, such as `motor`.
 */
export function demoResourceName(api: string): string {
	return `${api}-1`
}

/**
 * The API a recipe demonstrates, read from its path under `$recipes`.
 *
 * @param recipe The recipe as `<resource>/<file>`, such as `motor/test-card`.
 */
export function recipeApi(recipe: string): string {
	const [api = recipe] = recipe.split('/')
	return api
}
