/** Two errors with the same name and message read as one error. */
export function errorKey(error: Error) {
	return `${error.name}\0${error.message}`
}
