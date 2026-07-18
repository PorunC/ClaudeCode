import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { getContextWindowForModel } from '../../utils/context.js'
import {
  getModelCapability,
  parseModelCapability,
  saveModelCapabilities,
} from './cache.js'

const ORIGINAL_ENV = {
  configDir: process.env.CLAUDE_CONFIG_DIR,
  userType: process.env.USER_TYPE,
  baseUrl: process.env.ANTHROPIC_BASE_URL,
  bedrock: process.env.CLAUDE_CODE_USE_BEDROCK,
  vertex: process.env.CLAUDE_CODE_USE_VERTEX,
  foundry: process.env.CLAUDE_CODE_USE_FOUNDRY,
}

function restore(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name]
  else process.env[name] = value
}

describe('model capability cache', () => {
  const temporaryDirectories: string[] = []

  afterEach(async () => {
    restore('CLAUDE_CONFIG_DIR', ORIGINAL_ENV.configDir)
    restore('USER_TYPE', ORIGINAL_ENV.userType)
    restore('ANTHROPIC_BASE_URL', ORIGINAL_ENV.baseUrl)
    restore('CLAUDE_CODE_USE_BEDROCK', ORIGINAL_ENV.bedrock)
    restore('CLAUDE_CODE_USE_VERTEX', ORIGINAL_ENV.vertex)
    restore('CLAUDE_CODE_USE_FOUNDRY', ORIGINAL_ENV.foundry)
    await Promise.all(
      temporaryDirectories.splice(0).map(path =>
        rm(path, { recursive: true, force: true }),
      ),
    )
  })

  test('validates, persists, and matches the most specific model', async () => {
    const configDir = await mkdtemp(join(tmpdir(), 'claude-model-capabilities-'))
    temporaryDirectories.push(configDir)
    process.env.CLAUDE_CONFIG_DIR = configDir
    process.env.USER_TYPE = 'ant'
    delete process.env.ANTHROPIC_BASE_URL
    delete process.env.CLAUDE_CODE_USE_BEDROCK
    delete process.env.CLAUDE_CODE_USE_VERTEX
    delete process.env.CLAUDE_CODE_USE_FOUNDRY

    const general = parseModelCapability({
      id: 'claude-sonnet',
      max_input_tokens: 200_000,
      internal: 'removed',
    })
    const specific = parseModelCapability({
      id: 'claude-sonnet-4-6',
      max_input_tokens: 1_000_000,
      max_tokens: 128_000,
    })

    expect(general).toEqual({
      id: 'claude-sonnet',
      max_input_tokens: 200_000,
    })
    expect(specific).not.toBeNull()
    expect(parseModelCapability({ id: 42 })).toBeNull()
    expect(await saveModelCapabilities([general!, specific!])).toBe(true)
    expect(await saveModelCapabilities([specific!, general!])).toBe(false)
    expect(getModelCapability('CLAUDE-SONNET-4-6-20260101')).toEqual(specific)
    expect(getContextWindowForModel('CLAUDE-SONNET-4-6-20260101')).toBe(
      1_000_000,
    )
  })

  test('does not expose cached capabilities to ineligible users', async () => {
    const configDir = await mkdtemp(join(tmpdir(), 'claude-model-capabilities-'))
    temporaryDirectories.push(configDir)
    process.env.CLAUDE_CONFIG_DIR = configDir
    process.env.USER_TYPE = 'ant'
    delete process.env.ANTHROPIC_BASE_URL
    delete process.env.CLAUDE_CODE_USE_BEDROCK
    delete process.env.CLAUDE_CODE_USE_VERTEX
    delete process.env.CLAUDE_CODE_USE_FOUNDRY

    await saveModelCapabilities([{ id: 'claude-opus', max_tokens: 64_000 }])
    process.env.USER_TYPE = 'external'

    expect(getModelCapability('claude-opus')).toBeUndefined()
  })
})
