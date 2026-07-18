import { describe, expect, test } from 'bun:test'
import { createLineNumberFormattingPort } from './fileFormatting.js'

test('file formatting composition preserves the killswitch contract', () => {
  const reads: Array<[string, boolean]> = []
  let killswitch = false
  const port = createLineNumberFormattingPort((feature, defaultValue) => {
    reads.push([feature, defaultValue])
    return killswitch
  })

  expect(port.isCompactLinePrefixEnabled()).toBe(true)
  killswitch = true
  expect(port.isCompactLinePrefixEnabled()).toBe(false)
  expect(reads).toEqual([
    ['tengu_compact_line_prefix_killswitch', false],
    ['tengu_compact_line_prefix_killswitch', false],
  ])
})
