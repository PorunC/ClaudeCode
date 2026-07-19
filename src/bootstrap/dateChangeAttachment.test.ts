import { describe, expect, test } from 'bun:test'
import * as legacy from '../utils/attachments.js'
import {
  getLastEmittedDate,
  setLastEmittedDate,
} from './state.js'
import { getDateChangeAttachments } from './dateChangeAttachment.js'

describe('date-change attachment composition', () => {
  test('records the first date without emitting an attachment', () => {
    setLastEmittedDate(null)
    try {
      expect(getDateChangeAttachments(undefined)).toEqual([])
      expect(getLastEmittedDate()).not.toBeNull()
    } finally {
      setLastEmittedDate(null)
    }
  })

  test('emits once when the stored date differs and preserves facade identity', () => {
    setLastEmittedDate('2000-01-01')
    try {
      const result = getDateChangeAttachments(undefined)
      expect(result).toHaveLength(1)
      expect(result[0]?.type).toBe('date_change')
      expect(result[0]?.newDate).toBe(getLastEmittedDate())
      expect(legacy.getDateChangeAttachments).toBe(getDateChangeAttachments)
      expect(getDateChangeAttachments(undefined)).toEqual([])
    } finally {
      setLastEmittedDate(null)
    }
  })
})
