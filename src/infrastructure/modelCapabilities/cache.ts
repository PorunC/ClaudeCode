import { readFileSync } from 'fs'
import { mkdir, writeFile } from 'fs/promises'
import isEqual from 'lodash-es/isEqual.js'
import memoize from 'lodash-es/memoize.js'
import { join } from 'path'
import { z } from 'zod/v4'
import { getClaudeConfigHomeDir } from '../../utils/envUtils.js'
import { safeParseJSON } from '../../utils/json.js'
import { lazySchema } from '../../utils/lazySchema.js'
import {
  getAPIProvider,
  isFirstPartyAnthropicBaseUrl,
} from '../../utils/model/providers.js'
import { jsonStringify } from '../../utils/slowOperations.js'

// .strip() keeps internal-only API fields out of the disk cache.
const ModelCapabilitySchema = lazySchema(() =>
  z
    .object({
      id: z.string(),
      max_input_tokens: z.number().optional(),
      max_tokens: z.number().optional(),
    })
    .strip(),
)

const CacheFileSchema = lazySchema(() =>
  z.object({
    models: z.array(ModelCapabilitySchema()),
    timestamp: z.number(),
  }),
)

export type ModelCapability = z.infer<ReturnType<typeof ModelCapabilitySchema>>

function getCacheDir(): string {
  return join(getClaudeConfigHomeDir(), 'cache')
}

function getCachePath(): string {
  return join(getCacheDir(), 'model-capabilities.json')
}

export function isModelCapabilitiesEligible(): boolean {
  if (process.env.USER_TYPE !== 'ant') return false
  if (getAPIProvider() !== 'firstParty') return false
  if (!isFirstPartyAnthropicBaseUrl()) return false
  return true
}

// Longest-id-first so substring matching prefers the most specific model.
function sortForMatching(models: ModelCapability[]): ModelCapability[] {
  return [...models].sort(
    (a, b) => b.id.length - a.id.length || a.id.localeCompare(b.id),
  )
}

// Synchronous because context-window callers are sync; memoization amortizes I/O.
// Keyed on path so tests and embedded callers can switch CLAUDE_CONFIG_DIR.
const loadCache = memoize(
  (path: string): ModelCapability[] | null => {
    try {
      const raw = readFileSync(path, 'utf-8')
      const parsed = CacheFileSchema().safeParse(safeParseJSON(raw, false))
      return parsed.success ? parsed.data.models : null
    } catch {
      return null
    }
  },
  path => path,
)

export function parseModelCapability(value: unknown): ModelCapability | null {
  const parsed = ModelCapabilitySchema().safeParse(value)
  return parsed.success ? parsed.data : null
}

export function getModelCapability(model: string): ModelCapability | undefined {
  if (!isModelCapabilitiesEligible()) return undefined
  const cached = loadCache(getCachePath())
  if (!cached || cached.length === 0) return undefined
  const normalized = model.toLowerCase()
  const exact = cached.find(
    capability => capability.id.toLowerCase() === normalized,
  )
  if (exact) return exact
  return cached.find(capability =>
    normalized.includes(capability.id.toLowerCase()),
  )
}

/** Persist a normalized cache, returning false when its model data is unchanged. */
export async function saveModelCapabilities(
  models: ModelCapability[],
): Promise<boolean> {
  const path = getCachePath()
  const sorted = sortForMatching(models)
  if (isEqual(loadCache(path), sorted)) return false

  await mkdir(getCacheDir(), { recursive: true })
  await writeFile(
    path,
    jsonStringify({ models: sorted, timestamp: Date.now() }),
    {
      encoding: 'utf-8',
      mode: 0o600,
    },
  )
  loadCache.cache.delete(path)
  return true
}
