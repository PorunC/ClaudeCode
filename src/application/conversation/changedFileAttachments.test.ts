import { describe, expect, test } from 'bun:test'
import {
  getChangedFiles,
  type ChangedFileAttachmentContext,
  type ChangedFileAttachmentDependencies,
  type ChangedFileState,
} from './changedFileAttachments.js'

type TestContext = ChangedFileAttachmentContext
type TestImage = { type: 'image-data'; bytes: string }

function createContext(
  entries: Array<[string, ChangedFileState]>,
): TestContext {
  const states = new Map(entries)
  return {
    readFileState: states,
    getAppState: () => ({ toolPermissionContext: { mode: 'default' } }),
  }
}

function createDependencies(
  overrides: Partial<ChangedFileAttachmentDependencies<TestContext, TestImage>> = {},
): ChangedFileAttachmentDependencies<TestContext, TestImage> {
  return {
    normalizePath: path => `/normalized${path}`,
    isReadDenied: () => false,
    getModificationTime: async () => 20,
    validateFile: async () => ({ result: true }),
    readFile: async () => ({
      data: { type: 'text', file: { content: 'new content' } },
    }),
    diffFileContents: () => 'changed lines',
    readImage: async () => ({ type: 'image-data', bytes: 'image' }),
    isNotFound: () => false,
    reportImageReadFailure: () => {},
    ...overrides,
  }
}

const completeState: ChangedFileState = {
  content: 'old content',
  timestamp: 10,
  offset: undefined,
  limit: undefined,
}

describe('changed-file attachment application flow', () => {
  test('returns before reading runtime state when no files are cached', async () => {
    const context = createContext([])
    context.getAppState = () => {
      throw new Error('must not read app state')
    }

    expect(await getChangedFiles(context, createDependencies())).toEqual([])
  })

  test('validates and diffs changed text files in cache order', async () => {
    const calls: string[] = []
    const context = createContext([['/project/file.ts', completeState]])
    const dependencies = createDependencies({
      normalizePath(path) {
        calls.push(`normalize:${path}`)
        return path
      },
      isReadDenied(path) {
        calls.push(`permission:${path}`)
        return false
      },
      async getModificationTime(path) {
        calls.push(`mtime:${path}`)
        return 20
      },
      async validateFile(input) {
        calls.push(`validate:${input.file_path}`)
        return { result: true }
      },
      async readFile(input) {
        calls.push(`read:${input.file_path}`)
        return {
          data: { type: 'text', file: { content: 'new content' } },
        }
      },
      diffFileContents(previous, current) {
        calls.push(`diff:${previous}:${current}`)
        return 'line 1 changed'
      },
    })

    expect(await getChangedFiles(context, dependencies)).toEqual([
      {
        type: 'edited_text_file',
        filename: '/project/file.ts',
        snippet: 'line 1 changed',
      },
    ])
    expect(calls).toEqual([
      'normalize:/project/file.ts',
      'permission:/project/file.ts',
      'mtime:/project/file.ts',
      'validate:/project/file.ts',
      'read:/project/file.ts',
      'diff:old content:new content',
    ])
  })

  test('skips partial views before I/O and evicts only missing files', async () => {
    const partial = createContext([
      ['/partial.ts', { ...completeState, offset: 1 }],
    ])
    expect(
      await getChangedFiles(
        partial,
        createDependencies({
          normalizePath: () => {
            throw new Error('partial views must not reach I/O')
          },
        }),
      ),
    ).toEqual([])

    const missing = createContext([['/missing.ts', completeState]])
    const missingError = new Error('missing')
    await getChangedFiles(
      missing,
      createDependencies({
        getModificationTime: async () => {
          throw missingError
        },
        isNotFound: error => error === missingError,
      }),
    )
    expect(missing.readFileState.get('/missing.ts')).toBeUndefined()

    const transient = createContext([['/transient.ts', completeState]])
    await getChangedFiles(
      transient,
      createDependencies({
        getModificationTime: async () => {
          throw new Error('temporary')
        },
      }),
    )
    expect(transient.readFileState.get('/transient.ts')).toEqual(completeState)
  })

  test('reports image read failures without producing an attachment', async () => {
    const context = createContext([['/image.png', completeState]])
    const failure = new Error('compression failed')
    const reports: Array<[string, unknown]> = []

    expect(
      await getChangedFiles(
        context,
        createDependencies({
          readFile: async () => ({ data: { type: 'image' } }),
          readImage: async () => {
            throw failure
          },
          reportImageReadFailure: (path, error) =>
            reports.push([path, error]),
        }),
      ),
    ).toEqual([])
    expect(reports).toEqual([['/normalized/image.png', failure]])
  })
})
