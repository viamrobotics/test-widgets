import type { chatModelApi } from '@viamrobotics/sdk'

/** Lists what a model supports, such as "tools, images", or undefined when it reports nothing. */
export function modelCapabilities(model: chatModelApi.ModelInfo): string | undefined {
	const capabilities = [
		model.supportsTools ? 'tools' : undefined,
		model.supportsImages ? 'images' : undefined,
		model.supportsReasoning ? 'reasoning' : undefined,
		model.supportsEmbeddings ? 'embeddings' : undefined,
	].filter((capability) => capability !== undefined)
	return capabilities.length === 0 ? undefined : capabilities.join(', ')
}
