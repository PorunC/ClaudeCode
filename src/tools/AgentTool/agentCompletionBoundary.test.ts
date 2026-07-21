import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent completion belongs to Application with Bootstrap telemetry binding', () => {
  const application = readFileSync(
    new URL('../../application/agents/finalizeAgentTool.ts', import.meta.url),
    'utf8',
  )
  const lifecycleApplication = readFileSync(
    new URL(
      '../../application/agents/runAsyncAgentLifecycle.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const continuationApplication = readFileSync(
    new URL(
      '../../application/agents/continueBackgroundedAgent.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const cleanupApplication = readFileSync(
    new URL(
      '../../application/agents/cleanupForegroundAgent.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const bootstrap = readFileSync(
    new URL('../../bootstrap/agentCompletion.ts', import.meta.url),
    'utf8',
  )
  const lifecycleBootstrap = readFileSync(
    new URL('../../bootstrap/agentAsyncLifecycle.ts', import.meta.url),
    'utf8',
  )
  const cleanupBootstrap = readFileSync(
    new URL('../../bootstrap/agentForegroundCleanup.ts', import.meta.url),
    'utf8',
  )
  const messageApplication = readFileSync(
    new URL(
      '../../application/agents/processForegroundAgentMessage.ts',
      import.meta.url,
    ),
    'utf8',
  )
  const messageBootstrap = readFileSync(
    new URL('../../bootstrap/processForegroundAgentMessage.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const facade = readFileSync(new URL('./agentToolUtils.ts', import.meta.url), 'utf8')

  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).not.toContain('@anthropic-ai/sdk')
  expect(application).toContain('recordCompletion')
  expect(application).toContain('countAgentToolUses')
  expect(lifecycleApplication).not.toMatch(/\b(?:Bun|process|fetch|require|Date)\b/)
  expect(lifecycleApplication).not.toContain('@anthropic-ai/sdk')
  expect(lifecycleApplication).toContain('updateTaskProgress')
  expect(continuationApplication).not.toMatch(
    /\b(?:Bun|process|fetch|require|Date)\b/,
  )
  expect(continuationApplication).not.toContain('@anthropic-ai/sdk')
  expect(continuationApplication).toContain('agentIterator')
  expect(cleanupApplication).not.toMatch(
    /\b(?:Bun|process|fetch|require|Date)\b/,
  )
  expect(cleanupApplication).toContain('cleanupWorktree')
  expect(bootstrap).toContain('logEvent')
  expect(bootstrap).toContain('finalizeAgentToolApplication')
  expect(lifecycleBootstrap).toContain('runAsyncAgentLifecycleApplication')
  expect(lifecycleBootstrap).toContain('continueBackgroundedAgent')
  expect(lifecycleBootstrap).not.toContain('AgentTool/agentToolUtils')
  expect(cleanupBootstrap).toContain('cleanupForegroundAgent')
  expect(messageApplication).not.toMatch(
    /\b(?:Bun|process|fetch|require|Date)\b/,
  )
  expect(messageApplication).toContain('processForegroundAgentMessage')
  expect(messageBootstrap).toContain('processForegroundAgentMessage')
  expect(messageBootstrap).toContain('updateProgressFromMessage')
  expect(implementation).toContain(
    "from '../../bootstrap/agentCompletion.js'",
  )
  expect(implementation).not.toContain('finalizeAgentTool,')
  expect(implementation).toContain('continueComposedBackgroundedAgent')
  expect(implementation).toContain('cleanupComposedForegroundAgent')
  expect(implementation).toContain(
    "from '../../bootstrap/processForegroundAgentMessage.js'",
  )
  expect(implementation).not.toContain('updateProgressFromMessage(syncTracker')
  expect(implementation).not.toContain('getAssistantMessageContentLength(message)')
  expect(facade).toContain("from '../../bootstrap/agentCompletion.js'")
  expect(facade).toContain('runComposedAgentAsyncLifecycle')
})
