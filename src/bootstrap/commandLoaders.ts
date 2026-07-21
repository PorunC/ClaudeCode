import React from 'react'
import {
  configureAgentsCommandLoader,
} from '../commands/agents/index.js'
import { configureTasksCommandLoader } from '../commands/tasks/index.js'
import { configureClearCommandLoader } from '../commands/clear/index.js'
import {
  configurePermissionsCommandLoader,
} from '../commands/permissions/index.js'
import { configureMcpCommandLoader } from '../commands/mcp/index.js'
import { configurePluginCommandLoader } from '../commands/plugin/index.js'
import { configureDoctorCommandLoader } from '../commands/doctor/index.js'
import { configureHelpCommandLoader } from '../commands/help/index.js'
import {
  configureReloadPluginsCommandLoader,
} from '../commands/reload-plugins/index.js'
import { configureResumeCommandLoader } from '../commands/resume/index.js'
import {
  configureExtraUsageCommandLoader,
} from '../commands/extra-usage/index.js'
import { configureExportCommandLoader } from '../commands/export/index.js'
import { configureExitCommandLoader } from '../commands/exit/index.js'

type GetTools = typeof import('../tools.js').getTools

/** Compose all lazy command implementations without loading their UI modules. */
export function configureCommandLoaders(getTools: GetTools): void {
  configureAgentsCommandLoader(async () => {
    const { createAgentsCommandCall } =
      await import('../commands/agents/agents.js')
    return { call: createAgentsCommandCall(getTools) }
  })
  configureTasksCommandLoader(() => import('../commands/tasks/tasks.js'))
  configureClearCommandLoader(() => import('../commands/clear/clear.js'))
  configurePermissionsCommandLoader(() => import('../commands/permissions/permissions.js'))
  configureMcpCommandLoader(() => import('../commands/mcp/mcp.js'))
  configurePluginCommandLoader(() => import('../commands/plugin/plugin.js'))
  configureDoctorCommandLoader(() => import('../commands/doctor/doctor.js'))
  configureHelpCommandLoader(() => import('../commands/help/help.js'))
  configureReloadPluginsCommandLoader(() => import('../commands/reload-plugins/reload-plugins.js'))
  configureResumeCommandLoader(() => import('../commands/resume/resume.js'))
  configureExportCommandLoader(() => import('../commands/export/export.js'))
  configureExitCommandLoader(() => import('./sessionExit.js'))
  configureExtraUsageCommandLoader(async () => {
    const [command, core, login] = await Promise.all([
      import('../commands/extra-usage/extra-usage.js'),
      import('../commands/extra-usage/extra-usage-core.js'),
      import('../commands/login/login.js'),
    ])
    return {
      call: command.createExtraUsageCommandCall({
        runExtraUsage: core.runExtraUsage,
        renderLogin: props => React.createElement(login.Login, props),
      }),
    }
  })
}
