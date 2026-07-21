export type SignalProcess = (pid: number, signal: 0) => void

/** Check PID liveness without sending a signal to the target process. */
export function isProcessRunning(
  pid: number,
  signalProcess: SignalProcess = process.kill,
): boolean {
  try {
    signalProcess(pid, 0)
    return true
  } catch {
    return false
  }
}
