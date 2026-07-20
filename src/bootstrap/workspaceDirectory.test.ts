import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import {
  addDirHelpMessage,
  validateDirectoryForWorkspace,
} from '../commands/add-dir/validation.js'
import * as compatibilityCompletion from '../utils/suggestions/directoryCompletion.js'
import * as infrastructureCompletion from '../infrastructure/filesystem/directoryCompletion.js'
import { formatAddDirectoryResult } from '../presentation/permissions/workspaceDirectoryMessages.js'
import type { ToolPermissionContext } from '../Tool.js'

const commandFacadePath = new URL(
  '../commands/add-dir/add-dir.tsx',
  import.meta.url,
)
const validationFacadePath = new URL(
  '../commands/add-dir/validation.ts',
  import.meta.url,
)
const componentFacadePath = new URL(
  '../components/permissions/rules/AddWorkspaceDirectory.tsx',
  import.meta.url,
)
const presentationComponentPath = new URL(
  '../presentation/permissions/AddWorkspaceDirectory.tsx',
  import.meta.url,
)
const permissionListPath = new URL(
  '../components/permissions/rules/PermissionRuleList.tsx',
  import.meta.url,
)
const permissionsCommandPath = new URL(
  '../commands/permissions/permissions.tsx',
  import.meta.url,
)

test('workspace directory composition preserves facades and owns IO bindings', async () => {
  expect(compatibilityCompletion.getDirectoryCompletions).toBe(
    infrastructureCompletion.getDirectoryCompletions,
  )
  expect(compatibilityCompletion.getPathCompletions).toBe(
    infrastructureCompletion.getPathCompletions,
  )
  expect(addDirHelpMessage).toBe(formatAddDirectoryResult)
  await expect(
    validateDirectoryForWorkspace('', {
      additionalWorkingDirectories: new Map(),
    } as unknown as ToolPermissionContext),
  ).resolves.toEqual({ resultType: 'emptyPath' })

  const commandFacade = readFileSync(commandFacadePath, 'utf8')
  const validationFacade = readFileSync(validationFacadePath, 'utf8')
  const componentFacade = readFileSync(componentFacadePath, 'utf8')
  const presentationComponent = readFileSync(
    presentationComponentPath,
    'utf8',
  )
  const permissionList = readFileSync(permissionListPath, 'utf8')
  const permissionsCommand = readFileSync(permissionsCommandPath, 'utf8')

  expect(commandFacade).toContain('/bootstrap/workspaceDirectory.js')
  expect(commandFacade).toContain('/presentation/commands/addDir.js')
  expect(commandFacade).not.toContain('SandboxManager')
  expect(commandFacade).not.toContain('persistPermissionUpdate')

  expect(validationFacade).toContain('/bootstrap/workspaceDirectory.js')
  expect(validationFacade).toContain(
    '/presentation/permissions/workspaceDirectoryMessages.js',
  )
  expect(validationFacade).not.toContain("from 'fs")
  expect(validationFacade).not.toContain("from 'chalk'")

  expect(componentFacade).toContain('/bootstrap/workspaceDirectory.js')
  expect(componentFacade).toContain(
    '/presentation/permissions/AddWorkspaceDirectory.js',
  )
  expect(presentationComponent).toContain('workspaceDirectory.complete')
  expect(presentationComponent).toContain('workspaceDirectory.validate')
  expect(presentationComponent).not.toContain('getDirectoryCompletions')
  expect(presentationComponent).not.toContain('validateDirectoryForWorkspace')

  expect(permissionList).toContain('workspaceDirectory.add')
  expect(permissionList).not.toContain('applyPermissionUpdate')
  expect(permissionList).not.toContain('persistPermissionUpdate')
  expect(permissionsCommand).toContain(
    'permissionsWorkspaceDirectoryUseCase',
  )
  expect(permissionsCommand).toContain(
    'workspaceDirectory={permissionsWorkspaceDirectoryUseCase}',
  )
})
