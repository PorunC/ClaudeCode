import { expect, test } from 'bun:test'
import { createRenameSessionUseCase } from './sessionNaming.js'

test('session naming composition forwards runtime adapters to the application flow', async () => {
  const useCase = createRenameSessionUseCase({
    isTeammate: () => true,
    generateName: async () => {
      throw new Error('teammates must not generate names')
    },
    getPersistenceTarget: () => {
      throw new Error('teammates must not resolve persistence')
    },
    persistCustomTitle: async () => {},
    persistAgentName: async () => {},
    startBridgeTitleSync: () => {},
  })

  await expect(
    useCase({
      requestedName: 'name',
      messages: [],
      signal: new AbortController().signal,
      getBridgeSessionId: () => undefined,
    }),
  ).resolves.toEqual({ kind: 'forbidden-for-teammate' })
})
