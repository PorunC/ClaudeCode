import { describe, expect, test } from 'bun:test'
import { createInsightsContext } from './insightsContext.js'

describe('insights context', () => {
  test('preserves a load-time gate snapshot and a dynamic call-time gate', () => {
    let userType: string | undefined = 'external'
    let safeUser: string | undefined
    let user: string | undefined = 'fallback'
    const context = createInsightsContext({
      getUserType: () => userType,
      getSafeUser: () => safeUser,
      getUser: () => user,
    })

    expect(context.isAntAtLoad).toBe(false)
    expect(context.isAnt()).toBe(false)
    userType = 'ant'
    safeUser = 'safe'
    expect(context.isAntAtLoad).toBe(false)
    expect(context.isAnt()).toBe(true)
    expect(context.getUsername()).toBe('safe')
    safeUser = undefined
    user = undefined
    expect(context.getUsername()).toBe('unknown')
  })

  test('captures the internal load gate without freezing dynamic environment reads', () => {
    let userType: string | undefined = 'ant'
    const context = createInsightsContext({
      getUserType: () => userType,
      getSafeUser: () => undefined,
      getUser: () => undefined,
    })
    userType = 'external'
    expect(context.isAntAtLoad).toBe(true)
    expect(context.isAnt()).toBe(false)
  })

  test('keeps environment access in Bootstrap rather than the report command', async () => {
    const [contextSource, commandSource, remoteSource, sharingSource] =
      await Promise.all([
        Bun.file(new URL('./insightsContext.ts', import.meta.url)).text(),
        Bun.file(new URL('../commands/insights.ts', import.meta.url)).text(),
        Bun.file(new URL('./insightsRemoteSessions.ts', import.meta.url)).text(),
        Bun.file(new URL('./insightsReportSharing.ts', import.meta.url)).text(),
      ])
    expect(contextSource).toContain('process.env.USER_TYPE')
    expect(commandSource).not.toContain('process.env.USER_TYPE')
    expect(commandSource).not.toContain('process.env.SAFEUSER')
    expect(commandSource).not.toContain('process.env.USER')
    expect(remoteSource).toContain('insightsContext.getUserType')
    expect(sharingSource).toContain('insightsContext.getUsername')
  })
})
