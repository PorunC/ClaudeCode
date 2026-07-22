import { constants as fsConstants } from 'fs'
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  rm,
} from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type { RemoteSessionCopyResult } from '../../application/insights/collectRemoteSessions.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { jsonParse } from '../../utils/slowOperations.js'

type DirectoryEntry = {
  name: string
  isDirectory(): boolean
}

type ProcessResult = {
  stdout: string
  code: number
}

export type HomespaceSessionSourceSystem = Readonly<{
  runFile(
    file: string,
    args: string[],
    timeoutMilliseconds: number,
  ): Promise<ProcessResult>
  createTemporaryDirectory(prefix: string): Promise<string>
  getTemporaryDirectory(): string
  readDirectory(path: string): Promise<DirectoryEntry[]>
  makeDirectory(path: string): Promise<void>
  copyFileExclusively(source: string, destination: string): Promise<void>
  removeDirectory(path: string): Promise<void>
}>

export type HomespaceSessionSource = Readonly<{
  listRunningHosts(): Promise<string[]>
  countSessions(host: string): Promise<number>
  copySessions(
    host: string,
    destinationDirectory: string,
  ): Promise<RemoteSessionCopyResult>
}>

const productionSystem: HomespaceSessionSourceSystem = {
  runFile: (file, args, timeout) =>
    execFileNoThrow(file, args, { timeout }),
  createTemporaryDirectory: mkdtemp,
  getTemporaryDirectory: tmpdir,
  readDirectory: path => readdir(path, { withFileTypes: true }),
  makeDirectory: async path => {
    await mkdir(path, { recursive: true })
  },
  copyFileExclusively: async (source, destination) => {
    await copyFile(source, destination, fsConstants.COPYFILE_EXCL)
  },
  removeDirectory: async path => {
    await rm(path, { recursive: true, force: true })
  },
}

export function createHomespaceSessionSource(
  system: HomespaceSessionSourceSystem = productionSystem,
): HomespaceSessionSource {
  async function listRunningHosts(): Promise<string[]> {
    const { stdout, code } = await system.runFile(
      'coder',
      ['list', '-o', 'json'],
      30_000,
    )
    if (code !== 0) return []
    try {
      const workspaces = jsonParse(stdout) as Array<{
        name: string
        latest_build?: { status?: string }
      }>
      return workspaces
        .filter(workspace => workspace.latest_build?.status === 'running')
        .map(workspace => workspace.name)
    } catch {
      return []
    }
  }

  async function countSessions(host: string): Promise<number> {
    const { stdout, code } = await system.runFile(
      'ssh',
      [
        `${host}.coder`,
        'find /root/.claude/projects -name "*.jsonl" 2>/dev/null | wc -l',
      ],
      30_000,
    )
    if (code !== 0) return 0
    return parseInt(stdout.trim(), 10) || 0
  }

  async function copySessions(
    host: string,
    destinationDirectory: string,
  ): Promise<RemoteSessionCopyResult> {
    const result = { copied: 0, skipped: 0 }
    const temporaryDirectory = await system.createTemporaryDirectory(
      join(system.getTemporaryDirectory(), 'claude-hs-'),
    )

    try {
      const scpResult = await system.runFile(
        'scp',
        [
          '-rq',
          `${host}.coder:/root/.claude/projects/`,
          temporaryDirectory,
        ],
        300_000,
      )
      if (scpResult.code !== 0) return result

      const projectsDirectory = join(temporaryDirectory, 'projects')
      let projectEntries: DirectoryEntry[]
      try {
        projectEntries = await system.readDirectory(projectsDirectory)
      } catch {
        return result
      }

      await Promise.all(
        projectEntries.map(async projectEntry => {
          if (!projectEntry.isDirectory()) return
          const projectPath = join(projectsDirectory, projectEntry.name)
          const destinationProjectPath = join(
            destinationDirectory,
            `${projectEntry.name}__${host}`,
          )
          try {
            await system.makeDirectory(destinationProjectPath)
          } catch {
            // Preserve the legacy best-effort behavior and attempt copies.
          }

          let fileEntries: DirectoryEntry[]
          try {
            fileEntries = await system.readDirectory(projectPath)
          } catch {
            return
          }
          await Promise.all(
            fileEntries.map(async fileEntry => {
              if (!fileEntry.name.endsWith('.jsonl')) return
              try {
                await system.copyFileExclusively(
                  join(projectPath, fileEntry.name),
                  join(destinationProjectPath, fileEntry.name),
                )
                result.copied++
              } catch {
                result.skipped++
              }
            }),
          )
        }),
      )
    } finally {
      try {
        await system.removeDirectory(temporaryDirectory)
      } catch {
        // Cleanup remains best effort.
      }
    }

    return result
  }

  return { listRunningHosts, countSessions, copySessions }
}

export const homespaceSessionSource = createHomespaceSessionSource()
