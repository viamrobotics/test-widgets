import type { TensorDataType } from './tensor-data-type'

export interface TensorDraft {
	draftId: number
	name: string
	/** True for a tensor Metadata lists, whose name is its Folder title. */
	isNameFixed: boolean
	/** True for a draft Add tensor made, the only kind Remove applies to. */
	isRemovable: boolean
	dataType: TensorDataType
	shapeText: string
	dataText: string
}
