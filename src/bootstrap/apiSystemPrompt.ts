import { createHash } from 'crypto'
import { CLI_SYSPROMPT_PREFIXES } from '../constants/system.js'
import { SYSTEM_PROMPT_DYNAMIC_BOUNDARY } from '../domain/conversation/systemPromptBoundary.js'
import {
  projectSystemPromptBlocks,
  type SystemPromptBlock,
  type SystemPromptProjectionEvent,
} from '../domain/conversation/systemPromptProjection.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { shouldUseGlobalCacheScope } from '../utils/betas.js'
import type { SystemPrompt } from '../utils/systemPromptType.js'

export type ApiSystemPromptDependencies = {
  shouldUseGlobalCacheScope(): boolean
  hash(value: string): string
  logEvent: typeof logEvent
}

function reportProjectionEvent(
  event: SystemPromptProjectionEvent | null,
  dependencies: ApiSystemPromptDependencies,
): void {
  if (!event) return
  switch (event.type) {
    case 'tool_based_cache':
      dependencies.logEvent('tengu_sysprompt_using_tool_based_cache', {
        promptBlockCount: event.promptBlockCount,
      })
      return
    case 'boundary_found':
      dependencies.logEvent('tengu_sysprompt_boundary_found', {
        blockCount: event.blockCount,
        staticBlockLength: event.staticBlockLength,
        dynamicBlockLength: event.dynamicBlockLength,
      })
      return
    case 'missing_boundary':
      dependencies.logEvent('tengu_sysprompt_missing_boundary_marker', {
        promptBlockCount: event.promptBlockCount,
      })
  }
}

/** Bind system prompt cache policy and telemetry to the pure projection rule. */
export function createApiSystemPromptProjection(
  dependencies: ApiSystemPromptDependencies,
): {
  splitSysPromptPrefix(
    systemPrompt: SystemPrompt,
    options?: { skipGlobalCacheForSystemPrompt?: boolean },
  ): SystemPromptBlock[]
  logAPIPrefix(systemPrompt: SystemPrompt): void
} {
  function splitSysPromptPrefix(
    systemPrompt: SystemPrompt,
    options?: { skipGlobalCacheForSystemPrompt?: boolean },
  ): SystemPromptBlock[] {
    const projection = projectSystemPromptBlocks(systemPrompt, {
      useGlobalCache: dependencies.shouldUseGlobalCacheScope(),
      skipGlobalCacheForSystemPrompt:
        options?.skipGlobalCacheForSystemPrompt,
      cliPrefixes: CLI_SYSPROMPT_PREFIXES,
      dynamicBoundary: SYSTEM_PROMPT_DYNAMIC_BOUNDARY,
    })
    reportProjectionEvent(projection.event, dependencies)
    return projection.blocks
  }

  function logAPIPrefix(systemPrompt: SystemPrompt): void {
    const [firstSyspromptBlock] = splitSysPromptPrefix(systemPrompt)
    const firstSystemPrompt = firstSyspromptBlock?.text
    dependencies.logEvent('tengu_sysprompt_block', {
      snippet: firstSystemPrompt?.slice(
        0,
        20,
      ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      length: firstSystemPrompt?.length ?? 0,
      hash: (firstSystemPrompt
        ? dependencies.hash(firstSystemPrompt)
        : '') as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    })
  }

  return { splitSysPromptPrefix, logAPIPrefix }
}

const projection = createApiSystemPromptProjection({
  shouldUseGlobalCacheScope,
  hash: value => createHash('sha256').update(value).digest('hex'),
  logEvent,
})

export function splitSysPromptPrefix(
  systemPrompt: SystemPrompt,
  options?: { skipGlobalCacheForSystemPrompt?: boolean },
): SystemPromptBlock[] {
  return projection.splitSysPromptPrefix(systemPrompt, options)
}

export function logAPIPrefix(systemPrompt: SystemPrompt): void {
  projection.logAPIPrefix(systemPrompt)
}
