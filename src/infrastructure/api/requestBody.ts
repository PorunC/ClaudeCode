export type JsonValue = string | number | boolean | null | JsonObject | JsonArray
export type JsonObject = { [key: string]: JsonValue }
export type JsonArray = JsonValue[]

export type ExtraBodyParseDiagnostic =
  | { kind: 'invalid-object'; value: string }
  | { kind: 'parse-error'; error: unknown }

export type ExtraBodyParseResult = {
  body: JsonObject
  diagnostic?: ExtraBodyParseDiagnostic
}

type ParseJson = (value: string) => unknown

/** Parse and clone user-supplied API body parameters without reading runtime state. */
export function parseExtraBodyParams(
  value: string | undefined,
  parseJson: ParseJson,
): ExtraBodyParseResult {
  if (!value) return { body: {} }

  try {
    const parsed = parseJson(value)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      // The parser is cached, so clone before request-specific fields are added.
      return { body: { ...(parsed as JsonObject) } }
    }
    return { body: {}, diagnostic: { kind: 'invalid-object', value } }
  } catch (error) {
    return { body: {}, diagnostic: { kind: 'parse-error', error } }
  }
}

/** Add composed beta and anti-distillation options without mutating parsed input. */
export function mergeExtraBodyOptions(
  body: JsonObject,
  betaHeaders: string[] | undefined,
  antiDistillationEnabled: boolean,
): JsonObject {
  const result = { ...body }

  if (antiDistillationEnabled) {
    result.anti_distillation = ['fake_tools']
  }

  if (betaHeaders && betaHeaders.length > 0) {
    if (result.anthropic_beta && Array.isArray(result.anthropic_beta)) {
      const existingHeaders = result.anthropic_beta as string[]
      const newHeaders = betaHeaders.filter(
        header => !existingHeaders.includes(header),
      )
      result.anthropic_beta = [...existingHeaders, ...newHeaders]
    } else {
      result.anthropic_beta = betaHeaders
    }
  }

  return result
}
