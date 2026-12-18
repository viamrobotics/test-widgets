---
'@viamrobotics/test-widgets': minor
---

Add the `ChatModel` namespace for the `rdk:service:chat_model` API: `ChatModel.Chat` streams replies from `chat` with model choice, system prompt, temperature, token limit, tool calls, and token usage; `ChatModel.ListModels` lists served models and adapters; `ChatModel.Adapters` loads a LoRA adapter from a path or URL and unloads it. They are registered as `chat`, `listModels`, and `adapters`. Needs the `@viamrobotics/sdk` release that adds `ChatModelClient`.
