import { feature } from 'bun:bundle'
import { copyFile, mkdir, readFile, stat, symlink } from 'fs/promises'
import ignore from 'ignore'
import { dirname, join } from 'path'
import { logForDebugging } from '../../utils/debug.js'
import { errorMessage, getErrnoCode } from '../../utils/errors.js'
import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import { parseGitConfigValue } from '../../utils/git/gitConfigParser.js'
import {
  getCommonDir,
  resolveGitDir,
} from '../../utils/git/gitFilesystem.js'
import { gitExe } from '../../utils/git.js'
import { containsPathTraversal } from '../../utils/path.js'
import {
  getInitialSettings,
  getRelativeSettingsFilePathForSource,
} from '../../utils/settings/settings.js'

async function symlinkDirectories(
  repoRootPath: string,
  worktreePath: string,
  dirsToSymlink: string[],
): Promise<void> {
  for (const dir of dirsToSymlink) {
    if (containsPathTraversal(dir)) {
      logForDebugging(
        `Skipping symlink for "${dir}": path traversal detected`,
        { level: 'warn' },
      )
      continue
    }

    const sourcePath = join(repoRootPath, dir)
    const destPath = join(worktreePath, dir)

    try {
      await symlink(sourcePath, destPath, 'dir')
      logForDebugging(
        `Symlinked ${dir} from main repository to worktree to avoid disk bloat`,
      )
    } catch (error) {
      const code = getErrnoCode(error)
      if (code !== 'ENOENT' && code !== 'EEXIST') {
        logForDebugging(
          `Failed to symlink ${dir} (${code ?? 'unknown'}): ${errorMessage(error)}`,
          { level: 'warn' },
        )
      }
    }
  }
}

/** Copy gitignored files selected by the repository's .worktreeinclude. */
export async function copyWorktreeIncludeFiles(
  repoRoot: string,
  worktreePath: string,
): Promise<string[]> {
  let includeContent: string
  try {
    includeContent = await readFile(join(repoRoot, '.worktreeinclude'), 'utf-8')
  } catch {
    return []
  }

  const patterns = includeContent
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.startsWith('#'))
  if (patterns.length === 0) {
    return []
  }

  // --directory collapses large fully ignored trees such as node_modules,
  // avoiding a full walk when only a few include patterns are relevant.
  const gitignored = await execFileNoThrowWithCwd(
    gitExe(),
    ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory'],
    { cwd: repoRoot },
  )
  if (gitignored.code !== 0 || !gitignored.stdout.trim()) {
    return []
  }

  const entries = gitignored.stdout.trim().split('\n').filter(Boolean)
  const matcher = ignore().add(includeContent)
  const collapsedDirs = entries.filter(entry => entry.endsWith('/'))
  const files = entries.filter(
    entry => !entry.endsWith('/') && matcher.ignores(entry),
  )

  // Expand only collapsed directories explicitly addressed by a pattern or
  // by an anchored glob's literal prefix.
  const dirsToExpand = collapsedDirs.filter(dir => {
    if (
      patterns.some(pattern => {
        const normalized = pattern.startsWith('/')
          ? pattern.slice(1)
          : pattern
        if (normalized.startsWith(dir)) return true
        const globIndex = normalized.search(/[*?[]/)
        if (globIndex > 0) {
          const literalPrefix = normalized.slice(0, globIndex)
          if (dir.startsWith(literalPrefix)) return true
        }
        return false
      })
    ) {
      return true
    }
    if (matcher.ignores(dir.slice(0, -1))) return true
    return false
  })

  if (dirsToExpand.length > 0) {
    const expanded = await execFileNoThrowWithCwd(
      gitExe(),
      [
        'ls-files',
        '--others',
        '--ignored',
        '--exclude-standard',
        '--',
        ...dirsToExpand,
      ],
      { cwd: repoRoot },
    )
    if (expanded.code === 0 && expanded.stdout.trim()) {
      for (const file of expanded.stdout.trim().split('\n').filter(Boolean)) {
        if (matcher.ignores(file)) {
          files.push(file)
        }
      }
    }
  }

  const copied: string[] = []
  for (const relativePath of files) {
    const sourcePath = join(repoRoot, relativePath)
    const destinationPath = join(worktreePath, relativePath)
    try {
      await mkdir(dirname(destinationPath), { recursive: true })
      await copyFile(sourcePath, destinationPath)
      copied.push(relativePath)
    } catch (error: unknown) {
      logForDebugging(
        `Failed to copy ${relativePath} to worktree: ${(error as Error).message}`,
        { level: 'warn' },
      )
    }
  }

  if (copied.length > 0) {
    logForDebugging(
      `Copied ${copied.length} files from .worktreeinclude: ${copied.join(', ')}`,
    )
  }

  return copied
}

