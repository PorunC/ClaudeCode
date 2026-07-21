export type SchemaNotSentHintInput = Readonly<{
  toolName: string
  toolSearchEnabled: boolean
  toolSearchAvailable: boolean
  deferredTool: boolean
  discoveredToolNames: ReadonlySet<string>
  toolSearchToolName: string
}>

/** Build the model-facing recovery hint when a deferred tool lacks a schema. */
export function buildSchemaNotSentHint(
  input: SchemaNotSentHintInput,
): string | null {
  if (!input.toolSearchEnabled) return null
  if (!input.toolSearchAvailable) return null
  if (!input.deferredTool) return null
  if (input.discoveredToolNames.has(input.toolName)) return null

  return (
    `\n\nThis tool's schema was not sent to the API — it was not in the discovered-tool set derived from message history. ` +
    `Without the schema in your prompt, typed parameters (arrays, numbers, booleans) get emitted as strings and the client-side parser rejects them. ` +
    `Load the tool first: call ${input.toolSearchToolName} with query "select:${input.toolName}", then retry this call.`
  )
}
