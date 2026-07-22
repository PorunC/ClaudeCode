import { describe, expect, test } from 'bun:test'
import { createRemoteControlConnectionProjector } from './remoteControlConnection.js'

describe('remote control connection Presentation projection', () => {
  test('formats both URLs and preserves the wire field names', () => {
    const trace: string[] = []
    const project = createRemoteControlConnectionProjector({
      buildSessionUrl(sessionId, ingressUrl) {
        trace.push(`session:${sessionId}:${ingressUrl}`)
        return `session-url:${sessionId}`
      },
      buildConnectUrl(environmentId, ingressUrl) {
        trace.push(`connect:${environmentId}:${ingressUrl}`)
        return `connect-url:${environmentId}`
      },
    })

    expect(
      project({
        bridgeSessionId: 'session-id',
        environmentId: 'environment-id',
        sessionIngressUrl: 'https://ingress.example',
      }),
    ).toEqual({
      session_url: 'session-url:session-id',
      connect_url: 'connect-url:environment-id',
      environment_id: 'environment-id',
    })
    expect(trace).toEqual([
      'session:session-id:https://ingress.example',
      'connect:environment-id:https://ingress.example',
    ])
  })

  test('depends only on injected formatters and is composed outside CLI', async () => {
    const [source, printSource, bootstrapSource] = await Promise.all([
      Bun.file(new URL('./remoteControlConnection.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../../bootstrap/headlessRemoteControl.ts', import.meta.url),
      ).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf("message.request.subtype === 'remote_control'"),
      printSource.indexOf('Unsupported control request subtype'),
    )

    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('constants/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(bootstrapSource).toContain(
      'createRemoteControlConnectionProjector({',
    )
    expect(bootstrapSource).toContain(
      'buildSessionUrl: adapters.buildSessionUrl',
    )
    expect(bootstrapSource).toContain(
      'buildConnectUrl: adapters.buildConnectUrl',
    )
    expect(handler).not.toContain('projectRemoteControlConnection(')
    expect(handler).not.toContain('getRemoteSessionUrl(')
    expect(handler).not.toContain('buildBridgeConnectUrl(')
  })
})
