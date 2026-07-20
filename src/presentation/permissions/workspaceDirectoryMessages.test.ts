import { describe, expect, test } from 'bun:test'
import stripAnsi from 'strip-ansi'
import { formatAddDirectoryResult } from './workspaceDirectoryMessages.js'

describe('workspace directory presentation messages', () => {
  test('preserves every validation result message', () => {
    expect(formatAddDirectoryResult({ resultType: 'emptyPath' })).toBe(
      'Please provide a directory path.',
    )
    expect(
      stripAnsi(
        formatAddDirectoryResult({
          resultType: 'pathNotFound',
          directoryPath: './missing',
          absolutePath: '/workspace/missing',
        }),
      ),
    ).toBe('Path /workspace/missing was not found.')
    expect(
      stripAnsi(
        formatAddDirectoryResult({
          resultType: 'notADirectory',
          directoryPath: './file.txt',
          absolutePath: '/workspace/file.txt',
        }),
      ),
    ).toBe(
      './file.txt is not a directory. Did you mean to add the parent directory /workspace?',
    )
    expect(
      stripAnsi(
        formatAddDirectoryResult({
          resultType: 'alreadyInWorkingDirectory',
          directoryPath: './src',
          workingDir: '/workspace',
        }),
      ),
    ).toBe(
      './src is already accessible within the existing working directory /workspace.',
    )
    expect(
      stripAnsi(
        formatAddDirectoryResult({
          resultType: 'success',
          absolutePath: '/external',
        }),
      ),
    ).toBe('Added /external as a working directory.')
  })
})
