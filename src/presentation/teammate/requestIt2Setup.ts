import React from 'react'
import type {
  It2SetupDecision,
  RequestIt2Setup,
} from '../../application/ports/teammateSetup.js'
import type { SetToolJSXFn } from '../../Tool.js'
import { It2SetupPrompt } from '../../utils/swarm/It2SetupPrompt.js'

export function createIt2SetupRequester(
  setToolJSX: SetToolJSXFn,
): RequestIt2Setup {
  return async tmuxAvailable => {
    const decision = await new Promise<It2SetupDecision>(resolve => {
      setToolJSX({
        jsx: React.createElement(It2SetupPrompt, {
          onDone: resolve,
          tmuxAvailable,
        }),
        shouldHidePromptInput: true,
      })
    })

    setToolJSX(null)
    return decision
  }
}
