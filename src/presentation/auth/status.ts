import type {
  AuthStatusCommandOptions,
  AuthStatusCommandResult,
  QueryAuthStatus,
} from '../../application/auth/queryAuthStatus.js'
import {
  formatAccountStatusProperties,
  formatAPIProviderStatusProperties,
} from '../status/authStatusProperties.js'

export type AuthStatusStringify = (
  value: unknown,
  replacer: null,
  space: number,
) => string

export type AuthStatusCommandDependencies = Readonly<{
  queryAuthStatus: QueryAuthStatus
  stringify: AuthStatusStringify
  writeOutput(output: string): void
  exit(code: 0 | 1): void
}>

export type AuthStatusCommand = (
  options: AuthStatusCommandOptions,
) => Promise<void>

/** Format auth status as the exact chunks written by the CLI command. */
export function formatAuthStatusOutput(
  result: AuthStatusCommandResult,
  stringify: AuthStatusStringify,
): string[] {
  if (result.format === 'text') {
    const properties = [
      ...formatAccountStatusProperties(
        result.detailedStatus.account.accountInfo,
        result.detailedStatus.account.isDemo,
      ),
      ...formatAPIProviderStatusProperties(
        result.detailedStatus.apiProvider,
      ),
    ]
    const output: string[] = []
    let hasAuthProperty = false

    for (const property of properties) {
      if (property.value === 'none') continue
      hasAuthProperty = true
      output.push(
        property.label
          ? `${property.label}: ${property.value}\n`
          : `${property.value}\n`,
      )
    }
    if (
      !hasAuthProperty &&
      result.summary.hasApiKeyEnvironmentVariable
    ) {
      output.push('API key: ANTHROPIC_API_KEY\n')
    }
    if (!result.summary.loggedIn) {
      output.push(
        'Not logged in. Run claude auth login to authenticate.\n',
      )
    }
    return output
  }

  const { summary } = result
  const output: Record<string, string | boolean | null> = {
    loggedIn: summary.loggedIn,
    authMethod: summary.authMethod,
    apiProvider: summary.apiProvider,
  }
  if (summary.resolvedApiKeySource) {
    output.apiKeySource = summary.resolvedApiKeySource
  }
  if (summary.authMethod === 'claude.ai') {
    output.email = summary.oauthAccount?.emailAddress ?? null
    output.orgId = summary.oauthAccount?.organizationUuid ?? null
    output.orgName = summary.oauthAccount?.organizationName ?? null
    output.subscriptionType = summary.subscriptionType
  }
  return [stringify(output, null, 2) + '\n']
}

/** Run the auth status CLI command around injected query and process ports. */
export function createAuthStatusCommand(
  dependencies: AuthStatusCommandDependencies,
): AuthStatusCommand {
  return async function authStatus(options) {
    const result = dependencies.queryAuthStatus(options)
    const output = formatAuthStatusOutput(result, dependencies.stringify)
    for (const chunk of output) dependencies.writeOutput(chunk)
    dependencies.exit(result.exitCode)
  }
}
