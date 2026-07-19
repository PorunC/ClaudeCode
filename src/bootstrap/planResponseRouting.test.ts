import { expect, test } from 'bun:test'
import type { AppState } from '../state/AppStateStore.js'
import type { ClearContextInitialMessage } from './clearContextPlanAcceptance.js'
import { createPlanResponseRouter } from './planResponseRouting.js'

test('plan response composition binds Ultraplan runtime callbacks', async () => {
  const events: string[] = []
  const getAppState = () => ({}) as AppState
  const setAppState = (_update: (previous: AppState) => AppState) => {}
  const route = createPlanResponseRouter({
    isClassifierFeatureEnabled: () => true,
    refineWithUltraplan: input => {
      expect(input.getAppState).toBe(getAppState)
      expect(input.setAppState).toBe(setAppState)
      events.push(`ultraplan:${input.plan}`)
      input.onDone()
      input.onReject()
      input.rejectToolUse('refining')
    },
    exitAutoMode: () => false,
    autoNameSession: () => {},
    acceptWithClearContext: () => {},
    acceptWithCurrentContext: () => false,
    acceptStandard: () => false,
    rejectPlan: () => Promise.resolve(false),
  })

  await route({
    outcome: 'ultraplan',
    plan: 'plan',
    feedback: '',
    planStructureVariant: undefined,
    fileBacked: true,
    planEditedLocally: false,
    bypassPermissionsAvailable: false,
    images: [],
    getAppState,
    setAppState,
    updateToolPermissionContext: () => {},
    setPendingInitialMessage: () => {},
    setDisplayedSessionName: () => {},
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    allowToolUse: () => {},
    rejectToolUse: feedback => events.push(`reject-tool:${feedback}`),
  })

  expect(events).toEqual([
    'ultraplan:plan',
    'done',
    'reject-dialog',
    'reject-tool:refining',
  ])
})

test('plan response composition adapts clear-context state callbacks', async () => {
  const events: string[] = []
  const pending = {} as ClearContextInitialMessage
  const route = createPlanResponseRouter({
    isClassifierFeatureEnabled: () => {
      events.push('classifier-feature')
      return true
    },
    refineWithUltraplan: () => {},
    exitAutoMode: input => {
      events.push(`exit-auto:${input.outcome}`)
      return false
    },
    autoNameSession: input => {
      events.push(`name:${input.isClearContext}`)
      input.setDisplayedName('named')
    },
    acceptWithClearContext: input => {
      events.push(`clear:${input.feedback}`)
      input.setPendingInitialMessage(pending)
      input.onDone()
      input.onReject()
      input.rejectToolUse()
    },
    acceptWithCurrentContext: () => false,
    acceptStandard: () => false,
    rejectPlan: () => Promise.resolve(false),
  })

  await route({
    outcome: 'yes-accept-edits',
    plan: 'plan',
    feedback: ' feedback ',
    planStructureVariant: undefined,
    fileBacked: false,
    planEditedLocally: false,
    bypassPermissionsAvailable: false,
    images: [],
    getAppState: () => ({}) as AppState,
    setAppState: () => {},
    updateToolPermissionContext: () => {},
    setPendingInitialMessage: message =>
      events.push(message === pending ? 'pending' : 'wrong-pending'),
    setDisplayedSessionName: name => events.push(`display:${name}`),
    onDone: () => events.push('done'),
    onReject: () => events.push('reject-dialog'),
    allowToolUse: () => {},
    rejectToolUse: () => events.push('reject-tool'),
  })

  expect(events).toEqual([
    'exit-auto:yes-accept-edits',
    'classifier-feature',
    'name:true',
    'display:named',
    'clear:feedback',
    'pending',
    'done',
    'reject-dialog',
    'reject-tool',
  ])
})
