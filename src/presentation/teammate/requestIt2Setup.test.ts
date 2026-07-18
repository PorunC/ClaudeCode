import { describe, expect, test } from 'bun:test'
import React from 'react'
import type { SetToolJSXFn } from '../../Tool.js'
import { It2SetupPrompt } from '../../utils/swarm/It2SetupPrompt.js'
import { createIt2SetupRequester } from './requestIt2Setup.js'

describe('iTerm2 teammate setup presentation', () => {
  test('renders the prompt, returns its decision, and clears it', async () => {
    const updates: Parameters<SetToolJSXFn>[0][] = []
    const requestSetup = createIt2SetupRequester(update => updates.push(update))

    const decisionPromise = requestSetup(true)
    const prompt = updates[0]

    expect(prompt).not.toBeNull()
    if (!prompt) throw new Error('expected setup prompt')
    expect(prompt.shouldHidePromptInput).toBe(true)
    expect(React.isValidElement(prompt.jsx)).toBe(true)
    if (!React.isValidElement(prompt.jsx)) {
      throw new Error('expected setup prompt element')
    }
    expect(prompt.jsx.type).toBe(It2SetupPrompt)
    expect(prompt.jsx.props.tmuxAvailable).toBe(true)

    prompt.jsx.props.onDone('use-tmux')

    expect(await decisionPromise).toBe('use-tmux')
    expect(updates).toEqual([prompt, null])
  })

  test('keeps legacy pure exports connected to the core owner', async () => {
    const [legacy, core] = await Promise.all([
      import('../../tools/shared/spawnMultiAgent.js'),
      import('../../tools/shared/spawnMultiAgentCore.js'),
    ])

    expect(legacy.resolveTeammateModel).toBe(core.resolveTeammateModel)
    expect(legacy.generateUniqueTeammateName).toBe(
      core.generateUniqueTeammateName,
    )
  })
})
