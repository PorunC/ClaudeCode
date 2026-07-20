import type { ElicitResult } from '@modelcontextprotocol/sdk/types.js'
import {
  createElicitationHookOutputParser,
  type ElicitationSyncHookOutput,
} from '../application/hooks/parseElicitationHookOutput.js'
import {
  hookJSONOutputSchema,
  isAsyncHookJSONOutput,
  isSyncHookJSONOutput,
} from '../types/hooks.js'

export const parseElicitationHookOutput =
  createElicitationHookOutputParser<ElicitResult['content']>({
    parseSyncHookOutput: json => {
      const parsed = hookJSONOutputSchema().parse(JSON.parse(json))
      if (isAsyncHookJSONOutput(parsed)) return undefined
      if (!isSyncHookJSONOutput(parsed)) return undefined
      return parsed as unknown as ElicitationSyncHookOutput<
        ElicitResult['content']
      >
    },
  })
