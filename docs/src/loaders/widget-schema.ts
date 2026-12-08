import { z } from 'astro/zod'

/** One prop of a widget's props contract, parsed from its `Props` interface and JSDoc. */
const widgetPropSchema = z.object({
	name: z.string(),
	type: z.string(),
	optional: z.boolean(),
	/** Declared with `$bindable()`, so `bind:` works on it. */
	bindable: z.boolean(),
	description: z.string(),
	default: z.string().optional(),
})

/** A widget's layout size, as its `resourceWidgets` entry declares it. */
const widgetSizeSchema = z.object({
	width: z.object({ min: z.string(), max: z.string() }),
	height: z.string(),
})

/**
 * One member of a resource namespace, such as `Motor.GoFor`. The entry id is
 * `<namespace slug>/<member slug>`, each the kebab-case name: `motor/go-for`.
 */
export const widgetSchema = z.object({
	/** Display name: `Motor.GoFor`. */
	name: z.string(),
	/** The namespace export name: `Motor`. */
	namespace: z.string(),
	/** The member export name: `GoFor`. */
	member: z.string(),
	/** The member's position in its namespace's `index.ts` exports, from 0. Pages list members in this order. */
	order: z.number(),
	/** The component file, relative to `src/lib`: `components/widgets/Motor/GoForView.svelte`. */
	file: z.string(),
	/** The member's key in `resourceWidgets`, such as `goFor`. Absent when no entry lists it. */
	key: z.string().optional(),
	/** `api` or `control`, from the `resourceWidgets` entry. Absent when no entry lists it. */
	kind: z.enum(['api', 'control']).optional(),
	/** From the `resourceWidgets` entry. Absent when no entry lists it. */
	size: widgetSizeSchema.optional(),
	/** The type annotation on `$props()`, such as `Props` or `BoardNameEntryProps`. */
	propsType: z.string().optional(),
	/** The `extends` clause of the props interface, verbatim. */
	extends: z.string().optional(),
	props: z.array(widgetPropSchema),
})

export type WidgetSize = z.infer<typeof widgetSizeSchema>
export type WidgetData = z.infer<typeof widgetSchema>
