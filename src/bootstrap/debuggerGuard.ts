import { isRunningWithBun } from '../utils/bundledMode.js'

function isBeingDebugged(): boolean {
  const isBun = isRunningWithBun()
  const hasInspectArg = process.execArgv.some(arg => {
    if (isBun) {
      return /--inspect(-brk)?/.test(arg)
    }
    return /--inspect(-brk)?|--debug(-brk)?/.test(arg)
  })
  const hasInspectEnv =
    process.env.NODE_OPTIONS &&
    /--inspect(-brk)?|--debug(-brk)?/.test(process.env.NODE_OPTIONS)

  try {
    // Dynamic import is asynchronous; the global require is available during startup.
    const inspector = (global as { require?: (name: string) => any }).require?.(
      'inspector',
    )
    const hasInspectorUrl = !!inspector?.url()
    return hasInspectorUrl || hasInspectArg || !!hasInspectEnv
  } catch {
    return hasInspectArg || !!hasInspectEnv
  }
}

/** Apply the restored external-build debugger prohibition before CLI startup. */
export function exitIfBeingDebugged(): void {
  if ("external" === 'ant') return
  if (isBeingDebugged()) {
    process.exit(1)
  }
}
