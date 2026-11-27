class StubLoad {
	/** Whether the loading stub widget's query is on its first load. A spec flips it to end the load. */
	isLoading = $state(true)

	reset() {
		this.isLoading = true
	}
}

export const stubLoad = new StubLoad()
