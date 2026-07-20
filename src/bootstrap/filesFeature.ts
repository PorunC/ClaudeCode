/** Internal-only availability gate for the restored `/files` command. */
export function isFilesCommandEnabled(
  environment: { USER_TYPE?: string } = process.env,
): boolean {
  return environment.USER_TYPE === 'ant'
}
