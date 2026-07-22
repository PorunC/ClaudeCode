import { expect, test } from 'bun:test'
import type { ReplBridgeHandle } from '../../bridge/replBridge.js'
import type { SDKMessage } from '../../entrypoints/agentSdkTypes.js'
import { sendRemoteControlSystemInitMessage } from './remoteControlSystemInit.js'

test('remote control system/init Infrastructure sends one SDK message', () => {
  const written: SDKMessage[][] = []
  const handle = {
    writeSdkMessages(messages: SDKMessage[]) {
      written.push(messages)
    },
  } as ReplBridgeHandle
  const message = { type: 'system', subtype: 'init' } as SDKMessage

  sendRemoteControlSystemInitMessage(handle, message)

  expect(written).toEqual([[message]])
})

test('remote control system/init Infrastructure owns SDK construction and transport', async () => {
  const source = await Bun.file(
    new URL('./remoteControlSystemInit.ts', import.meta.url),
  ).text()

  expect(source).toContain('buildSystemInitMessage')
  expect(source).toContain('writeSdkMessages')
  expect(source).not.toContain('getFeatureValue')
  expect(source).not.toContain('getSlashCommandToolSkills')
  expect(source).not.toContain('react')
})
