import { expect, test } from 'bun:test'
import {
  getSessionIdFromLog as getSessionIdFromLogOwner,
  isLiteLog as isLiteLogOwner,
} from '../domain/session/sessionLogIdentity.js'
import {
  getSessionIdFromLog,
  isLiteLog,
} from './sessionStorage.js'

test('session storage preserves log identity facade exports', () => {
  expect(getSessionIdFromLog).toBe(getSessionIdFromLogOwner)
  expect(isLiteLog).toBe(isLiteLogOwner)
})
