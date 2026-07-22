import {
  StdioClientTransport,
  type StdioServerParameters,
} from '@modelcontextprotocol/sdk/client/stdio.js'
import { subprocessEnv } from '../../utils/subprocessEnv.js'
import { sleep } from '../../utils/sleep.js'
import { isProcessRunning } from '../process/processLiveness.js'

/** The process-backed MCP transport exposed to the connection orchestrator. */
export type McpStdioTransport = StdioClientTransport

export type CreateMcpStdioTransportOptions = {
  command: string
  args: string[]
  env?: Record<string, string>
  /** Override the runtime shell prefix, primarily for deterministic composition tests. */
  shellPrefix?: string
  /** Override the inherited environment when composing a child process. */
  inheritedEnv?: NodeJS.ProcessEnv
}

export type McpStdioStderrCapture = {
  getOutput(): string
  clear(): void
  detach(): void
}

export type McpStdioProcessSignal = NodeJS.Signals | 0

export type TerminateMcpStdioProcessOptions = {
  log: (message: string) => void
  signalProcess?: (pid: number, signal: McpStdioProcessSignal) => void
  isRunning?: (pid: number) => boolean
  wait?: (ms: number) => Promise<void>
}

/** Build the exact process parameters used by an MCP stdio server. */
export function buildMcpStdioServerParameters(
  options: CreateMcpStdioTransportOptions,
): StdioServerParameters {
  const shellPrefix =
    options.shellPrefix ?? process.env.CLAUDE_CODE_SHELL_PREFIX
  const command = shellPrefix || options.command
  const args = shellPrefix
    ? [[options.command, ...options.args].join(' ')]
    : options.args

  return {
    command,
    args,
    env: {
      ...(options.inheritedEnv ?? subprocessEnv()),
      ...options.env,
    } as Record<string, string>,
    stderr: 'pipe',
  }
}

/** Create the SDK process transport without exposing its constructor to callers. */
export function createMcpStdioTransport(
  options: CreateMcpStdioTransportOptions,
): McpStdioTransport {
  return new StdioClientTransport(buildMcpStdioServerParameters(options))
}

/** Capture bounded stderr output and own the associated stream listener. */
export function captureMcpStdioStderr(
  transport: McpStdioTransport,
  maxLength = 64 * 1024 * 1024,
): McpStdioStderrCapture {
  const stderr = transport.stderr
  let output = ''
  let handler: ((data: Buffer) => void) | undefined

  if (stderr) {
    handler = data => {
      if (output.length < maxLength) {
        try {
          output += data.toString()
        } catch {
          // Preserve the connection when stderr exceeds the runtime string limit.
        }
      }
    }
    stderr.on('data', handler)
  }

  return {
    getOutput: () => output,
    clear: () => {
      output = ''
    },
    detach: () => {
      if (handler) stderr?.off('data', handler)
    },
  }
}

/**
 * Terminate an MCP stdio child with the established escalation timings.
 * Returns false only when the initial SIGINT cannot be sent; callers preserve
 * the legacy behavior by stopping the rest of their cleanup in that case.
 */
export async function terminateMcpStdioProcess(
  transport: McpStdioTransport,
  options: TerminateMcpStdioProcessOptions,
): Promise<boolean> {
  const childPid = transport.pid
  if (!childPid) return true

  const signalProcess =
    options.signalProcess ??
    ((pid: number, signal: McpStdioProcessSignal) => {
      process.kill(pid, signal)
    })
  const processIsRunning = options.isRunning ?? isProcessRunning
  const wait = options.wait ?? sleep

  options.log('Sending SIGINT to MCP server process')
  try {
    signalProcess(childPid, 'SIGINT')
  } catch (error) {
    options.log(`Error sending SIGINT: ${error}`)
    return false
  }

  await new Promise<void>(async resolve => {
    let resolved = false

    const checkInterval = setInterval(() => {
      if (!processIsRunning(childPid) && !resolved) {
        resolved = true
        clearInterval(checkInterval)
        clearTimeout(failsafeTimeout)
        options.log('MCP server process exited cleanly')
        resolve()
      }
    }, 50)

    const failsafeTimeout = setTimeout(() => {
      if (!resolved) {
        resolved = true
        clearInterval(checkInterval)
        options.log('Cleanup timeout reached, stopping process monitoring')
        resolve()
      }
    }, 600)

    try {
      await wait(100)

      if (!resolved) {
        if (processIsRunning(childPid)) {
          options.log('SIGINT failed, sending SIGTERM to MCP server process')
          try {
            signalProcess(childPid, 'SIGTERM')
          } catch (error) {
            options.log(`Error sending SIGTERM: ${error}`)
            resolved = true
            clearInterval(checkInterval)
            clearTimeout(failsafeTimeout)
            resolve()
            return
          }
        } else {
          resolved = true
          clearInterval(checkInterval)
          clearTimeout(failsafeTimeout)
          resolve()
          return
        }

        await wait(400)

        if (!resolved) {
          if (processIsRunning(childPid)) {
            options.log('SIGTERM failed, sending SIGKILL to MCP server process')
            try {
              signalProcess(childPid, 'SIGKILL')
            } catch (error) {
              options.log(`Error sending SIGKILL: ${error}`)
            }
          } else {
            resolved = true
            clearInterval(checkInterval)
            clearTimeout(failsafeTimeout)
            resolve()
          }
        }
      }

      if (!resolved) {
        resolved = true
        clearInterval(checkInterval)
        clearTimeout(failsafeTimeout)
        resolve()
      }
    } catch {
      if (!resolved) {
        resolved = true
        clearInterval(checkInterval)
        clearTimeout(failsafeTimeout)
        resolve()
      }
    }
  })

  return true
}
