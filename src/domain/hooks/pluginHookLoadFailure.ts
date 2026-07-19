export function getPluginHookLoadErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function createSessionPluginHookLoadError(
  source: string,
  error: unknown,
): Error {
  const enhancedError = new Error(
    `Failed to load plugin hooks during ${source}: ${getPluginHookLoadErrorMessage(error)}`,
  )
  if (error instanceof Error && error.stack) {
    enhancedError.stack = error.stack
  }
  return enhancedError
}

export function getPluginHookLoadGuidance(errorMessage: string): string {
  if (
    errorMessage.includes('Failed to clone') ||
    errorMessage.includes('network') ||
    errorMessage.includes('ETIMEDOUT') ||
    errorMessage.includes('ENOTFOUND')
  ) {
    return 'This appears to be a network issue. Check your internet connection and try again.'
  }

  if (
    errorMessage.includes('Permission denied') ||
    errorMessage.includes('EACCES') ||
    errorMessage.includes('EPERM')
  ) {
    return 'This appears to be a permissions issue. Check file permissions on ~/.claude/plugins/'
  }

  if (
    errorMessage.includes('Invalid') ||
    errorMessage.includes('parse') ||
    errorMessage.includes('JSON') ||
    errorMessage.includes('schema')
  ) {
    return 'This appears to be a configuration issue. Check your plugin settings in .claude/settings.json'
  }

  return 'Please fix the plugin configuration or remove problematic plugins from your settings.'
}
