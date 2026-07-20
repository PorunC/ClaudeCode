import type { QueryDeps } from './application/ports/queryDeps.js'
import { resolveQueryDeps } from './application/ports/queryDeps.js'
import {
  query as queryRuntime,
  type QueryRuntimeParams,
} from './queryRuntime.js'

/* eslint-disable @typescript-eslint/no-require-imports */
type ProductionQueryDepsModule = {
  productionDeps(): QueryDeps
}

function loadProductionQueryDeps(): QueryDeps {
  return (
    require('./bootstrap/queryDeps.js') as ProductionQueryDepsModule
  ).productionDeps()
}
/* eslint-enable @typescript-eslint/no-require-imports */

/** Historical query entry point; production composition remains lazy here. */
export type QueryParams = Omit<QueryRuntimeParams, 'deps'> & {
  deps?: QueryDeps
}

/**
 * Preserve the historical one-argument API while keeping the application
 * runtime independent from Bootstrap production composition.
 */
export async function* query(params: QueryParams) {
  const deps = resolveQueryDeps(params.deps, loadProductionQueryDeps)
  return yield* queryRuntime({ ...params, deps })
}
