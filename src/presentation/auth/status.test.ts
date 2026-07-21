import { describe, expect, test } from 'bun:test'
import {
  createAuthStatusCommand,
  formatAuthStatusOutput,
} from './status.js'

describe('auth status presentation', () => {
  test('formats detailed text properties as separate writes', () => {
    const output = formatAuthStatusOutput(
      {
        format: 'text',
        summary: {
          loggedIn: true,
          authMethod: 'claude.ai',
          resolvedApiKeySource: null,
          apiProvider: 'bedrock',
          hasApiKeyEnvironmentVariable: false,
          oauthAccount: undefined,
          subscriptionType: 'pro',
        },
        detailedStatus: {
          account: {
            accountInfo: {
              subscription: 'Pro',
              tokenSource: 'none',
            },
            isDemo: false,
          },
          apiProvider: {
            apiProvider: 'bedrock',
            awsRegion: 'us-east-1',
            isBedrockAuthSkipped: true,
          },
        },
        exitCode: 0,
      },
      JSON.stringify,
    )

    expect(output).toEqual([
      'Login method: Pro Account\n',
      'API provider: AWS Bedrock\n',
      'AWS region: us-east-1\n',
      'AWS auth skipped\n',
    ])
  })

  test('preserves API key fallback and logged-out guidance', () => {
    const detailedStatus = {
      account: { accountInfo: undefined, isDemo: false },
      apiProvider: { apiProvider: 'firstParty' as const },
    }

    expect(
      formatAuthStatusOutput(
        {
          format: 'text',
          summary: {
            loggedIn: true,
            authMethod: 'api_key',
            resolvedApiKeySource: 'ANTHROPIC_API_KEY',
            apiProvider: 'firstParty',
            hasApiKeyEnvironmentVariable: true,
            oauthAccount: undefined,
            subscriptionType: null,
          },
          detailedStatus,
          exitCode: 0,
        },
        JSON.stringify,
      ),
    ).toEqual(['API key: ANTHROPIC_API_KEY\n'])

    expect(
      formatAuthStatusOutput(
        {
          format: 'text',
          summary: {
            loggedIn: false,
            authMethod: 'none',
            resolvedApiKeySource: null,
            apiProvider: 'firstParty',
            hasApiKeyEnvironmentVariable: false,
            oauthAccount: undefined,
            subscriptionType: null,
          },
          detailedStatus,
          exitCode: 1,
        },
        JSON.stringify,
      ),
    ).toEqual([
      'Not logged in. Run claude auth login to authenticate.\n',
    ])
  })

  test('formats JSON fields in the established insertion order', () => {
    let stringified: unknown
    const output = formatAuthStatusOutput(
      {
        format: 'json',
        summary: {
          loggedIn: true,
          authMethod: 'claude.ai',
          resolvedApiKeySource: '/login managed key',
          apiProvider: 'firstParty',
          hasApiKeyEnvironmentVariable: false,
          oauthAccount: {
            emailAddress: 'dev@example.com',
            organizationUuid: 'org-id',
            organizationName: 'Example Org',
          },
          subscriptionType: 'pro',
        },
        exitCode: 0,
      },
      (value, replacer, space) => {
        expect(replacer).toBeNull()
        expect(space).toBe(2)
        stringified = value
        return 'formatted-json'
      },
    )

    expect(stringified).toEqual({
      loggedIn: true,
      authMethod: 'claude.ai',
      apiProvider: 'firstParty',
      apiKeySource: '/login managed key',
      email: 'dev@example.com',
      orgId: 'org-id',
      orgName: 'Example Org',
      subscriptionType: 'pro',
    })
    expect(output).toEqual(['formatted-json\n'])
  })

  test('writes formatted chunks before preserving the exit code', async () => {
    const events: string[] = []
    const command = createAuthStatusCommand({
      queryAuthStatus: options => {
        events.push(`query:${Boolean(options.text)}`)
        return {
          format: 'json',
          summary: {
            loggedIn: false,
            authMethod: 'none',
            resolvedApiKeySource: null,
            apiProvider: 'firstParty',
            hasApiKeyEnvironmentVariable: false,
            oauthAccount: undefined,
            subscriptionType: null,
          },
          exitCode: 1,
        }
      },
      stringify: () => 'json',
      writeOutput: output => events.push(`write:${output}`),
      exit: code => events.push(`exit:${code}`),
    })

    await command({ json: true })
    expect(events).toEqual([
      'query:false',
      'write:json\n',
      'exit:1',
    ])
  })

  test('has no concrete runtime dependencies', async () => {
    const source = await Bun.file(
      new URL('./status.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('process.')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('/utils/')
  })
})
