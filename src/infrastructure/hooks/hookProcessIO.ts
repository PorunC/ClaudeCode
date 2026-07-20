import type { ChildProcessWithoutNullStreams } from 'child_process'
import type { HookProcessIOPort } from '../../application/hooks/hookProcessIO.js'

/** Adapt Node child-process streams to the Application hook I/O port. */
export function adaptHookProcessIO(
  child: ChildProcessWithoutNullStreams,
): HookProcessIOPort {
  return {
    setOutputEncoding(encoding) {
      child.stdout.setEncoding(encoding)
      child.stderr.setEncoding(encoding)
    },
    onStdoutData(listener) {
      child.stdout.on('data', listener)
    },
    onStderrData(listener) {
      child.stderr.on('data', listener)
    },
    onStdoutEnd(listener) {
      child.stdout.on('end', listener)
    },
    onStderrEnd(listener) {
      child.stderr.on('end', listener)
    },
    onStdinError(listener) {
      child.stdin.on('error', listener)
    },
    onError(listener) {
      child.on('error', listener)
    },
    onClose(listener) {
      child.on('close', listener)
    },
    writeStdin(value, encoding) {
      child.stdin.write(value, encoding)
    },
    endStdin() {
      child.stdin.end()
    },
    destroyStdin() {
      child.stdin.destroy()
    },
  }
}
