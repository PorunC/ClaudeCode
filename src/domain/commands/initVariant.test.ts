import { describe, expect, test } from 'bun:test'
import { selectInitVariant } from './initVariant.js'

describe('init variant selection', () => {
  for (const newInitEnabled of [false, true]) {
    for (const internalUser of [false, true]) {
      for (const environmentEnabled of [false, true]) {
        const expected =
          newInitEnabled && (internalUser || environmentEnabled)
            ? 'new'
            : 'legacy'

        test(`${newInitEnabled}/${internalUser}/${environmentEnabled} selects ${expected}`, () => {
          expect(
            selectInitVariant({
              newInitEnabled,
              internalUser,
              environmentEnabled,
            }),
          ).toBe(expected)
        })
      }
    }
  }
})
