export type HookOutputValidationIssue = Readonly<{
  path: readonly PropertyKey[]
  message: string
}>

export type HookOutputValidationResult<Output> =
  | { success: true; data: Output }
  | { success: false; issues: readonly HookOutputValidationIssue[] }

export type HookOutputParsingDependencies<Output> = Readonly<{
  parseJson(value: string): unknown
  stringifyPrettyJson(value: unknown): string | undefined
  validateJson(value: unknown): HookOutputValidationResult<Output>
  logDebug(message: string): void
}>

export type ParsedCommandHookOutput<Output> = {
  json?: Output
  plainText?: string
  validationError?: string
}

export type ParsedHttpHookOutput<Output> = {
  json?: Output
  validationError?: string
}

export type HookOutputParser<Output> = Readonly<{
  parseHookOutput(stdout: string): ParsedCommandHookOutput<Output>
  parseHttpHookOutput(body: string): ParsedHttpHookOutput<Output>
}>

/** Parse command and HTTP hook output through an injected schema adapter. */
export function createHookOutputParser<Output>(
  dependencies: HookOutputParsingDependencies<Output>,
): HookOutputParser<Output> {
  const validateHookJson = (
    jsonString: string,
  ): { json: Output } | { validationError: string } => {
    const parsed = dependencies.parseJson(jsonString)
    const validation = dependencies.validateJson(parsed)
    if (validation.success) {
      dependencies.logDebug(
        'Successfully parsed and validated hook JSON output',
      )
      return { json: validation.data }
    }

    const errors = validation.issues
      .map(issue => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n')
    return {
      validationError: `Hook JSON output validation failed:\n${errors}\n\nThe hook's output was: ${dependencies.stringifyPrettyJson(parsed)}`,
    }
  }

  const parseHookOutput = (stdout: string): ParsedCommandHookOutput<Output> => {
    const trimmed = stdout.trim()
    if (!trimmed.startsWith('{')) {
      dependencies.logDebug(
        'Hook output does not start with {, treating as plain text',
      )
      return { plainText: stdout }
    }

    try {
      const result = validateHookJson(trimmed)
      if ('json' in result) return result

      const validationError = `${result.validationError}\n\nExpected schema:\n${dependencies.stringifyPrettyJson(
        {
          continue: 'boolean (optional)',
          suppressOutput: 'boolean (optional)',
          stopReason: 'string (optional)',
          decision: '"approve" | "block" (optional)',
          reason: 'string (optional)',
          systemMessage: 'string (optional)',
          permissionDecision: '"allow" | "deny" | "ask" (optional)',
          hookSpecificOutput: {
            'for PreToolUse': {
              hookEventName: '"PreToolUse"',
              permissionDecision: '"allow" | "deny" | "ask" (optional)',
              permissionDecisionReason: 'string (optional)',
              updatedInput: 'object (optional) - Modified tool input to use',
            },
            'for UserPromptSubmit': {
              hookEventName: '"UserPromptSubmit"',
              additionalContext: 'string (required)',
            },
            'for PostToolUse': {
              hookEventName: '"PostToolUse"',
              additionalContext: 'string (optional)',
            },
          },
        },
      )}`
      dependencies.logDebug(validationError)
      return { plainText: stdout, validationError }
    } catch (error) {
      dependencies.logDebug(`Failed to parse hook output as JSON: ${error}`)
      return { plainText: stdout }
    }
  }

  const parseHttpHookOutput = (body: string): ParsedHttpHookOutput<Output> => {
    const trimmed = body.trim()

    if (trimmed === '') {
      const validation = dependencies.validateJson({})
      if (validation.success) {
        dependencies.logDebug(
          'HTTP hook returned empty body, treating as empty JSON object',
        )
        return { json: validation.data }
      }
    }

    if (!trimmed.startsWith('{')) {
      const preview =
        trimmed.length > 200
          ? `${trimmed.slice(0, 200)}\u2026`
          : trimmed
      const validationError = `HTTP hook must return JSON, but got non-JSON response body: ${preview}`
      dependencies.logDebug(validationError)
      return { validationError }
    }

    try {
      const result = validateHookJson(trimmed)
      if ('json' in result) return result
      dependencies.logDebug(result.validationError)
      return result
    } catch (error) {
      const validationError = `HTTP hook must return valid JSON, but parsing failed: ${error}`
      dependencies.logDebug(validationError)
      return { validationError }
    }
  }

  return { parseHookOutput, parseHttpHookOutput }
}
