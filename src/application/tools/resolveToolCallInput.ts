type ToolInputRecord = Record<string, unknown>

/**
 * Select the input passed to tool.call after hooks and permissions may have
 * replaced the observable input. Preserve the model's original file path when
 * a backfill-only expansion was round-tripped through validation.
 */
export function resolveToolCallInput(
  originalInput: unknown,
  processedInput: unknown,
  backfilledInput: unknown,
): unknown {
  if (
    backfilledInput &&
    processedInput !== originalInput &&
    typeof processedInput === 'object' &&
    processedInput !== null &&
    'file_path' in processedInput &&
    typeof originalInput === 'object' &&
    originalInput !== null &&
    'file_path' in originalInput &&
    (processedInput as ToolInputRecord).file_path ===
      (backfilledInput as ToolInputRecord).file_path
  ) {
    return {
      ...(processedInput as ToolInputRecord),
      file_path: (originalInput as ToolInputRecord).file_path,
    }
  }

  return processedInput !== backfilledInput ? processedInput : originalInput
}
