import {
  addToToolDuration,
  getCodeEditToolDecisionCounter,
  getStatsStore,
} from './state.js'
import type {
  ToolExecutionMetricAttributes,
  ToolExecutionMetrics,
} from '../application/ports/toolExecutionMetrics.js'

/** Compose the tool metrics port from the process-level runtime state. */
export function createToolExecutionMetrics(): ToolExecutionMetrics {
  return {
    addToolDuration,
    observe: (name, value) => getStatsStore()?.observe(name, value),
    recordCodeEditDecision: (
      attributes: ToolExecutionMetricAttributes,
    ) => getCodeEditToolDecisionCounter()?.add(1, attributes),
  }
}
