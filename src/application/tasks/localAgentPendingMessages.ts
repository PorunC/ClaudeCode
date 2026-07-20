type TaskCollectionState = {
  tasks: Readonly<Record<string, object | undefined>>
}

type LocalAgentPendingMessageTask = {
  type: 'local_agent'
  pendingMessages: string[]
}

function isLocalAgentPendingMessageTask(
  task: unknown,
): task is LocalAgentPendingMessageTask {
  return (
    typeof task === 'object' &&
    task !== null &&
    'type' in task &&
    task.type === 'local_agent'
  )
}

/** Read the observed queue and clear the current local-agent task state. */
export function drainPendingMessages<State extends TaskCollectionState>(
  taskId: string,
  getState: () => State,
  setState: (updater: (prev: State) => State) => void,
): string[] {
  const task = getState().tasks[taskId]
  if (
    !isLocalAgentPendingMessageTask(task) ||
    task.pendingMessages.length === 0
  ) {
    return []
  }

  const drained = task.pendingMessages
  setState(prev => {
    const current = prev.tasks?.[taskId]
    if (!current) {
      return prev
    }
    return {
      ...prev,
      tasks: {
        ...prev.tasks,
        [taskId]: { ...current, pendingMessages: [] },
      },
    } as State
  })
  return drained
}
