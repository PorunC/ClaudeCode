import { describe, expect, test } from 'bun:test'
import { selectCommitIdentityMode } from './commitIdentity.js'

describe('commit identity selection', () => {
  for (const internalUser of [false, true]) {
    for (const undercover of [false, true]) {
      const expected =
        internalUser && undercover ? 'undercover' : 'default'

      test(`${internalUser}/${undercover} selects ${expected}`, () => {
        expect(
          selectCommitIdentityMode({ internalUser, undercover }),
        ).toBe(expected)
      })
    }
  }
})
