import { createPreventSleepController } from '../application/power/preventSleep.js'
import { createCaffeinateSleepInhibitor } from '../infrastructure/power/caffeinateSleepInhibitor.js'
import { registerCleanup } from '../utils/cleanupRegistry.js'
import { logForDebugging } from '../utils/debug.js'

const controller = createPreventSleepController(
  createCaffeinateSleepInhibitor({
    registerCleanup,
    log: logForDebugging,
  }),
)

export const startPreventSleep = controller.start
export const stopPreventSleep = controller.stop
export const forceStopPreventSleep = controller.forceStop
