import { useEffect, useState } from 'react'
import {
  type ClaudeAILimits,
  getCurrentClaudeAiLimits,
  subscribeClaudeAiLimits,
} from '../../application/rateLimits/state.js'

export function useClaudeAiLimits(): ClaudeAILimits {
  const [limits, setLimits] = useState<ClaudeAILimits>({
    ...getCurrentClaudeAiLimits(),
  })

  useEffect(() => {
    const listener = (newLimits: ClaudeAILimits) => {
      setLimits({ ...newLimits })
    }
    return subscribeClaudeAiLimits(listener)
  }, [])

  return limits
}
