import type { Component } from 'svelte'

/** The props every recipe under `$recipes` takes. */
interface RecipeProps {
	partID: string
	resourceName: string
}

// Lazy, so each page's bundle loads only the recipes it mounts.
const RECIPE_MODULES = import.meta.glob<{ default: Component<RecipeProps> }>('$recipes/**/*.svelte')

/**
 * Loads a recipe component from `$recipes`.
 *
 * @param recipe The recipe as `<resource>/<file>`, such as `motor/test-card`.
 * @throws When no recipe file matches.
 */
export async function loadRecipe(recipe: string): Promise<Component<RecipeProps>> {
	const suffix = `/${recipe}.svelte`
	const entry = Object.entries(RECIPE_MODULES).find(([path]) => path.endsWith(suffix))
	if (entry === undefined) {
		throw new Error(`No recipe at $recipes${suffix}`)
	}
	const [, load] = entry
	const module = await load()
	return module.default
}
