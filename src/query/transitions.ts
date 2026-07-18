// Compatibility facade for callers that still import the legacy query path.
export type {
  Continue,
  Terminal,
} from '../application/ports/queryTransitions.js'

export function transitionQueryState<T>(value: T): T {
  return value
}
