import { screen, within } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'

/** The sidebar row of a resource, whose name starts with the resource name and ends with its subtype. */
export function resourceRow(resourceName: string) {
	return within(screen.getByRole('navigation', { name: 'Resources' })).getByRole('button', {
		name: new RegExp(`^${resourceName} `, 'u'),
	})
}

/** Queries within the widget list the sidebar shows under a selected resource. */
export function resourceWidgets(resourceName: string) {
	return within(screen.getByRole('group', { name: `${resourceName} widgets` }))
}

/** Selects the resource in the sidebar unless its widget list already shows, then picks a widget. */
export async function pickWidget(
	user: ReturnType<typeof userEvent.setup>,
	resourceName: string,
	title: string
) {
	if (!screen.queryByRole('group', { name: `${resourceName} widgets` })) {
		await user.click(resourceRow(resourceName))
	}

	await user.click(resourceWidgets(resourceName).getByRole('button', { name: title }))
}
