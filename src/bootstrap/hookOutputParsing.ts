import { createHookOutputParser } from '../application/hooks/hookOutputParsing.js'
import type { HookJSONOutput } from '../entrypoints/agentSdkTypes.js'
import { hookJSONOutputSchema } from '../types/hooks.js'
import { logForDebugging } from '../utils/debug.js'
import { jsonParse, jsonStringify } from '../utils/slowOperations.js'

const parser = createHookOutputParser<HookJSONOutput>({
  parseJson: jsonParse,
  stringifyPrettyJson: value => jsonStringify(value, null, 2),
  validateJson: value => {
    const validation = hookJSONOutputSchema().safeParse(value)
    return validation.success
      ? { success: true, data: validation.data }
      : {
          success: false,
          issues: validation.error.issues.map(issue => ({
            path: issue.path,
            message: issue.message,
          })),
        }
  },
  logDebug: logForDebugging,
})

export const parseHookOutput = parser.parseHookOutput
export const parseHttpHookOutput = parser.parseHttpHookOutput
