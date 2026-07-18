import { describe, expect, test } from 'bun:test'
import {
  dehydrateVcrValue,
  hydrateVcrValue,
} from './vcrNormalization.js'

describe('VCR value normalization', () => {
  test('normalizes metrics, runtime paths, and command listings', () => {
    const value = [
      'num_files="12" duration_ms="34" cost_usd="56"',
      '/workspace/project/src /home/user/.claude/settings.json',
      'Available commands: Read, Write',
      '</system-reminder>',
    ].join('\n')

    expect(
      dehydrateVcrValue(value, {
        cwd: '/workspace/project',
        configHome: '/home/user/.claude',
        platform: 'linux',
        stringify: JSON.stringify,
      }),
    ).toBe(
      [
        'num_files="[NUM]" duration_ms="[DURATION]" cost_usd="[COST]"',
        '[CWD]/src [CONFIG_HOME]/settings.json',
        'Available commands: [COMMANDS]',
        '</system-reminder>',
      ].join('\n'),
    )
  })

  test('normalizes raw, forward-slash, and JSON-escaped Windows paths', () => {
    const cwd = 'C:\\work\\repo'
    const configHome = 'C:\\Users\\user\\.claude'
    const cwdJsonEscaped = JSON.stringify(cwd).slice(1, -1)
    const value = [
      `${cwd}\\src`,
      'C:/work/repo/src',
      `${cwdJsonEscaped}\\\\src`,
      'C:/Users/user/.claude/settings.json',
    ].join(' ')

    expect(
      dehydrateVcrValue(value, {
        cwd,
        configHome,
        platform: 'win32',
        stringify: JSON.stringify,
      }),
    ).toBe(
      '[CWD]/src [CWD]/src [CWD]/src [CONFIG_HOME]/settings.json',
    )
  })

  test('collapses modified-file notices and preserves non-string values', () => {
    const context = {
      cwd: '/workspace/project',
      configHome: '/home/user/.claude',
      platform: 'linux',
      stringify: JSON.stringify,
    }
    const object = { unchanged: true }

    expect(
      dehydrateVcrValue(
        'prefix Files modified by user:\n/workspace/project/a.ts',
        context,
      ),
    ).toBe('Files modified by user: [FILES]')
    expect(dehydrateVcrValue(object, context)).toBe(object)
  })

  test('hydrates the placeholders restored by the legacy VCR path', () => {
    expect(
      hydrateVcrValue(
        '[NUM] [DURATION] [COST] [CONFIG_HOME]/x [CWD]/y',
        {
          cwd: '/workspace/project',
          configHome: '/home/user/.claude',
        },
      ),
    ).toBe('1 100 [COST] /home/user/.claude/x /workspace/project/y')
  })
})
