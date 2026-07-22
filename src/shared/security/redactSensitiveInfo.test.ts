import { describe, expect, test } from 'bun:test'
import { redactSensitiveInfo } from './redactSensitiveInfo.js'

describe('redactSensitiveInfo', () => {
  test('redacts provider credentials while preserving surrounding text', () => {
    expect(
      redactSensitiveInfo(
        'sk-ant-1234567890 AWS key: "AWSABCDEFGHIJKLMNOPQRST" authorization: Bearer secret-token',
      ),
    ).toBe(
      '[REDACTED_API_KEY] AWS key: "[REDACTED_AWS_KEY]" authorization: Bearer [REDACTED_TOKEN]',
    )
  })

  test('leaves ordinary text unchanged', () => {
    const text = 'No credentials are present here.'
    expect(redactSensitiveInfo(text)).toBe(text)
  })
})
