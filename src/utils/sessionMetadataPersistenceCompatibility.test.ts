import { expect, test } from 'bun:test'
import {
  linkSessionToPR,
  saveAgentColor,
  saveAgentName,
  saveAiGeneratedTitle,
  saveCustomTitle,
  saveTag,
  saveTaskSummary,
} from './sessionStorage.js'

test('session metadata persistence facades preserve their arities', () => {
  expect(saveCustomTitle.length).toBe(3)
  expect(saveAiGeneratedTitle.length).toBe(2)
  expect(saveTaskSummary.length).toBe(2)
  expect(saveTag.length).toBe(3)
  expect(linkSessionToPR.length).toBe(5)
  expect(saveAgentName.length).toBe(3)
  expect(saveAgentColor.length).toBe(3)
})
