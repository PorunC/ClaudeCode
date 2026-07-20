import chalk from 'chalk'
import * as React from 'react'
import type { SessionTagUseCase } from '../../application/session/toggleSessionTag.js'
import { Select } from '../../components/CustomSelect/select.js'
import { Dialog } from '../../components/design-system/Dialog.js'
import { COMMON_HELP_ARGS, COMMON_INFO_ARGS } from '../../constants/xml.js'
import { Box, Text } from '../../ink.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'

type PendingTagRemoval = {
  sessionId: string
  tag: string
}

function ConfirmRemoveTag({
  tagName,
  onConfirm,
  onCancel,
}: {
  tagName: string
  onConfirm: () => void
  onCancel: () => void
}): React.ReactNode {
  return (
    <Dialog
      title="Remove tag?"
      subtitle={`Current tag: #${tagName}`}
      onCancel={onCancel}
      color="warning"
    >
      <Box flexDirection="column" gap={1}>
        <Text>This will remove the tag from the current session.</Text>
        <Select<'yes' | 'no'>
          onChange={value =>
            value === 'yes' ? onConfirm() : onCancel()
          }
          options={[
            { label: 'Yes, remove tag', value: 'yes' },
            { label: 'No, keep tag', value: 'no' },
          ]}
        />
      </Box>
    </Dialog>
  )
}

function ToggleTagAndClose({
  tagName,
  onDone,
  tagSession,
}: {
  tagName: string
  onDone: LocalJSXCommandOnDone
  tagSession: SessionTagUseCase
}): React.ReactNode {
  const [pendingRemoval, setPendingRemoval] =
    React.useState<PendingTagRemoval | null>(null)

  React.useEffect(() => {
    void tagSession.toggle(tagName).then(result => {
      switch (result.kind) {
        case 'no-active-session':
          onDone('No active session to tag', { display: 'system' })
          return
        case 'empty-tag':
          onDone('Tag name cannot be empty', { display: 'system' })
          return
        case 'removal-confirmation':
          setPendingRemoval({
            sessionId: result.sessionId,
            tag: result.tag,
          })
          return
        case 'tagged':
          onDone(`Tagged session with ${chalk.cyan(`#${result.tag}`)}`, {
            display: 'system',
          })
      }
    })
  }, [onDone, tagName, tagSession])

  if (!pendingRemoval) return null

  return (
    <ConfirmRemoveTag
      tagName={pendingRemoval.tag}
      onConfirm={async () => {
        await tagSession.confirmRemoval(pendingRemoval.sessionId)
        onDone(`Removed tag ${chalk.cyan(`#${pendingRemoval.tag}`)}`, {
          display: 'system',
        })
      }}
      onCancel={() => {
        tagSession.cancelRemoval()
        onDone(`Kept tag ${chalk.cyan(`#${pendingRemoval.tag}`)}`, {
          display: 'system',
        })
      }}
    />
  )
}

function ShowHelp({
  onDone,
}: {
  onDone: LocalJSXCommandOnDone
}): React.ReactNode {
  React.useEffect(() => {
    onDone(
      `Usage: /tag <tag-name>

Toggle a searchable tag on the current session.
Run the same command again to remove the tag.
Tags are displayed after the branch name in /resume and can be searched with /.

Examples:
  /tag bugfix        # Add tag
  /tag bugfix        # Remove tag (toggle)
  /tag feature-auth
  /tag wip`,
      { display: 'system' },
    )
  }, [onDone])

  return null
}

/** Parse `/tag` help arguments and render the tag mutation interaction. */
export async function runTagCommand(
  tagSession: SessionTagUseCase,
  onDone: LocalJSXCommandOnDone,
  args?: string,
): Promise<React.ReactNode> {
  const normalizedArgs = args?.trim() || ''
  if (
    COMMON_INFO_ARGS.includes(normalizedArgs) ||
    COMMON_HELP_ARGS.includes(normalizedArgs) ||
    !normalizedArgs
  ) {
    return <ShowHelp onDone={onDone} />
  }

  return (
    <ToggleTagAndClose
      tagName={normalizedArgs}
      onDone={onDone}
      tagSession={tagSession}
    />
  )
}
