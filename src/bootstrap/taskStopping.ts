import { createStopTask } from '../application/tasks/stopTask.js'
import type { TaskType } from '../Task.js'
import { getTaskByType } from '../tasks.js'
import { emitTaskTerminatedSdk } from '../utils/sdkEventQueue.js'

export const stopTask = createStopTask({
  getTaskByType: type => getTaskByType(type as TaskType),
  emitTaskTerminatedSdk,
})