/** Apply repository-local settings, hooks, links, and includes after creation. */
export async function performWorktreePostCreationSetup(
  repoRoot: string,
  worktreePath: string,
): Promise<void> {
  const localSettingsRelativePath =
    getRelativeSettingsFilePathForSource('localSettings')
  const sourceSettingsLocal = join(repoRoot, localSettingsRelativePath)
  try {
    const destinationSettingsLocal = join(
      worktreePath,
      localSettingsRelativePath,
    )
    await mkdir(dirname(destinationSettingsLocal), { recursive: true })
    await copyFile(sourceSettingsLocal, destinationSettingsLocal)
    logForDebugging(
      `Copied settings.local.json to worktree: ${destinationSettingsLocal}`,
    )
  } catch (error: unknown) {
    const code = getErrnoCode(error)
    if (code !== 'ENOENT') {
      logForDebugging(
        `Failed to copy settings.local.json: ${(error as Error).message}`,
        { level: 'warn' },
      )
    }
  }

  const huskyPath = join(repoRoot, '.husky')
  const gitHooksPath = join(repoRoot, '.git', 'hooks')
  let hooksPath: string | null = null
  for (const candidatePath of [huskyPath, gitHooksPath]) {
    try {
      const candidate = await stat(candidatePath)
      if (candidate.isDirectory()) {
        hooksPath = candidatePath
        break
      }
    } catch {
      // Path does not exist or cannot be accessed.
    }
  }

  if (hooksPath) {
    // core.hooksPath is stored in the shared repository config. Avoid a
    // subprocess once it already points at the selected main-repo hook path.
    const gitDir = await resolveGitDir(repoRoot)
    const configDir = gitDir ? ((await getCommonDir(gitDir)) ?? gitDir) : null
    const existing = configDir
      ? await parseGitConfigValue(configDir, 'core', null, 'hooksPath')
      : null
    if (existing !== hooksPath) {
      const { code: configCode, stderr: configError } =
        await execFileNoThrowWithCwd(
          gitExe(),
          ['config', 'core.hooksPath', hooksPath],
          { cwd: worktreePath },
        )
      if (configCode === 0) {
        logForDebugging(
          `Configured worktree to use hooks from main repository: ${hooksPath}`,
        )
      } else {
        logForDebugging(`Failed to configure hooks path: ${configError}`, {
          level: 'error',
        })
      }
    }
  }

  const dirsToSymlink =
    getInitialSettings().worktree?.symlinkDirectories ?? []
  if (dirsToSymlink.length > 0) {
    await symlinkDirectories(repoRoot, worktreePath, dirsToSymlink)
  }

  await copyWorktreeIncludeFiles(repoRoot, worktreePath)

  if (feature('COMMIT_ATTRIBUTION')) {
    // Husky may later reset the shared hooksPath to a relative value, so also
    // install the attribution hook into the worktree-local .husky directory.
    const worktreeHooksDir =
      hooksPath === huskyPath ? join(worktreePath, '.husky') : undefined
    void import('../../utils/postCommitAttribution.js')
      .then(module =>
        module
          .installPrepareCommitMsgHook(worktreePath, worktreeHooksDir)
          .catch(error => {
            logForDebugging(
              `Failed to install attribution hook in worktree: ${error}`,
            )
          }),
      )
      .catch(error => {
        logForDebugging(`Failed to load postCommitAttribution module: ${error}`)
      })
  }
}
