import { describe, expect, test } from 'bun:test'
import {
  editPlanExternally,
  type EditPlanExternallyDependencies,
  type EditPlanExternallyInput,
} from './editPlanExternally.js'

function createDependencies(
  events: string[],
  overrides: Partial<EditPlanExternallyDependencies> = {},
): EditPlanExternallyDependencies {
  return {
    recordEditorUse: () => events.push('record'),
    editFile: path => {
      events.push(`file:${path}`)
      return { content: 'changed' }
    },
    editPrompt: content => {
      events.push(`prompt:${content}`)
      return { content: 'changed' }
    },
    ...overrides,
  }
}

function createInput(
  events: string[],
  overrides: Partial<EditPlanExternallyInput> = {},
): EditPlanExternallyInput {
  return {
    currentPlan: 'plan',
    notifyError: error => events.push(`notify:${error}`),
    markEdited: () => events.push('mark-edited'),
    setPlan: content => events.push(`set:${content}`),
    showSaved: () => events.push('show-saved'),
    ...overrides,
  }
}

describe('external plan editor application flow', () => {
  test('launches the file editor synchronously and applies results later', async () => {
    const events: string[] = []
    let complete!: () => void
    const completed = new Promise<void>(resolve => {
      complete = resolve
    })

    editPlanExternally(
      createDependencies(events, {
        editFile: path => {
          events.push(`file:${path}`)
          return { content: 'changed', error: 'editor warning' }
        },
      }),
      createInput(events, {
        filePath: '/tmp/plan.md',
        showSaved: () => {
          events.push('show-saved')
          complete()
        },
      }),
    )

    expect(events).toEqual(['record', 'file:/tmp/plan.md'])
    await completed
    expect(events).toEqual([
      'record',
      'file:/tmp/plan.md',
      'notify:editor warning',
      'mark-edited',
      'set:changed',
      'show-saved',
    ])
  })

  test('refreshes and shows unchanged file-backed content without marking', async () => {
    const events: string[] = []
    editPlanExternally(
      createDependencies(events, {
        editFile: () => ({ content: 'plan' }),
      }),
      createInput(events, { filePath: '/tmp/plan.md' }),
    )

    await Promise.resolve()
    expect(events).toEqual([
      'record',
      'set:plan',
      'show-saved',
    ])
  })

  test('does not update unchanged prompt-backed content', async () => {
    const events: string[] = []
    editPlanExternally(
      createDependencies(events, {
        editPrompt: content => {
          events.push(`prompt:${content}`)
          return { content }
        },
      }),
      createInput(events),
    )

    expect(events).toEqual(['record', 'prompt:plan'])
    await Promise.resolve()
    expect(events).toEqual(['record', 'prompt:plan'])
  })

  test('propagates synchronous analytics failures before opening an editor', () => {
    const events: string[] = []
    const failure = new Error('analytics failed')
    expect(() =>
      editPlanExternally(
        createDependencies(events, {
          recordEditorUse: () => {
            events.push('record')
            throw failure
          },
        }),
        createInput(events),
      ),
    ).toThrow(failure)
    expect(events).toEqual(['record'])
  })
})
