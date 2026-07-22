/**
 * Generate a compact, jq-friendly type signature for an MCP value.
 *
 * The projection intentionally describes only the first array item and the
 * first ten object keys so the signature stays useful as a prompt hint.
 */
export function inferCompactSchema(value: unknown, depth = 2): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    return '[' + inferCompactSchema(value[0], depth - 1) + ']'
  }
  if (typeof value === 'object') {
    if (depth <= 0) return '{...}'
    const entries = Object.entries(value).slice(0, 10)
    const props = entries.map(
      ([key, nestedValue]) =>
        key + ': ' + inferCompactSchema(nestedValue, depth - 1),
    )
    const suffix = Object.keys(value).length > 10 ? ', ...' : ''
    return '{' + props.join(', ') + suffix + '}'
  }
  return typeof value
}
