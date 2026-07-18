export type ToolExecutionMetricAttributes = Record<
  string,
  string | number | boolean
>

/** Runtime metrics callbacks required by the tool execution pipeline. */
export type ToolExecutionMetrics = {
  addToolDuration(durationMs: number): void
  observe(name: string, value: number): void
  recordCodeEditDecision(attributes: ToolExecutionMetricAttributes): void
}
