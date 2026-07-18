import { describe, expect, test } from 'bun:test'
import { presentNonInteractiveGrove } from './nonInteractive.js'

const settings = {
  success: true as const,
  data: { grove_enabled: null, grove_notice_viewed_at: null },
}

function dependencies(
  config: {
    notice_is_grace_period: boolean
    notice_reminder_frequency?: number | null
  },
) {
  const writes: string[] = []
  const events: boolean[] = []
  const marked: boolean[] = []
  const shutdownCodes: number[] = []

  return {
    writes,
    events,
    marked,
    shutdownCodes,
    check: {
      getSettings: async () => settings,
      getConfig: async () => ({
        success: true as const,
        data: {
          grove_enabled: true,
          domain_excluded: false,
          notice_is_grace_period: config.notice_is_grace_period,
          notice_reminder_frequency: config.notice_reminder_frequency ?? null,
        },
      }),
      now: () => 0,
    },
    markNoticeViewed: async () => {
      marked.push(true)
    },
    logViewed: (dismissable: boolean) => {
      events.push(dismissable)
    },
    writeToStderr: (message: string) => {
      writes.push(message)
    },
    gracefulShutdown: async (exitCode: number) => {
      shutdownCodes.push(exitCode)
    },
  }
}

describe('non-interactive Grove presentation', () => {
  test('renders a dismissable notice and marks it viewed', async () => {
    const deps = dependencies({ notice_is_grace_period: true })

    await presentNonInteractiveGrove(deps)

    expect(deps.events).toEqual([true])
    expect(deps.writes).toEqual([
      '\nAn update to our Consumer Terms and Privacy Policy will take effect on October 8, 2025. Run `claude` to review the updated terms.\n\n',
    ])
    expect(deps.marked).toEqual([true])
    expect(deps.shutdownCodes).toEqual([])
  })

  test('renders the required message and shuts down with code 1', async () => {
    const deps = dependencies({ notice_is_grace_period: false })

    await presentNonInteractiveGrove(deps)

    expect(deps.events).toEqual([false])
    expect(deps.writes).toEqual([
      '\n[ACTION REQUIRED] An update to our Consumer Terms and Privacy Policy has taken effect on October 8, 2025. You must run `claude` to review the updated terms.\n\n',
    ])
    expect(deps.marked).toEqual([])
    expect(deps.shutdownCodes).toEqual([1])
  })
})
