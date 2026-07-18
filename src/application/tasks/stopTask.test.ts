import { describe, expect, test } from 'bun:test'
import type { AppState } from '../../state/AppStateStore.js'
import type { TaskStateBase } from '../../Task.js'
import {
  createStopTask,
  type StopTaskDependencies,
} from './stopTask.js'

type TestTask = TaskStateBase & { command?: string }

function createTask(overrides: Partial<TestTask> = {}): TestTask {
  return {
    id: 'b-task',
    type: 'local_bash',
    status: 'running',
    description: 'Run checks',
    toolUseId: 'tool-use',
    startTime: 1,
    outputFile: '/tmp/task-output',
    outputOffset: 0,
    notified: false,
    command: 'bun test',
    ...overrides,
  }
}

function createContext(task?: TestTask) {
  let state = {
    tasks: task ? { [task.id]: task } : {},
  } as AppState
  return {
    context: {
      getAppState: () => state,
      setAppState: (update: (prev: AppState) => AppState) => {
        state = update(state)
      },
    },
    getState: () => state,
  }
}

function createDependencies(taskTypes: string[] = ['local_bash']) {
  const killed: string[] = []
  const emitted: unknown[][] = []
  const dependencies: StopTaskDependencies = {
    getTaskByType: type =>
      taskTypes.includes(type)
        ? {
            kill: async taskId => {
              killed.push(taskId)
            },
          }
        : undefined,
    emitTaskTerminatedSdk: (...args) => emitted.push(args),
  }
  return { dependencies, killed, emitted }
}

describe('stop task application use case', () => {
  test('rejects missing, terminal, and unsupported tasks with stable codes', async () => {
    const { dependencies } = createDependencies([])
    const stopTask = createStopTask(dependencies)
    const missing = createContext()
    const completed = createContext(createTask({ status: 'completed' }))
    const unsupported = createContext(createTask())

    await expect(stopTask('missing', missing.context)).rejects.toMatchObject({
      code: 'not_found',
    })
    await expect(
      stopTask('b-task', completed.context),
    ).rejects.toMatchObject({ code: 'not_running' })
    await expect(
      stopTask('b-task', unsupported.context),
    ).rejects.toMatchObject({ code: 'unsupported_type' })
  })

  test('kills shell tasks, suppresses duplicate XML, and emits the SDK close', async () => {
    const task = createTask()
    const { context, getState } = createContext(task)
    const { dependencies, killed, emitted } = createDependencies()
    const stopTask = createStopTask(dependencies)

    expect(await stopTask(task.id, context)).toEqual({
      taskId: task.id,
      taskType: 'local_bash',
      command: 'bun test',
    })
    expect(killed).toEqual([task.id])
    expect(getState().tasks[task.id]?.notified).toBe(true)
    expect(emitted).toEqual([
      [
        task.id,
        'stopped',
        { toolUseId: 'tool-use', summary: 'Run checks' },
      ],
    ])
  })

  test('uses descriptions for non-shell tasks without suppressing notifications', async () => {
    const task = createTask({
      id: 'a-task',
      type: 'local_agent',
      description: 'Research dependencies',
      command: undefined,
    })
    const { context, getState } = createContext(task)
    const { dependencies, emitted } = createDependencies(['local_agent'])

    expect(await createStopTask(dependencies)(task.id, context)).toEqual({
      taskId: task.id,
      taskType: 'local_agent',
      command: 'Research dependencies',
    })
    expect(getState().tasks[task.id]?.notified).toBe(false)
    expect(emitted).toEqual([])
  })

})
