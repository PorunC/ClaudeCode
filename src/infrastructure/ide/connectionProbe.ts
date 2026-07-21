import { execa } from 'execa'
import memoize from 'lodash-es/memoize.js'
import { createConnection } from 'net'
import { getPlatform, type Platform } from '../../utils/platform.js'

type IdeConnectionSocket = {
  on(event: 'connect' | 'error' | 'timeout', listener: () => void): void
  destroy(): void
}

type CreateIdeConnectionSocket = (options: {
  host: string
  port: number
  timeout: number
}) => IdeConnectionSocket

export type IdeConnectionProbe = (
  host: string,
  port: number,
  timeout?: number,
) => Promise<boolean>

export function createIdeConnectionProbe(
  createSocket: CreateIdeConnectionSocket,
): IdeConnectionProbe {
  return async function checkIdeConnection(host, port, timeout = 500) {
    try {
      return new Promise(resolve => {
        const socket = createSocket({ host, port, timeout })

        socket.on('connect', () => {
          socket.destroy()
          void resolve(true)
        })
        socket.on('error', () => {
          void resolve(false)
        })
        socket.on('timeout', () => {
          socket.destroy()
          void resolve(false)
        })
      })
    } catch (_) {
      return false
    }
  }
}

export const checkIdeConnection = createIdeConnectionProbe(options =>
  createConnection(options),
)

export type IdeConnectionHostDependencies = Readonly<{
  getHostOverride(): string | undefined
  getPlatform(): Platform
  readDefaultRoute(): Promise<string | null>
  checkConnection(host: string, port: number): Promise<boolean>
}>

export type ResolveIdeConnectionHost = (
  runningInWindows: boolean,
  port: number,
) => Promise<string>

export function createIdeConnectionHostResolver(
  dependencies: IdeConnectionHostDependencies,
): ResolveIdeConnectionHost {
  return memoize(
    async (runningInWindows: boolean, port: number) => {
      const override = dependencies.getHostOverride()
      if (override) return override

      if (dependencies.getPlatform() !== 'wsl' || !runningInWindows) {
        return '127.0.0.1'
      }

      try {
        const route = await dependencies.readDefaultRoute()
        const gatewayMatch = route?.match(
          /default via (\d+\.\d+\.\d+\.\d+)/,
        )
        if (gatewayMatch?.[1]) {
          const gateway = gatewayMatch[1]
          if (await dependencies.checkConnection(gateway, port)) {
            return gateway
          }
        }
      } catch (_) {
        // Host resolution is best effort.
      }

      return '127.0.0.1'
    },
    (runningInWindows, port) => `${runningInWindows}:${port}`,
  )
}

export const resolveIdeConnectionHost = createIdeConnectionHostResolver({
  getHostOverride: () => process.env.CLAUDE_CODE_IDE_HOST_OVERRIDE,
  getPlatform,
  readDefaultRoute: async () => {
    const result = await execa('ip route show | grep -i default', {
      shell: true,
      reject: false,
    })
    return result.exitCode === 0 && result.stdout ? result.stdout : null
  },
  checkConnection: checkIdeConnection,
})
