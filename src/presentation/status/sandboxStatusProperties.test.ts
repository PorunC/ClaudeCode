import { describe, expect, test } from 'bun:test'
import { formatSandboxStatusProperties } from './sandboxStatusProperties.js'

describe('sandbox status property presentation', () => {
  test('omits unavailable sandbox status', () => {
    expect(formatSandboxStatusProperties(null)).toEqual([])
  })

  test('preserves enabled and disabled status text', () => {
    expect(
      formatSandboxStatusProperties({ isSandboxed: true }),
    ).toEqual([{ label: 'Bash Sandbox', value: 'Enabled' }])
    expect(
      formatSandboxStatusProperties({ isSandboxed: false }),
    ).toEqual([{ label: 'Bash Sandbox', value: 'Disabled' }])
  })

  test('does not own sandbox runtime or build gate reads', async () => {
    const source = await Bun.file(
      new URL('./sandboxStatusProperties.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('SandboxManager')
    expect(source).not.toContain('"external"')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/bootstrap/')
    expect(source).not.toContain('/utils/')
  })
})
