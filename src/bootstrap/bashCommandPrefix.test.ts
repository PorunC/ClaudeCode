import { describe, expect, test } from 'bun:test'
import {
  clearCommandPrefixCaches,
  getCommandSubcommandPrefix,
} from './bashCommandPrefix.js'

describe('Bash command prefix composition', () => {
  test('marks the production extractor for local permission suggestions', () => {
    expect(getCommandSubcommandPrefix.usesLocalPermissionSuggestions).toBe(true)
  })

  test('clears prefix caches and preserves the legacy facade identities', async () => {
    clearCommandPrefixCaches()

    const legacy = await import('../utils/bash/commands.js')
    const parsing = await import(
      '../infrastructure/shell/bashCommandParsing.js'
    )
    const legacyExtractor = await import('../utils/shell/prefix.js')
    const extractor = await import(
      '../infrastructure/shell/commandPrefixExtractor.js'
    )

    expect(legacy.getCommandSubcommandPrefix).toBe(getCommandSubcommandPrefix)
    expect(legacy.clearCommandPrefixCaches).toBe(clearCommandPrefixCaches)
    expect(legacy.splitCommand_DEPRECATED).toBe(
      parsing.splitCommand_DEPRECATED,
    )
    expect(legacyExtractor.createSubcommandPrefixExtractor).toBe(
      extractor.createSubcommandPrefixExtractor,
    )
    const legacyPrefix = legacyExtractor.createCommandPrefixExtractor({
      toolName: 'Bash',
      policySpec: 'policy',
      eventName: 'test_event',
      querySource: 'bash_extract_prefix',
    })
    expect(
      await legacyPrefix('echo test', new AbortController().signal, false),
    ).toBeNull()
  })
})
