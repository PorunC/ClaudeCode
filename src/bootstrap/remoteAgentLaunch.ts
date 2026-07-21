import {
  launchRemoteAgent,
  type RemoteAgentLauncher,
} from '../application/agents/launchRemoteAgent.js'
import type { TaskContext } from '../Task.js'
import {
  checkRemoteAgentEligibility,
  formatPreconditionError,
  getRemoteTaskSessionUrl,
  registerRemoteAgentTask,
} from '../tasks/RemoteAgentTask/RemoteAgentTask.js'
import { getTaskOutputPath } from '../utils/task/diskOutput.js'
import { teleportToRemote } from '../utils/teleport.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'

/** Compose the ant-only remote Agent launch workflow. */
export const remoteAgentLauncher:
  | RemoteAgentLauncher<TaskContext>
  | undefined =
  "external" === 'ant'
    ? input =>
        launchRemoteAgent(
          {
            checkEligibility: checkRemoteAgentEligibility,
            formatPreconditionError,
            createSession: teleportToRemote,
            registerTask: registerRemoteAgentTask,
            getSessionUrl: getRemoteTaskSessionUrl,
            getOutputPath: getTaskOutputPath,
            logLaunch: agentType =>
              logEvent('tengu_agent_tool_remote_launched', {
                agent_type:
                  agentType as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
              }),
          },
          input,
        )
    : undefined
