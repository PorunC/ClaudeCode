import { describe, expect, test } from 'bun:test'
import { createSetProactiveEnabledUseCase } from './setProactiveEnabled.js'

function createHarness(active: boolean) {
  const trace: string[] = []
  const setProactiveEnabled = createSetProactiveEnabledUseCase({
    isActive: () => {
      trace.push('active:get')
      return active
    },
    activate: source => trace.push(`activate:${source}`),
    deactivate: () => trace.push('deactivate'),
    scheduleTick: () => trace.push('schedule'),
  })
  return { setProactiveEnabled, trace }
}

describe('set proactive enabled Application flow', () => {
  test('activates and schedules an inactive proactive runtime', () => {
    const harness = createHarness(false)

    harness.setProactiveEnabled(true)

    expect(harness.trace).toEqual([
      'active:get',
      'activate:command',
      'schedule',
    ])
  })

  test('does not reactivate or reschedule an active runtime', () => {
    const harness = createHarness(true)

    harness.setProactiveEnabled(true)

    expect(harness.trace).toEqual(['active:get'])
  })

  test('deactivates without consulting current runtime state', () => {
    const harness = createHarness(true)

    harness.setProactiveEnabled(false)

    expect(harness.trace).toEqual(['deactivate'])
  })

  test('does not schedule when activation fails', () => {
    const failure = new Error('activation failed')
    let scheduled = false
    const setProactiveEnabled = createSetProactiveEnabledUseCase({
      isActive: () => false,
      activate() {
        throw failure
      },
      deactivate() {},
      scheduleTick() {
        scheduled = true
      },
    })

    expect(() => setProactiveEnabled(true)).toThrow(failure)
    expect(scheduled).toBeFalse()
  })

  test('depends only on injected ports and leaves the CLI handler thin', async () => {
    const [source, printSource] = await Promise.all([
      Bun.file(new URL('./setProactiveEnabled.ts', import.meta.url)).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])
    const handler = printSource.slice(
      printSource.indexOf("subtype === 'set_proactive'"),
      printSource.indexOf("message.request.subtype === 'remote_control'"),
    )

    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('proactive/index')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
    expect(handler).toContain('setProactiveEnabled(req.enabled)')
    expect(handler).not.toContain("feature('PROACTIVE')")
    expect(handler).not.toContain("feature('KAIROS')")
    expect(handler).not.toContain('isProactiveActive()')
    expect(handler).not.toContain('activateProactive(')
    expect(handler).not.toContain('deactivateProactive()')
    expect(handler).not.toContain('scheduleProactiveTick')
  })
})
