/**
 * Mirrors Starlight's `data-theme` attribute on `root` into the `dark` and `light` classes that
 * `@viamrobotics/tailwind-config/dark` reads, now and on every later change. Without it, the live
 * previews follow the OS preference instead of the site's theme picker.
 */
export function bridgeTheme(root: HTMLElement): void {
	function mirror(): void {
		const isDark = root.dataset.theme === 'dark'
		root.classList.toggle('dark', isDark)
		root.classList.toggle('light', !isDark)
	}

	mirror()
	new MutationObserver(mirror).observe(root, {
		attributes: true,
		attributeFilter: ['data-theme'],
	})
}
