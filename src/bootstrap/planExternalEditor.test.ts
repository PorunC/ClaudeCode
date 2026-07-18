import { expect, test } from 'bun:test'
import { createPlanExternalEditor } from './planExternalEditor.js'

test('plan editor composition preserves detached result handling', async () => {
  const events: string[] = []
  const edit = createPlanExternalEditor({
    recordEditorUse: () => events.push('record'),
    editFile: () => ({ content: null }),
    editPrompt: content => {
      events.push(`prompt:${content}`)
      return { content: 'changed' }
    },
  })

  edit({
    currentPlan: 'plan',
    notifyError: () => {},
    markEdited: () => events.push('mark-edited'),
    setPlan: content => events.push(`set:${content}`),
    showSaved: () => events.push('show-saved'),
  })

  expect(events).toEqual(['record', 'prompt:plan'])
  await Promise.resolve()
  expect(events).toEqual([
    'record',
    'prompt:plan',
    'set:changed',
    'show-saved',
  ])
})
