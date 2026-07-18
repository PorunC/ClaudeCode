import React, { useCallback, useEffect, useState } from 'react'
import type { TeleportLocalErrorType } from '../../application/teleport/prerequisites.js'
import type { Root } from '../../ink.js'
import { Box, Text } from '../../ink.js'
import { KeybindingSetup } from '../../keybindings/KeybindingProviderSetup.js'
import { AppStateProvider } from '../../state/AppState.js'
import { ConsoleOAuthFlow } from '../../components/ConsoleOAuthFlow.js'
import { Select } from '../../components/CustomSelect/index.js'
import { Dialog } from '../../components/design-system/Dialog.js'
import { TeleportStash } from '../../components/TeleportStash.js'

export type DetectTeleportErrors = () => Promise<
  ReadonlySet<TeleportLocalErrorType>
>

export type TeleportErrorProps = {
  detectErrors: DetectTeleportErrors
  errorsToIgnore?: ReadonlySet<TeleportLocalErrorType>
  onCancel(): void
  onComplete(): void
}

const EMPTY_ERRORS_TO_IGNORE: ReadonlySet<TeleportLocalErrorType> = new Set()

/** Render and resolve the currently blocking teleport prerequisite. */
export function TeleportError({
  detectErrors,
  errorsToIgnore = EMPTY_ERRORS_TO_IGNORE,
  onCancel,
  onComplete,
}: TeleportErrorProps): React.ReactNode {
  const [currentError, setCurrentError] =
    useState<TeleportLocalErrorType | null>(null)
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  const checkErrors = useCallback(async () => {
    const currentErrors = await detectErrors()
    const filteredErrors = new Set(
      Array.from(currentErrors).filter(error => !errorsToIgnore.has(error)),
    )

    if (filteredErrors.size === 0) {
      onComplete()
      return
    }

    if (filteredErrors.has('needsLogin')) {
      setCurrentError('needsLogin')
    } else if (filteredErrors.has('needsGitStash')) {
      setCurrentError('needsGitStash')
    }
  }, [detectErrors, errorsToIgnore, onComplete])

  useEffect(() => {
    void checkErrors()
  }, [checkErrors])

  const handleLoginComplete = useCallback(() => {
    setIsLoggingIn(false)
    void checkErrors()
  }, [checkErrors])

  const handleLoginWithClaudeAI = useCallback(() => {
    setIsLoggingIn(true)
  }, [])

  const handleLoginDialogSelect = useCallback(
    (value: string) => {
      if (value === 'login') {
        handleLoginWithClaudeAI()
      } else {
        onCancel()
      }
    },
    [handleLoginWithClaudeAI, onCancel],
  )

  const handleStashComplete = useCallback(() => {
    void checkErrors()
  }, [checkErrors])

  if (!currentError) return null

  switch (currentError) {
    case 'needsGitStash':
      return (
        <TeleportStash
          onStashAndContinue={handleStashComplete}
          onCancel={onCancel}
        />
      )
    case 'needsLogin':
      if (isLoggingIn) {
        return (
          <ConsoleOAuthFlow
            onDone={handleLoginComplete}
            mode="login"
            forceLoginMethod="claudeai"
          />
        )
      }
      return (
        <Dialog title="Log in to Claude" onCancel={onCancel}>
          <Box flexDirection="column">
            <Text dimColor>Teleport requires a Claude.ai account.</Text>
            <Text dimColor>
              Your Claude Pro/Max subscription will be used by Claude Code.
            </Text>
          </Box>
          <Select
            options={[
              { label: 'Login with Claude account', value: 'login' },
              { label: 'Exit', value: 'exit' },
            ]}
            onChange={handleLoginDialogSelect}
          />
        </Dialog>
      )
  }
}

export type TeleportPrerequisitePresentationDependencies = {
  detectErrors: DetectTeleportErrors
  onCancel(): void
}

/** Present the blocking prerequisite dialog in the existing Ink root. */
export function presentTeleportPrerequisiteErrors(
  root: Root,
  dependencies: TeleportPrerequisitePresentationDependencies,
  errorsToIgnore: ReadonlySet<TeleportLocalErrorType>,
): Promise<void> {
  return new Promise(resolve => {
    root.render(
      <AppStateProvider>
        <KeybindingSetup>
          <TeleportError
            detectErrors={dependencies.detectErrors}
            errorsToIgnore={errorsToIgnore}
            onCancel={dependencies.onCancel}
            onComplete={resolve}
          />
        </KeybindingSetup>
      </AppStateProvider>,
    )
  })
}
