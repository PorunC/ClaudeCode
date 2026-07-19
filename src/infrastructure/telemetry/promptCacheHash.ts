import { djb2Hash } from '../../utils/hash.js'

export type PromptCacheHashRuntime = {
  bunHash?: (value: string) => number | bigint
  fallbackHash(value: string): number
}

const defaultRuntime: PromptCacheHashRuntime = {
  bunHash:
    typeof Bun === 'undefined' ? undefined : value => Bun.hash(value),
  fallbackHash: djb2Hash,
}

/** Hash serialized prompt-cache inputs with the Bun/Node compatibility path. */
export function hashPromptCacheValue(
  value: unknown,
  serialize: (value: unknown) => string,
  runtime: PromptCacheHashRuntime = defaultRuntime,
): number {
  const serialized = serialize(value)
  if (runtime.bunHash) {
    const hash = runtime.bunHash(serialized)
    return typeof hash === 'bigint'
      ? Number(hash & 0xffffffffn)
      : hash
  }
  return runtime.fallbackHash(serialized)
}
