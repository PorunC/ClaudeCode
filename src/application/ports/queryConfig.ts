import type { SessionId } from '../../domain/conversation/ids.js'

/** Immutable runtime inputs captured once for an application query. */
export type QueryConfig = {
  sessionId: SessionId

  // Runtime gates (env/statsig). Compile-time feature() gates stay at guarded
  // call sites so bundlers can still eliminate excluded code.
  gates: {
    streamingToolExecution: boolean
    emitToolUseSummaries: boolean
    isAnt: boolean
    fastModeEnabled: boolean
  }
}
