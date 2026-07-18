import type { AppState } from '../../state/AppStateStore.js'
import type { TaskStateBase } from '../../Task.js'
import type {
  StopTask,
  StopTaskResult,
} from '../ports/taskStopping.js'

export class StopTaskError extends Error {
  constructor(
    message: string,
    public readonly code: 'not_found' | 'not_running' | 'unsupported_type',
  ) {
    super(message)
    this.name = 'StopTaskError'
  }
}

export type StopTaskContext = {
  getAppState: () => AppState
  setAppState: (f: (prev: AppState) => AppState) => void
}

type TaskKiller = {
  kill(taskId: string, setAppState: StopTaskContext['setAppState']): Promise<void>
}

export type StopTaskDependencies = {
  getTaskByType: (type: TaskStateBase['type']) => TaskKiller | undefined
  emitTaskTerminatedSdk: (
    taskId: string,
    status: 'stopped',
    metadata: { toolUseId?: string; summary?: string },
  ) => void
}

type ShellTaskState = TaskStateBase & { command: string }

export function createStopTask(
  dependencies: StopTaskDependencies,
): StopTask<StopTaskContext> {
  return async (taskId, context): Promise<StopTaskResult> => {
    const { getAppState, setAppState } = context
    const appState = getAppState()
    const task = appState.tasks?.[taskId] as TaskStateBase | undefined

    if (!task) {
      throw new StopTaskError(`No task found with ID: ${taskId}`, 'not_found')
    }

    if (task.status !== 'running') {
      throw new StopTaskError(
        `Task ${taskId} is not running (status: ${task.status})`,
        'not_running',
      )
    }

    const taskImpl = dependencies.getTaskByType(task.type)
    if (!taskImpl) {
      throw new StopTaskError(
        `Unsupported task type: ${task.type}`,
        'unsupported_type',
      )
    }

    await taskImpl.kill(taskId, setAppState)

    // Shell kills otherwise enqueue a noisy exit-code-137 XML notification.
    // Agent kills keep their notification because it carries partial output.
    const isLocalShellTask = task.type === 'local_bash'
    if (isLocalShellTask) {
      let suppressed = false
      setAppState(prev => {
        const prevTask = prev.tasks[taskId]
        if (!prevTask || prevTask.notified) return prev
        suppressed = true
        return {
          ...prev,
          tasks: {
            ...prev.tasks,
            [taskId]: { ...prevTask, notified: true },
          },
        }
      })
      if (suppressed) {
        // The XML suppression also hides print.ts's derived SDK event, so emit
        // the same closing event directly for SDK consumers.
        dependencies.emitTaskTerminatedSdk(taskId, 'stopped', {
          toolUseId: task.toolUseId,
          summary: task.description,
        })
      }
    }

    const command = isLocalShellTask
      ? (task as ShellTaskState).command
      : task.description

    return { taskId, taskType: task.type, command }
  }
}
