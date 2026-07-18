// Compatibility facade for callers that still import the legacy query path.
export type {
  Continue,
  Terminal,
} from '../application/ports/queryTransitions.js'
export {
  createQueryState,
} from '../application/ports/queryState.js'
export type {
  QueryState,
  QueryStateInput,
} from '../application/ports/queryState.js'

export function transitionQueryState<T>(value: T): T {
  return value
}
