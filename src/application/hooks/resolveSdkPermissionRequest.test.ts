import { describe, expect, test } from 'bun:test'
import type { SdkPermissionRequestInput } from '../ports/sdkPermissionRequest.js'
import {
  createSdkPermissionRequestResolver,
  type PermissionRequestHookResult,
} from './resolveSdkPermissionRequest.js'

type Context = { id: string }
type PermissionUpdate = { id: string }

const input: SdkPermissionRequestInput<Context, PermissionUpdate> = {
  toolName: 'Bash',
  toolUseID: 'tool-1',
  input: { command: 'pwd' },
  toolUseContext: { id: 'context' },
  permissionMode: 'default',
  suggestions: [{ id: 'suggestion' }],
  signal: new AbortController().signal,
}

async function* stream(
  ...results: PermissionRequestHookResult<PermissionUpdate>[]
): AsyncGenerator<PermissionRequestHookResult<PermissionUpdate>> {
  yield* results
}

describe('SDK PermissionRequest Hook resolution', () => {
  test('forwards the complete request and ignores non-actionable results', async () => {
    let received: typeof input | undefined
    const resolver = createSdkPermissionRequestResolver({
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
    })

    expect(await resolver(input)).toBeUndefined()
    expect(received).toBe(input)
  })

  test('maps allow and preserves the original input fallback', async () => {
    const resolver = createSdkPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream({ permissionRequestResult: { behavior: 'allow' } }),
      persistPermissionUpdates() {},
      updatePermissionContext() {},
    })

    expect(await resolver(input)).toEqual({
      behavior: 'allow',
      updatedInput: input.input,
      userModified: false,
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
    const resolver = createSdkPermissionRequestResolver({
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
    })

    expect(await resolver(input)).toEqual({
      behavior: 'allow',
      updatedInput,
      userModified: false,
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
      },
    })
    expect(order).toEqual(['persist', 'update'])
  })

  test('maps the first deny and preserves its fallback message', async () => {
    const resolver = createSdkPermissionRequestResolver({
      executePermissionRequestHooks: () =>
        stream(
          { permissionRequestResult: { behavior: 'deny' } },
          { permissionRequestResult: { behavior: 'allow' } },
        ),
      persistPermissionUpdates() {},
      updatePermissionContext() {},
    })

    expect(await resolver(input)).toEqual({
      behavior: 'deny',
      message: 'Permission denied by PermissionRequest hook',
      decisionReason: {
        type: 'hook',
        hookName: 'PermissionRequest',
      },
    })
  })
})
