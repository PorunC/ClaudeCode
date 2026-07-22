import { describe, expect, test } from 'bun:test'
import { planMcpServerReconciliation } from './serverReconciliation.js'

type Config = { value: string }

const configsEqual = (left: Config, right: Config) =>
  left.value === right.value

describe('MCP server reconciliation domain policy', () => {
  test('plans additions, removals, and changed configs', () => {
    expect(
      planMcpServerReconciliation(
        {
          keep: { value: 'same' },
          removed: { value: 'old' },
          changed: { value: 'old' },
        },
        {
          keep: { value: 'same' },
          changed: { value: 'new' },
          added: { value: 'new' },
        },
        configsEqual,
      ),
    ).toEqual({
      toRemove: ['removed'],
      toAdd: ['added'],
      toReplace: ['changed'],
    })
  })

  test('preserves current order for removals and replacements', () => {
    expect(
      planMcpServerReconciliation(
        {
          removedFirst: { value: 'old' },
          changedFirst: { value: 'old' },
          changedSecond: { value: 'old' },
          removedSecond: { value: 'old' },
        },
        {
          changedSecond: { value: 'new' },
          addedFirst: { value: 'new' },
          changedFirst: { value: 'new' },
          addedSecond: { value: 'new' },
        },
        configsEqual,
      ),
    ).toEqual({
      toRemove: ['removedFirst', 'removedSecond'],
      toAdd: ['addedFirst', 'addedSecond'],
      toReplace: ['changedFirst', 'changedSecond'],
    })
  })

  test('compares only names present in both config sets', () => {
    const compared: string[] = []

    const plan = planMcpServerReconciliation(
      {
        removed: { value: 'removed' },
        retained: { value: 'retained' },
      },
      {
        retained: { value: 'retained' },
        added: { value: 'added' },
      },
      (current, desired) => {
        compared.push(`${current.value}:${desired.value}`)
        return configsEqual(current, desired)
      },
    )

    expect(compared).toEqual(['retained:retained'])
    expect(plan.toReplace).toEqual([])
  })

  test('forces replacement for missing runtime config values', () => {
    let comparisons = 0
    const current = { missing: undefined } as unknown as Record<
      string,
      Config
    >

    expect(
      planMcpServerReconciliation(
        current,
        { missing: { value: 'desired' } },
        () => {
          comparisons += 1
          return true
        },
      ),
    ).toEqual({
      toRemove: [],
      toAdd: [],
      toReplace: ['missing'],
    })
    expect(comparisons).toBe(0)
  })

  test('has no SDK, runtime, Application, or service dependencies', async () => {
    const [source, applicationSource, cliSource] = await Promise.all([
      Bun.file(new URL('./serverReconciliation.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../../application/mcp/reconcileMcpServers.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../../cli/print.ts', import.meta.url)).text(),
    ])

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(applicationSource).toContain('planMcpServerReconciliation')
    expect(cliSource).not.toContain('planMcpServerReconciliation')
    expect(cliSource).toContain('reconcileMcpServersUseCase')
    expect(cliSource).not.toContain('const toCheck =')
  })
})
