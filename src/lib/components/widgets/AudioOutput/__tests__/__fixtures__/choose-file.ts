import { fireEvent, screen } from '@testing-library/svelte'

export const chooseFile = async (file: File, index = 0) => {
	const input = screen.getAllByLabelText('Audio file')[index]
	if (!(input instanceof HTMLInputElement)) throw new Error('The file field has no input')
	const transfer = new DataTransfer()
	transfer.items.add(file)
	input.files = transfer.files
	await fireEvent.change(input)
}
