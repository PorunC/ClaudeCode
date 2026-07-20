import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { Message } from '../types/message.js'
import {
  configureTeleportMessageDeserializer,
  processMessagesForTeleportResume,
} from './teleport.js'

describe('teleport conversation recovery composition', () => {
  test('requires the message deserializer to be composed', () => {
    expect(() => processMessagesForTeleportResume([], null)).toThrow(
      'Teleport recovery runtime was not configured',
    )
  })

  test('uses the injected deserializer before appending teleport notices', () => {
    const input = [{} as Message]
    const recovered = { type: 'recovered' } as unknown as Message
    let received: Message[] | undefined
    configureTeleportMessageDeserializer(messages => {
      received = messages
      return [recovered]
    })

    const result = processMessagesForTeleportResume(input, null)

    expect(received).toBe(input)
    expect(result[0]).toBe(recovered)
    expect(result[1]).toMatchObject({
      type: 'user',
      isMeta: true,
    })
    expect(result[2]).toMatchObject({
      type: 'system',
      content: 'Session resumed',
      level: 'suggestion',
    })
  })

  test('lets main own production recovery composition', () => {
    const teleportSource = readFileSync(
      new URL('./teleport.ts', import.meta.url),
      'utf8',
    )
    const teleportImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      teleportSource,
    )
    expect(
      teleportImports.some(
        imported =>
          imported.kind === 'import-statement' &&
          imported.path === './conversationRecovery.js',
      ),
    ).toBe(false)
    expect(teleportSource).toContain(
      "from '../application/teleport/resume.js'",
    )
    expect(teleportSource).toContain(
      "throw new Error('Teleport recovery runtime was not configured')",
    )

    const recoverySource = readFileSync(
      new URL('./conversationRecovery.ts', import.meta.url),
      'utf8',
    )
    expect(recoverySource).toContain(
      "export type { TeleportRemoteResponse } from '../application/teleport/resume.js'",
    )

    const mainSource = readFileSync(
      new URL('../main.tsx', import.meta.url),
      'utf8',
    )
    expect(mainSource).toContain(
      'configureTeleportMessageDeserializer(deserializeMessages)',
    )
  })
})
