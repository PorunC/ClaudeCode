import * as React from 'react'
import { addDirWorkspaceDirectoryUseCase } from '../../../bootstrap/workspaceDirectory.js'
import {
  AddWorkspaceDirectory as WorkspaceDirectoryPresentation,
  type AddWorkspaceDirectoryProps,
} from '../../../presentation/permissions/AddWorkspaceDirectory.js'

type Props = Omit<AddWorkspaceDirectoryProps, 'workspaceDirectory'>

/** Historical component facade with the production validation/completion binding. */
export function AddWorkspaceDirectory(props: Props): React.ReactNode {
  return (
    <WorkspaceDirectoryPresentation
      {...props}
      workspaceDirectory={addDirWorkspaceDirectoryUseCase}
    />
  )
}
