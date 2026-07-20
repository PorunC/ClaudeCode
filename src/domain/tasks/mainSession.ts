export type MainSessionTaskIdentity = {
  type: 'local_agent'
  agentType: 'main-session'
}

/** Classify a task without depending on task execution or query infrastructure. */
export function isMainSessionTask(
  task: unknown,
): task is MainSessionTaskIdentity {
  return (
    typeof task === 'object' &&
    task !== null &&
    'type' in task &&
    'agentType' in task &&
    task.type === 'local_agent' &&
    task.agentType === 'main-session'
  )
}
