import { describe, expect, test } from 'bun:test'
import { getPlanEditorUpdate } from './externalPlanEdit.js'

describe('external plan edit domain rules', () => {
  test('ignores a cancelled or unavailable editor result', () => {
    expect(getPlanEditorUpdate('file', 'plan', null)).toBeNull()
    expect(getPlanEditorUpdate('prompt', 'plan', null)).toBeNull()
  })

  test('refreshes file-backed plans even when content is unchanged', () => {
    expect(getPlanEditorUpdate('file', 'plan', 'plan')).toEqual({
      content: 'plan',
      markEdited: false,
    })
  })

  test('marks only changed file-backed plans as locally edited', () => {
    expect(getPlanEditorUpdate('file', 'plan', 'changed')).toEqual({
      content: 'changed',
      markEdited: true,
    })
  })

  test('updates prompt-backed plans only when content changes', () => {
    expect(getPlanEditorUpdate('prompt', 'plan', 'plan')).toBeNull()
    expect(getPlanEditorUpdate('prompt', 'plan', 'changed')).toEqual({
      content: 'changed',
      markEdited: false,
    })
  })
})
