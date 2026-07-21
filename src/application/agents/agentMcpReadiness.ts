import {
  extractMcpServerNames,
  findMissingMcpServerPatterns,
  hasFailedRequiredMcpServer,
  hasPendingRequiredMcpServer,
} from '../../domain/agents/agentMcpRequirements.js'

export const AGENT_MCP_READINESS_MAX_WAIT_MS = 30_000
export const AGENT_MCP_READINESS_POLL_INTERVAL_MS = 500

export type AgentMcpReadinessSnapshot = {
  clients: readonly { name: string; status: string }[]
  toolNames: readonly (string | undefined)[]
}

export type AgentMcpReadinessDependencies = {
  now(): number
  sleep(milliseconds: number): Promise<void>
  readSnapshot(): AgentMcpReadinessSnapshot
}

export type AgentMcpReadinessResult = {
  availableServers: string[]
  missingPatterns: string[]
}

/** Wait for required MCP servers, then project the available and missing names. */
export async function waitForAgentMcpReadiness(input: {
  requiredServerPatterns: readonly string[]
  initialSnapshot: AgentMcpReadinessSnapshot
  dependencies: AgentMcpReadinessDependencies
  maxWaitMs?: number
  pollIntervalMs?: number
}): Promise<AgentMcpReadinessResult> {
  const maxWaitMs = input.maxWaitMs ?? AGENT_MCP_READINESS_MAX_WAIT_MS
  const pollIntervalMs =
    input.pollIntervalMs ?? AGENT_MCP_READINESS_POLL_INTERVAL_MS
  let snapshot = input.initialSnapshot

  if (
    hasPendingRequiredMcpServer(
      input.requiredServerPatterns,
      snapshot.clients,
    )
  ) {
    const deadline = input.dependencies.now() + maxWaitMs
    while (input.dependencies.now() < deadline) {
      await input.dependencies.sleep(pollIntervalMs)
      snapshot = input.dependencies.readSnapshot()

      if (
        hasFailedRequiredMcpServer(
          input.requiredServerPatterns,
          snapshot.clients,
        )
      ) {
        break
      }
      if (
        !hasPendingRequiredMcpServer(
          input.requiredServerPatterns,
          snapshot.clients,
        )
      ) {
        break
      }
    }
  }

  const availableServers = extractMcpServerNames(snapshot.toolNames)
  return {
    availableServers,
    missingPatterns: findMissingMcpServerPatterns(
      input.requiredServerPatterns,
      availableServers,
    ),
  }
}
