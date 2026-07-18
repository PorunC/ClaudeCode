import { describe, expect, test } from 'bun:test'
import {
  extractOutputRedirections,
  isHelpCommand,
  isUnsafeCompoundCommand_DEPRECATED,
  splitCommand_DEPRECATED,
  splitCommandWithOperators,
} from './bashCommandParsing.js'

describe('Bash command parsing infrastructure', () => {
  test('splits compound commands while preserving operators separately', () => {
    expect(splitCommandWithOperators('git status && pwd')).toEqual([
      'git status',
      '&&',
      'pwd',
    ])
    expect(splitCommand_DEPRECATED('git status && pwd')).toEqual([
      'git status',
      'pwd',
    ])
  })

  test('recognizes only simple help commands', () => {
    expect(isHelpCommand('python module --help')).toBe(true)
    expect(isHelpCommand('python --version --help')).toBe(false)
    expect(isHelpCommand('python "module" --help')).toBe(false)
  })

  test('extracts static redirections and flags dynamic targets', () => {
    expect(extractOutputRedirections('echo hello > output.txt')).toEqual({
      commandWithoutRedirections: 'echo hello',
      redirections: [{ target: 'output.txt', operator: '>' }],
      hasDangerousRedirection: false,
    })

    const dynamic = extractOutputRedirections('echo hello > "$OUTPUT_FILE"')
    expect(dynamic.redirections).toEqual([])
    expect(dynamic.hasDangerousRedirection).toBe(true)
  })

  test('fails closed for unsafe compound syntax', () => {
    expect(isUnsafeCompoundCommand_DEPRECATED('echo ok && pwd')).toBe(false)
    expect(isUnsafeCompoundCommand_DEPRECATED('echo $(pwd)')).toBe(true)
  })
})
