import type {
  PlayThinkbackUseCase,
  ThinkbackPlayResult,
} from '../../application/thinkback/playThinkback.js'
import type { LocalCommandCall } from '../../types/command.js'

export function formatThinkbackPlayResult(result: ThinkbackPlayResult): string {
  switch (result.kind) {
    case 'not-installed':
      return 'Thinkback plugin not installed. Run /think-back first to install it.'
    case 'path-missing':
      return 'Thinkback plugin installation path not found.'
    case 'played':
      return result.message
  }
}

/** Invoke the thinkback player and adapt its semantic result to CLI text. */
export function createThinkbackPlayCommandCall(
  playThinkback: PlayThinkbackUseCase,
): LocalCommandCall {
  return async () => ({
    type: 'text',
    value: formatThinkbackPlayResult(await playThinkback()),
  })
}
