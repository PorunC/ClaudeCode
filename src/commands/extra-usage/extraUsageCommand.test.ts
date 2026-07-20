import { describe, expect, test } from 'bun:test'
import {
  call as unconfiguredExtraUsageCall,
  createExtraUsageCommandCall,
} from './extra-usage.js'

describe('interactive extra usage command presentation', () => {
  test('requires the entrypoint to compose direct module calls', async () => {
    await expect(
      unconfiguredExtraUsageCall(() => undefined, {} as never),
    ).rejects.toThrow('Extra usage command runtime was not configured')
  })

  test('forwards terminal messages without rendering login', async () => {
    const completions: Array<string | undefined> = []
    let renderCount = 0
    const call = createExtraUsageCommandCall({
      runExtraUsage: async () => ({
        type: 'message',
        value: 'Please contact your admin.',
      }),
      renderLogin: () => {
        renderCount += 1
        return 'login'
      },
    })

    await expect(
      call(completion => completions.push(completion), {} as never, ''),
    ).resolves.toBeNull()
    expect(completions).toEqual(['Please contact your admin.'])
    expect(renderCount).toBe(0)
  })

  test('maps the login result and refreshes credentials', async () => {
    const completions: Array<string | undefined> = []
    let apiKeyChanges = 0
    let loginProps:
      | {
          startingMessage: string
          onDone(success: boolean): void
        }
      | undefined
    const call = createExtraUsageCommandCall({
      runExtraUsage: async () => ({
        type: 'browser-opened',
        url: 'https://claude.ai/settings/usage',
        opened: true,
      }),
      renderLogin: props => {
        loginProps = props
        return 'login'
      },
    })

    await expect(
      call(
        completion => completions.push(completion),
        { onChangeAPIKey: () => (apiKeyChanges += 1) } as never,
        '',
      ),
    ).resolves.toBe('login')
    expect(loginProps?.startingMessage).toBe(
      'Starting new login following /extra-usage. Exit with Ctrl-C to use existing account.',
    )

    loginProps?.onDone(true)
    loginProps?.onDone(false)
    expect(apiKeyChanges).toBe(2)
    expect(completions).toEqual(['Login successful', 'Login interrupted'])
  })
})
