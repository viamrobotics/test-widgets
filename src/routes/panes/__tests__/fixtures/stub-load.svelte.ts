class StubLoad {
	isLoading = $state(true)

	reset() {
		this.isLoading = true
	}
}

export const stubLoad = new StubLoad()
