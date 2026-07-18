import type * as fs from 'fs'

/** Filesystem operations that can be replaced by alternate runtime adapters. */
export type FsOperations = {
  cwd(): string
  existsSync(path: string): boolean
  stat(path: string): Promise<fs.Stats>
  readdir(path: string): Promise<fs.Dirent[]>
  unlink(path: string): Promise<void>
  rmdir(path: string): Promise<void>
  rm(
    path: string,
    options?: { recursive?: boolean; force?: boolean },
  ): Promise<void>
  mkdir(path: string, options?: { mode?: number }): Promise<void>
  readFile(path: string, options: { encoding: BufferEncoding }): Promise<string>
  rename(oldPath: string, newPath: string): Promise<void>
  statSync(path: string): fs.Stats
  lstatSync(path: string): fs.Stats
  readFileSync(
    path: string,
    options: {
      encoding: BufferEncoding
    },
  ): string
  readFileBytesSync(path: string): Buffer
  readSync(
    path: string,
    options: {
      length: number
    },
  ): {
    buffer: Buffer
    bytesRead: number
  }
  appendFileSync(path: string, data: string, options?: { mode?: number }): void
  copyFileSync(src: string, dest: string): void
  unlinkSync(path: string): void
  renameSync(oldPath: string, newPath: string): void
  linkSync(target: string, path: string): void
  symlinkSync(
    target: string,
    path: string,
    type?: 'dir' | 'file' | 'junction',
  ): void
  readlinkSync(path: string): string
  realpathSync(path: string): string
  mkdirSync(
    path: string,
    options?: {
      mode?: number
    },
  ): void
  readdirSync(path: string): fs.Dirent[]
  readdirStringSync(path: string): string[]
  isDirEmptySync(path: string): boolean
  rmdirSync(path: string): void
  rmSync(
    path: string,
    options?: {
      recursive?: boolean
      force?: boolean
    },
  ): void
  createWriteStream(path: string): fs.WriteStream
  readFileBytes(path: string, maxBytes?: number): Promise<Buffer>
}

let activeFs: FsOperations | undefined
let originalFs: FsOperations | undefined

/** Register the default adapter without replacing an existing override. */
export function initializeFsImplementation(implementation: FsOperations): void {
  originalFs ??= implementation
  activeFs ??= implementation
}

export function setFsImplementation(implementation: FsOperations): void {
  activeFs = implementation
}

export function getFsImplementation(): FsOperations {
  if (!activeFs) {
    throw new Error('Filesystem implementation has not been initialized')
  }
  return activeFs
}

export function getFsImplementationIfInitialized(): FsOperations | undefined {
  return activeFs
}

export function setOriginalFsImplementation(): void {
  if (!originalFs) {
    throw new Error('Original filesystem implementation has not been initialized')
  }
  activeFs = originalFs
}
