import { expect, test } from 'bun:test'
import {
  editPlanFile,
  editPlanPrompt,
  type PlanEditorDependencies,
} from './planEditor.js'

test('plan editor infrastructure forwards file and prompt inputs', () => {
  const events: string[] = []
  const dependencies = {
    editFile: path => {
      events.push(`file:${path}`)
      return { content: 'file result' }
    },
    editPrompt: content => {
      events.push(`prompt:${content}`)
      return { content: 'prompt result' }
    },
  } as PlanEditorDependencies

  expect(editPlanFile('/tmp/plan.md', dependencies)).toEqual({
    content: 'file result',
  })
  expect(editPlanPrompt('current plan', dependencies)).toEqual({
    content: 'prompt result',
  })
  expect(events).toEqual(['file:/tmp/plan.md', 'prompt:current plan'])
})
