export type CacheScope = 'global' | 'org'

export type SystemPromptBlock = {
  text: string
  cacheScope: CacheScope | null
}

export type SystemPromptProjectionEvent =
  | { type: 'tool_based_cache'; promptBlockCount: number }
  | {
      type: 'boundary_found'
      blockCount: number
      staticBlockLength: number
      dynamicBlockLength: number
    }
  | { type: 'missing_boundary'; promptBlockCount: number }

export type SystemPromptProjection = {
  blocks: SystemPromptBlock[]
  event: SystemPromptProjectionEvent | null
}

export type SystemPromptProjectionPolicy = {
  useGlobalCache: boolean
  skipGlobalCacheForSystemPrompt?: boolean
  cliPrefixes: ReadonlySet<string>
  dynamicBoundary: string
}

const BILLING_HEADER_PREFIX = 'x-anthropic-billing-header'

/** Split system prompt content into cache-scoped API blocks without side effects. */
export function projectSystemPromptBlocks(
  systemPrompt: readonly string[],
  policy: SystemPromptProjectionPolicy,
): SystemPromptProjection {
  if (policy.useGlobalCache && policy.skipGlobalCacheForSystemPrompt) {
    let attributionHeader: string | undefined
    let systemPromptPrefix: string | undefined
    const rest: string[] = []

    for (const prompt of systemPrompt) {
      if (!prompt || prompt === policy.dynamicBoundary) continue
      if (prompt.startsWith(BILLING_HEADER_PREFIX)) {
        attributionHeader = prompt
      } else if (policy.cliPrefixes.has(prompt)) {
        systemPromptPrefix = prompt
      } else {
        rest.push(prompt)
      }
    }

    const blocks: SystemPromptBlock[] = []
    if (attributionHeader) {
      blocks.push({ text: attributionHeader, cacheScope: null })
    }
    if (systemPromptPrefix) {
      blocks.push({ text: systemPromptPrefix, cacheScope: 'org' })
    }
    const restJoined = rest.join('\n\n')
    if (restJoined) blocks.push({ text: restJoined, cacheScope: 'org' })
    return {
      blocks,
      event: {
        type: 'tool_based_cache',
        promptBlockCount: systemPrompt.length,
      },
    }
  }

  if (policy.useGlobalCache) {
    const boundaryIndex = systemPrompt.findIndex(
      block => block === policy.dynamicBoundary,
    )
    if (boundaryIndex !== -1) {
      let attributionHeader: string | undefined
      let systemPromptPrefix: string | undefined
      const staticBlocks: string[] = []
      const dynamicBlocks: string[] = []

      for (let i = 0; i < systemPrompt.length; i++) {
        const block = systemPrompt[i]
        if (!block || block === policy.dynamicBoundary) continue

        if (block.startsWith(BILLING_HEADER_PREFIX)) {
          attributionHeader = block
        } else if (policy.cliPrefixes.has(block)) {
          systemPromptPrefix = block
        } else if (i < boundaryIndex) {
          staticBlocks.push(block)
        } else {
          dynamicBlocks.push(block)
        }
      }

      const blocks: SystemPromptBlock[] = []
      if (attributionHeader) {
        blocks.push({ text: attributionHeader, cacheScope: null })
      }
      if (systemPromptPrefix) {
        blocks.push({ text: systemPromptPrefix, cacheScope: null })
      }
      const staticJoined = staticBlocks.join('\n\n')
      if (staticJoined) {
        blocks.push({ text: staticJoined, cacheScope: 'global' })
      }
      const dynamicJoined = dynamicBlocks.join('\n\n')
      if (dynamicJoined) {
        blocks.push({ text: dynamicJoined, cacheScope: null })
      }

      return {
        blocks,
        event: {
          type: 'boundary_found',
          blockCount: blocks.length,
          staticBlockLength: staticJoined.length,
          dynamicBlockLength: dynamicJoined.length,
        },
      }
    }
  }

  let attributionHeader: string | undefined
  let systemPromptPrefix: string | undefined
  const rest: string[] = []

  for (const block of systemPrompt) {
    if (!block) continue
    if (block.startsWith(BILLING_HEADER_PREFIX)) {
      attributionHeader = block
    } else if (policy.cliPrefixes.has(block)) {
      systemPromptPrefix = block
    } else {
      rest.push(block)
    }
  }

  const blocks: SystemPromptBlock[] = []
  if (attributionHeader) {
    blocks.push({ text: attributionHeader, cacheScope: null })
  }
  if (systemPromptPrefix) {
    blocks.push({ text: systemPromptPrefix, cacheScope: 'org' })
  }
  const restJoined = rest.join('\n\n')
  if (restJoined) blocks.push({ text: restJoined, cacheScope: 'org' })

  return {
    blocks,
    event:
      policy.useGlobalCache
        ? { type: 'missing_boundary', promptBlockCount: systemPrompt.length }
        : null,
  }
}
