import { describe, expect, test } from 'bun:test'
import { createRemoteControlPermissionResponseRouter } from './remoteControlPermissionResponseRouter.js'

describe('remote control permission response Application router', () => {
  test('routes a response once and consumes its pending handler first', () => {
    const trace: string[] = []
    const router = createRemoteControlPermissionResponseRouter<string>({
      onMissingHandler: requestId => trace.push(`missing:${requestId}`),
    })
    router.register('request-1', response => {
      trace.push(`handled:${response}`)
      router.dispatch('request-1', () => 'duplicate')
    })

    router.dispatch('request-1', () => 'allowed')

    expect(trace).toEqual([
      'handled:allowed',
      'missing:request-1',
    ])
  })

  test('does not inspect a response without a pending handler', () => {
    const trace: string[] = []
    const router = createRemoteControlPermissionResponseRouter<string>({
      onMissingHandler: requestId => trace.push(`missing:${requestId}`),
    })

    router.dispatch('unknown', () => {
      trace.push('resolved')
      return 'ignored'
    })

    expect(trace).toEqual(['missing:unknown'])
  })

  test('consumes a handler when the protocol response is ignored', () => {
    const trace: string[] = []
    const router = createRemoteControlPermissionResponseRouter<string>({
      onMissingHandler: requestId => trace.push(`missing:${requestId}`),
    })
    router.register('request-1', response => {
      trace.push(`handled:${response}`)
    })

    router.dispatch('request-1', () => undefined)
    router.dispatch('request-1', () => 'late')

    expect(trace).toEqual(['missing:request-1'])
  })

  test('replaces duplicate registrations and supports explicit removal', () => {
    const trace: string[] = []
    const router = createRemoteControlPermissionResponseRouter<string>({
      onMissingHandler: requestId => trace.push(`missing:${requestId}`),
    })
    router.register('request-1', response => {
      trace.push(`first:${response}`)
    })
    router.register('request-1', response => {
      trace.push(`second:${response}`)
    })
    const remove = router.register('request-2', response => {
      trace.push(`removed:${response}`)
    })
    remove()

    router.dispatch('request-1', () => 'allowed')
    router.dispatch('request-2', () => 'ignored')

    expect(trace).toEqual([
      'second:allowed',
      'missing:request-2',
    ])
  })

  test('propagates resolver and handler failures after consuming the handler', () => {
    const missing: string[] = []
    const router = createRemoteControlPermissionResponseRouter<string>({
      onMissingHandler: requestId => missing.push(requestId),
    })
    const resolverFailure = new Error('resolver failed')
    router.register('resolver', () => {})
    expect(() =>
      router.dispatch('resolver', () => {
        throw resolverFailure
      }),
    ).toThrow(resolverFailure)
    router.dispatch('resolver', () => 'late')

    const handlerFailure = new Error('handler failed')
    router.register('handler', () => {
      throw handlerFailure
    })
    expect(() => router.dispatch('handler', () => 'allowed')).toThrow(
      handlerFailure,
    )
    router.dispatch('handler', () => 'late')

    expect(missing).toEqual(['resolver', 'handler'])
  })

  test('keeps React, bridge protocols, runtime, and CLI out of Application', async () => {
    const source = await Bun.file(
      new URL('./remoteControlPermissionResponseRouter.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('BridgePermissionResponse')
    expect(source).not.toContain('SDKControlResponse')
    expect(source).not.toContain('hooks/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bridge/')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })

  test('owns the pending response registry outside the interactive hook', async () => {
    const [bootstrapSource, hookSource, transportSource] = await Promise.all([
      Bun.file(
        new URL('../../bootstrap/remoteControlPermissions.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../../hooks/useReplBridge.tsx', import.meta.url),
      ).text(),
      Bun.file(
        new URL(
          '../../infrastructure/bridge/remoteControlPermissionTransport.ts',
          import.meta.url,
        ),
      ).text(),
    ])
    const hookImplementation = hookSource.split('//# sourceMappingURL=')[0]!

    expect(bootstrapSource).toContain(
      'createRemoteControlPermissionResponseRouter<RemoteControlPermissionResponse>({',
    )
    expect(transportSource).toContain('responseRouter.dispatch(')
    expect(transportSource).toContain('responseRouter.register(')
    expect(hookImplementation).not.toContain(
      'createRemoteControlPermissionResponseRouter',
    )
    expect(hookImplementation).not.toContain('pendingPermissionHandlers')
  })
})
