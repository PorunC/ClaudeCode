import {
  createInvalidConfigRecoveryUseCase,
  type InvalidConfigRecoveryDecision,
  type InvalidConfigRecoveryLifecycle,
} from '../application/config/recoverInvalidConfig.js'
import { resetInvalidConfigFile } from '../infrastructure/config/resetInvalidConfig.js'
import {
  showInvalidConfigRecoveryPrompt,
  type InvalidConfigRecoveryPromptProps,
} from '../presentation/config/InvalidConfigDialog.js'

export type InvalidConfigError = Readonly<{
  filePath: string
  message: string
  defaultConfig: unknown
}>

export type InvalidConfigDialogDependencies = Readonly<{
  prompt(props: InvalidConfigRecoveryPromptProps): Promise<void>
  resetConfig(filePath: string, defaultConfig: unknown): void
  exit(code: 0 | 1): void
}>

/** Compose the recovery workflow while keeping the legacy dialog entry stable. */
export function createShowInvalidConfigDialog(
  dependencies: InvalidConfigDialogDependencies,
): (input: { error: InvalidConfigError }) => Promise<void> {
  const recover = createInvalidConfigRecoveryUseCase(dependencies)

  return ({ error }) =>
    dependencies.prompt({
      filePath: error.filePath,
      errorDescription: error.message,
      onDecision: (
        decision: InvalidConfigRecoveryDecision,
        lifecycle: InvalidConfigRecoveryLifecycle,
      ) =>
        recover(
          {
            filePath: error.filePath,
            defaultConfig: error.defaultConfig,
          },
          decision,
          lifecycle,
        ),
    })
}

export const showInvalidConfigDialog = createShowInvalidConfigDialog({
  prompt: showInvalidConfigRecoveryPrompt,
  resetConfig: resetInvalidConfigFile,
  exit: code => process.exit(code),
})
