import { feature } from 'bun:bundle'
import { createMemoryFolderOptionsUseCase } from '../application/memory/buildMemoryFolderOptions.js'
import {
  getAutoMemPath,
  isAutoMemoryEnabled,
} from '../memdir/paths.js'
import { getAgentMemoryDir } from '../tools/AgentTool/agentMemory.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const teamMemPaths = feature('TEAMMEM')
  ? (require('../memdir/teamMemPaths.js') as typeof import('../memdir/teamMemPaths.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

/** Production composition for gated `/memory` folder entries. */
export const memoryFolderOptions = createMemoryFolderOptionsUseCase({
  isAutoMemoryEnabled,
  getAutoMemoryPath: getAutoMemPath,
  isTeamMemoryEnabled: () => {
    if (!feature('TEAMMEM')) return false
    return teamMemPaths!.isTeamMemoryEnabled()
  },
  getTeamMemoryPath: () => teamMemPaths!.getTeamMemPath(),
  getAgentMemoryPath: getAgentMemoryDir,
})
