import { configureAgentTeamToolProvider } from '../tools.js'

/** Install the lazy production implementations for the paired agent-team tools. */
export function configureAgentTeamTools(): void {
  configureAgentTeamToolProvider(() => [
    require('../tools/TeamCreateTool/TeamCreateTool.js').TeamCreateTool,
    require('../tools/TeamDeleteTool/TeamDeleteTool.js').TeamDeleteTool,
  ])
}
