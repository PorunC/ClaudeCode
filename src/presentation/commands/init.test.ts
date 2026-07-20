import { createHash } from 'crypto'
import { describe, expect, test } from 'bun:test'
import type { InitVariant } from '../../domain/commands/initVariant.js'
import {
  createInitCommand,
  INIT_DESCRIPTIONS,
  INIT_PROMPTS,
} from './init.js'

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

describe('init command presentation', () => {
  test('preserves exact prompt templates', () => {
    expect(INIT_PROMPTS.legacy).toHaveLength(1592)
    expect(sha256(INIT_PROMPTS.legacy)).toBe(
      'cfdedaa2c59770dce2afbc73047805cda7078d961cc650463e39125197b55a39',
    )
    expect(INIT_PROMPTS.new).toHaveLength(17955)
    expect(sha256(INIT_PROMPTS.new)).toBe(
      '66cd3611d601c2d03a0293875bec9fbb3914dadcd1a45d7d517b5662a7f40869',
    )
  })

  test('preserves metadata and resolves descriptions live', () => {
    let variant: InitVariant = 'legacy'
    let promptPreparations = 0
    const command = createInitCommand({
      getVariant: () => variant,
      preparePrompt: () => {
        promptPreparations++
        return variant
      },
    })

    expect(command.type).toBe('prompt')
    expect(command.name).toBe('init')
    expect(command.contentLength).toBe(0)
    expect(command.progressMessage).toBe('analyzing your codebase')
    expect(command.source).toBe('builtin')
    expect(command.description).toBe(INIT_DESCRIPTIONS.legacy)
    variant = 'new'
    expect(command.description).toBe(INIT_DESCRIPTIONS.new)
    expect(promptPreparations).toBe(0)
  })

  test('returns the selected prompt on every invocation', async () => {
    let variant: InitVariant = 'legacy'
    const prepared: InitVariant[] = []
    const command = createInitCommand({
      getVariant: () => variant,
      preparePrompt: () => {
        prepared.push(variant)
        return variant
      },
    })
    if (command.type !== 'prompt') throw new Error('expected prompt command')

    expect(await command.getPromptForCommand('', {} as never)).toEqual([
      { type: 'text', text: INIT_PROMPTS.legacy },
    ])
    variant = 'new'
    expect(await command.getPromptForCommand('', {} as never)).toEqual([
      { type: 'text', text: INIT_PROMPTS.new },
    ])
    expect(prepared).toEqual(['legacy', 'new'])
  })
})
