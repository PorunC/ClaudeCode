import {
  hasWorkspaceSkillOrPluginBash,
  hasWorkspaceSlashCommandBash,
  type WorkspaceTrustCommandDescriptor,
} from '../../domain/permissions/workspaceTrustCommandRisk.js'
import type { WorkspaceTrustRiskContext } from './workspaceTrustConsent.js'

export type WorkspaceTrustRiskContextDependencies = Readonly<{
  bashToolName: string
  hasProjectMcpServers(): boolean
  hasHooks(): boolean
  hasBashPermission(): boolean
  hasApiKeyHelper(): boolean
  hasAwsCommands(): boolean
  hasGcpCommands(): boolean
  hasOtelHeadersHelper(): boolean
  hasDangerousEnvVars(): boolean
  isHomeDir(): boolean
}>

export type WorkspaceTrustRiskContextQuery = (
  commands: readonly WorkspaceTrustCommandDescriptor[] | undefined,
) => WorkspaceTrustRiskContext

/** Aggregate workspace trust facts without owning their runtime sources. */
export function createWorkspaceTrustRiskContextQuery(
  dependencies: WorkspaceTrustRiskContextDependencies,
): WorkspaceTrustRiskContextQuery {
  return commands => {
    const hasMcpServers = dependencies.hasProjectMcpServers()
    const hasHooks = dependencies.hasHooks()
    const hasBashPermission = dependencies.hasBashPermission()
    const hasApiKeyHelper = dependencies.hasApiKeyHelper()
    const hasAwsCommands = dependencies.hasAwsCommands()
    const hasGcpCommands = dependencies.hasGcpCommands()
    const hasOtelHeadersHelper = dependencies.hasOtelHeadersHelper()
    const hasDangerousEnvVars = dependencies.hasDangerousEnvVars()
    const hasSlashCommandBash = hasWorkspaceSlashCommandBash(
      commands,
      dependencies.bashToolName,
    )
    const hasSkillOrPluginBash = hasWorkspaceSkillOrPluginBash(
      commands,
      dependencies.bashToolName,
    )
    const isHomeDir = dependencies.isHomeDir()

    return {
      isHomeDir,
      hasMcpServers,
      hasHooks,
      hasBashExecution:
        hasBashPermission ||
        hasSlashCommandBash ||
        hasSkillOrPluginBash,
      hasApiKeyHelper,
      hasAwsCommands,
      hasGcpCommands,
      hasOtelHeadersHelper,
      hasDangerousEnvVars,
    }
  }
}
