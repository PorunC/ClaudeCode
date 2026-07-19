import { describe, expect, test } from 'bun:test'
import {
  BINARY_HIJACK_VARS,
  commandHasAnyCd,
  isNormalizedCdCommand,
  isNormalizedGitCommand,
  isSafeBashEnvironmentVariable,
  stripAllLeadingEnvVars,
  stripSafeWrappers,
} from './commandNormalization.js'

describe('Bash command normalization', () => {
  test('distinguishes safe display variables from execution variables', () => {
    expect(isSafeBashEnvironmentVariable('NO_COLOR')).toBe(true)
    expect(isSafeBashEnvironmentVariable('PATH')).toBe(false)
    expect(isSafeBashEnvironmentVariable('NODE_OPTIONS')).toBe(false)
  })

  test('strips only approved leading environment variables and wrappers', () => {
    expect(
      stripSafeWrappers(
        '# inspect repository\nNO_COLOR=1 timeout --signal TERM 5 git status',
      ),
    ).toBe('git status')
    expect(stripSafeWrappers('PATH=/tmp timeout 5 git status')).toBe(
      'PATH=/tmp timeout 5 git status',
    )
  })

  test('does not reinterpret assignments after wrappers or cross newlines', () => {
    expect(stripSafeWrappers('timeout 5 NO_COLOR=1 git status')).toBe(
      'NO_COLOR=1 git status',
    )
    expect(stripSafeWrappers('TZ=UTC\necho test')).toBe('TZ=UTC\necho test')
    expect(stripSafeWrappers('timeout -k$(id) 10 git status')).toBe(
      'timeout -k$(id) 10 git status',
    )
  })

  test('strips arbitrary deny-rule prefixes without crossing security boundaries', () => {
    expect(
      stripAllLeadingEnvVars("FOO=a=b BAR='x y' rm -rf /tmp/example"),
    ).toBe('rm -rf /tmp/example')
    expect(
      stripAllLeadingEnvVars(
        'FOO=bar PATH=/tmp rm -rf /tmp/example',
        BINARY_HIJACK_VARS,
      ),
    ).toBe('PATH=/tmp rm -rf /tmp/example')
    expect(stripAllLeadingEnvVars('FOO=$(id) rm file')).toBe(
      'FOO=$(id) rm file',
    )
    expect(stripAllLeadingEnvVars('FOO=bar\nrm file')).toBe(
      'FOO=bar\nrm file',
    )
  })

  test('recognizes normalized git and directory-changing commands', () => {
    expect(isNormalizedGitCommand("'git' status")).toBe(true)
    expect(isNormalizedGitCommand('NO_COLOR=1 xargs git status')).toBe(true)
    expect(isNormalizedCdCommand('FORCE_COLOR=1 pushd /tmp')).toBe(true)
    expect(commandHasAnyCd('echo test && timeout 5 cd /tmp')).toBe(true)
    expect(commandHasAnyCd('echo test && git status')).toBe(false)
  })
})
