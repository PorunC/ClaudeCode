import React from 'react'
import type {
  WorkspaceTrustConsentUseCases,
  WorkspaceTrustRiskContext,
} from '../../application/permissions/workspaceTrustConsent.js'
import { useExitOnCtrlCDWithKeybindings } from '../../hooks/useExitOnCtrlCDWithKeybindings.js'
import { Box, Link, Text } from '../../ink.js'
import { useKeybinding } from '../../keybindings/useKeybinding.js'
import { Select } from '../../components/CustomSelect/index.js'
import { PermissionDialog } from '../../components/permissions/PermissionDialog.js'

type Props = {
  consent: WorkspaceTrustConsentUseCases
  riskContext: WorkspaceTrustRiskContext
  workspacePath: string
  onDone(): void
}

const confirmationContext = { context: 'Confirmation' } as const
const trustOptions = [
  { label: 'Yes, I trust this folder', value: 'enable_all' },
  { label: 'No, exit', value: 'exit' },
]

export function TrustDialog({
  consent,
  riskContext,
  workspacePath,
  onDone,
}: Props): React.ReactNode {
  React.useEffect(() => {
    consent.recordShown(riskContext)
  }, [consent, riskContext])

  const onChange = React.useCallback(
    (value: 'enable_all' | 'exit') => {
      if (value === 'exit') {
        consent.decline()
        return
      }
      consent.accept(riskContext, onDone)
    },
    [consent, onDone, riskContext],
  )

  const exitState = useExitOnCtrlCDWithKeybindings(consent.decline)
  useKeybinding('confirm:no', consent.cancel, confirmationContext)

  return (
    <PermissionDialog
      color="warning"
      titleColor="warning"
      title="Accessing workspace:"
    >
      <Box flexDirection="column" gap={1} paddingTop={1}>
        <Text bold>{workspacePath}</Text>
        <Text>
          Quick safety check: Is this a project you created or one you
          trust? (Like your own code, a well-known open source project,
          or work from your team). If not, take a moment to review
          what{"'"}s in this folder first.
        </Text>
        <Text>
          Claude Code{"'"}ll be able to read, edit, and execute files
          here.
        </Text>
        <Text dimColor>
          <Link url="https://code.claude.com/docs/en/security">
            Security guide
          </Link>
        </Text>
        <Select
          options={trustOptions}
          onChange={value =>
            onChange(value as 'enable_all' | 'exit')
          }
          onCancel={() => onChange('exit')}
        />
        <Text dimColor>
          {exitState.pending ? (
            <>Press {exitState.keyName} again to exit</>
          ) : (
            <>Enter to confirm · Esc to cancel</>
          )}
        </Text>
      </Box>
    </PermissionDialog>
  )
}
