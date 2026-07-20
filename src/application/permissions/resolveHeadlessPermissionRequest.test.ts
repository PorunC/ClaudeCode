import { describe, expect, test } from 'bun:test'
import type { PermissionRequestHookInput } from '../ports/permissionRequestHooks.js'
import {
  createHeadlessPermissionRequestResolver,
  type HeadlessPermissionRequestHookResult,
} from './resolveHeadlessPermissionRequest.js'

type Context = { id: string }
type PermissionUpdate = { id: string }

const input: PermissionRequestHookInput<Context, PermissionUpdate> = {
  toolName: 'Bash',
  toolUseID: 'tool-1',
  input: { command: 'pwd' },
  toolUseContext: { id: 'context' },
  permissionMode: 'default',
  suggestions: [{ id: 'suggestion' }],
  signal: new AbortController().signal,
}

async function* stream(
  ...results: HeadlessPermissionRequestHookResult<PermissionUpdate>[]
): AsyncGenerator<HeadlessPermissionRequestHookResult<PermissionUpdate>> {
  yield* results
}

describe('headless PermissionRequest Hook resolution', () => {
  test('forwards the complete request and ignores non-actionable results', async () => {
    let received: typeof input | undefined
    const resolver = createHeadlessPermissionRequestResolver({
      executePermissionRequestHooks(request) {
        received = request
        return stream({}, { permissionRequestResult: { behavior: 'ask' } })
      },
      persistPermissionUpdates() {
        throw new Error('unexpected persistence')
      },
      updatePermissionContext() {
        throw new Error('unexpected context update')
      },
      interrupt() {
        throw new Error('unexpected interrupt')
      },
    })

    expect(await resolver(input)).toBeUndefined()
    expect(received).toBe(input)
  })

  test('maps allow and preserves the original input fallback', async () => {
    const resolver = createHeadlessPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream({ permissionRequestResult: { behavior: 'allow' } }),
      persistPermissionUpdates() {},
      updatePermissionContext() {},
      interrupt() {},
    })

    expect(await resolver(input)).toEqual({
      behavior: 'allow',
      updatedInput: input.input,
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
      },
    })
  })

  test('persists and applies allow updates before returning', async () => {
    const order: string[] = []
    const updates = [{ id: 'persisted' }]
    const updatedInput = { command: 'git status' }
    const resolver = createHeadlessPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream({
          permissionRequestResult: {
            behavior: 'allow',
            updatedInput,
            updatedPermissions: updates,
          },
        }),
      persistPermissionUpdates(received) {
        expect(received).toBe(updates)
        order.push('persist')
      },
      updatePermissionContext(context, received) {
        expect(context).toBe(input.toolUseContext)
        expect(received).toBe(updates)
        order.push('update')
      },
      interrupt() {},
    })

    expect(await resolver(input)).toEqual({
      behavior: 'allow',
      updatedInput,
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
      },
    })
    expect(order).toEqual(['persist', 'update'])
  })

  test('maps deny, preserves its fallback, and stops the result stream', async () => {
    const resolver = createHeadlessPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream(
          { permissionRequestResult: { behavior: 'deny' } },
          { permissionRequestResult: { behavior: 'allow' } },
        ),
      persistPermissionUpdates() {},
      updatePermissionContext() {},
      interrupt() {},
    })

    expect(await resolver(input)).toEqual({
      behavior: 'deny',
      message: 'Permission denied by hook',
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
        reason: undefined,
      },
    })
  })

  test('interrupts before returning the preserved deny message', async () => {
    const order: string[] = []
    const resolver = createHeadlessPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream({
          permissionRequestResult: {
            behavior: 'deny',
            interrupt: true,
            message: 'stop now',
          },
        }),
      persistPermissionUpdates() {},
      updatePermissionContext() {},
      interrupt(context, toolName, message) {
        expect(context).toBe(input.toolUseContext)
        expect(toolName).toBe('Bash')
        expect(message).toBe('stop now')
        order.push('interrupt')
      },
    })

    expect(await resolver(input)).toEqual({
      behavior: 'deny',
      message: 'stop now',
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
        reason: 'stop now',
      },
    })
    expect(order).toEqual(['interrupt'])
  })
})
